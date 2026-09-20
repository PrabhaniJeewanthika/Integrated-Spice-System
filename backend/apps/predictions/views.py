from datetime import date
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction  # type: ignore
from django.db.models import Sum  # type: ignore

from .models import DemandPrediction, SupplyPrediction
from .serializers import DemandPredictionSerializer, RunPredictionSerializer
from .services import predict_demand, compute_supply_needs
from apps.products.models import Product
from apps.orders.models import Order

MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
FESTIVAL_BOOSTS = {4: 35, 11: 18, 12: 30, 8: 10, 2: -8}


def _month_offset(base_year, base_month, n):
    """Return (year, month) that is n months before base_year/base_month."""
    total = base_year * 12 + base_month - 1 - n
    return total // 12, total % 12 + 1


class DemandPredictionViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only list/retrieve for predictions.
    Use the `run` action to generate a new prediction.
    DELETE /api/predictions/<id>/ removes a prediction record.
    """

    queryset = DemandPrediction.objects.prefetch_related(  # type: ignore
        "supply_items__material",
        "supply_items__recommended_supplier",
    ).select_related("product").all()
    serializer_class = DemandPredictionSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"], url_path="run")
    def run(self, request):
        """
        Run (or re-run) EWMA demand prediction for a product and month,
        then compute supply needs and auto-rank the best supplier per shortfall.
        """
        ser = RunPredictionSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        try:
            product = Product.objects.get(pk=data["product"])  # type: ignore
        except Product.DoesNotExist:  # type: ignore
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        year, month = data["year"], data["month"]
        predicted_qty, confidence, history, model_label = predict_demand(product, year, month)

        with transaction.atomic():  # type: ignore
            pred, _ = DemandPrediction.objects.update_or_create(  # type: ignore
                product=product,
                year=year,
                month=month,
                defaults={
                    "predicted_qty": predicted_qty,
                    "confidence": confidence,
                    "history_used": history,
                    "model_used": model_label,
                },
            )
            # Recompute supply needs
            pred.supply_items.all().delete()
            supply_rows = compute_supply_needs(pred)
            for row in supply_rows:
                SupplyPrediction.objects.create(  # type: ignore
                    demand_prediction=pred,
                    material=row["material"],
                    required_qty=row["required_qty"],
                    current_stock=row["current_stock"],
                    shortfall=row["shortfall"],
                    recommended_supplier=row["recommended_supplier"],
                )

        # Reload with prefetch
        pred.refresh_from_db()
        pred = (
            DemandPrediction.objects.prefetch_related(  # type: ignore
                "supply_items__material",
                "supply_items__recommended_supplier",
            )
            .get(pk=pred.pk)
        )
        return Response(DemandPredictionSerializer(pred).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], url_path="weather")
    def current_weather(self, request):
        """Return live weather for given coordinates or fallback to Colombo."""
        from .weather_service import get_current_weather
        lat = request.query_params.get("lat")
        lon = request.query_params.get("lon")
        
        try:
            lat = float(lat) if lat is not None else None
            lon = float(lon) if lon is not None else None
        except ValueError:
            lat, lon = None, None

        return Response(get_current_weather(lat, lon))

    @action(detail=False, methods=["get"], url_path="model-status")
    def model_status(self, request):
        """Return active ML model info: name, MAPE, training date."""
        import sys, os
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.abspath(__file__))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)
        try:
            from ml.core.predictor import model_info
            info = model_info()
            if info:
                return Response({"status": "trained", **info})
        except Exception:
            pass
        return Response({"status": "not_trained", "best_model": "EWMA+Seasonal (fallback)"})

    @action(detail=True, methods=["patch"], url_path="actual")
    def record_actual(self, request, pk=None):
        """Record the real demand once the month has passed (for accuracy tracking)."""
        pred = self.get_object()
        actual = request.data.get("actual_qty")
        if actual is None:
            return Response(
                {"detail": "actual_qty is required."}, status=status.HTTP_400_BAD_REQUEST
            )
        pred.actual_qty = actual
        pred.save()
        return Response(DemandPredictionSerializer(pred).data)

    # ── Demand ranking: all products for a given month ───────────────────────

    @action(detail=False, methods=["get"], url_path="ranking")
    def ranking(self, request):
        """Return demand ranking for every product for a given month.

        Fetches cached predictions where they exist; auto-runs for any missing.
        """
        today = date.today()
        year  = int(request.query_params.get("year",  today.year))
        month = int(request.query_params.get("month", today.month))

        products = Product.objects.all()  # type: ignore
        result = []
        for product in products:
            pred = DemandPrediction.objects.filter(  # type: ignore
                product=product, year=year, month=month
            ).first()
            if not pred:
                predicted_qty, confidence, history, model_label = predict_demand(
                    product, year, month, skip_ai=True
                )
                with transaction.atomic():  # type: ignore
                    pred, _ = DemandPrediction.objects.update_or_create(  # type: ignore
                        product=product,
                        year=year,
                        month=month,
                        defaults={
                            "predicted_qty": predicted_qty,
                            "confidence": confidence,
                            "history_used": history,
                            "model_used": model_label,
                        },
                    )
            result.append({
                "product_id": product.id,
                "product_name": product.name,
                "category": product.category,
                "unit": product.unit,
                "predicted_qty": float(pred.predicted_qty),
                "confidence": pred.confidence,
                "model_used": pred.model_used,
            })

        return Response(sorted(result, key=lambda x: x["predicted_qty"], reverse=True))

    # ── Weekly breakdown for a single product ────────────────────────────────

    @action(detail=False, methods=["get"], url_path="weekly")
    def weekly(self, request):
        """Split a monthly prediction into 4 weekly estimates."""
        today = date.today()
        product_id = request.query_params.get("product_id")
        year  = int(request.query_params.get("year",  today.year))
        month = int(request.query_params.get("month", today.month))

        if not product_id:
            return Response(
                {"detail": "product_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            product = Product.objects.get(pk=product_id)  # type: ignore
        except Product.DoesNotExist:  # type: ignore
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        pred = DemandPrediction.objects.filter(  # type: ignore
            product=product, year=year, month=month
        ).first()
        if not pred:
            predicted_qty, confidence, history, model_label = predict_demand(
                product, year, month, skip_ai=True
            )
            with transaction.atomic():  # type: ignore
                pred, _ = DemandPrediction.objects.update_or_create(  # type: ignore
                    product=product,
                    year=year,
                    month=month,
                    defaults={
                        "predicted_qty": predicted_qty,
                        "confidence": confidence,
                        "history_used": history,
                        "model_used": model_label,
                    },
                )

        monthly = float(pred.predicted_qty)
        # Rotate base weekly distribution by (product_id + month) for product variation
        base = [0.22, 0.26, 0.28, 0.24]
        offset = (product.id + month) % 4
        weights = base[offset:] + base[:offset]

        weeks = [
            {
                "week": i + 1,
                "label": f"Week {i + 1}",
                "predicted_qty": round(monthly * w, 2),
                "weight_pct": round(w * 100),
            }
            for i, w in enumerate(weights)
        ]
        return Response({
            "product_name": product.name,
            "year": year,
            "month": month,
            "monthly_total": monthly,
            "unit": product.unit,
            "weeks": weeks,
        })

    # ── Accuracy summary ─────────────────────────────────────────────────────

    @action(detail=False, methods=["get"], url_path="accuracy-summary")
    def accuracy_summary(self, request):
        """Aggregate MAPE stats across all predictions that have actual_qty filled."""
        qs = (
            DemandPrediction.objects  # type: ignore
            .filter(actual_qty__isnull=False)
            .select_related("product")
            .order_by("product__name", "year", "month")
        )

        predictions, model_buckets = [], {}
        for pred in qs:
            if pred.actual_qty is None:
                continue
            act = float(pred.actual_qty)
            pred_q = float(pred.predicted_qty)
            mape = round(abs(pred_q - act) / act * 100, 1) if act > 0 else None

            predictions.append({
                "id": pred.id,
                "product_name": pred.product.name,
                "month_label": pred.month_label,
                "year": pred.year,
                "month": pred.month,
                "predicted_qty": pred_q,
                "actual_qty": act,
                "mape": mape,
                "model_used": pred.model_used,
                "confidence": pred.confidence,
            })
            if mape is not None:
                model_buckets.setdefault(pred.model_used, []).append(mape)

        def _grade(m):
            if m < 10:  return "Excellent"
            if m < 20:  return "Good"
            if m < 35:  return "Acceptable"
            return "Needs Data"

        model_summary = [
            {
                "model": k,
                "avg_mape": round(sum(v) / len(v), 1),
                "count": len(v),
                "grade": _grade(sum(v) / len(v)),
            }
            for k, v in model_buckets.items()
        ]

        all_mapes = [p["mape"] for p in predictions if p["mape"] is not None]
        return Response({
            "predictions": predictions,
            "model_summary": sorted(model_summary, key=lambda x: x["avg_mape"]),
            "overall_mape": round(sum(all_mapes) / len(all_mapes), 1) if all_mapes else None,
            "total_with_actuals": len(predictions),
        })

    # ── Seasonal analysis ────────────────────────────────────────────────────

    @action(detail=False, methods=["get"], url_path="seasonal-analysis")
    def seasonal_analysis(self, request):
        """24-month sales history + per-month seasonal averages for trend charts."""
        today = date.today()
        product_id = request.query_params.get("product_id")

        history = []
        for i in range(23, -1, -1):
            y, m = _month_offset(today.year, today.month, i)
            qs = Order.objects.filter(  # type: ignore
                order_date__year=y,
                order_date__month=m,
                status__in=["CONFIRMED", "FULFILLED"],
            )
            if product_id:
                qs = qs.filter(product_id=product_id)
            qty = float(qs.aggregate(total=Sum("quantity"))["total"] or 0)
            history.append({
                "year": y,
                "month": m,
                "month_label": f"{MONTHS_SHORT[m - 1]} {y}",
                "qty": qty,
            })

        # Average per calendar-month (seasonal profile)
        by_month: dict = {}
        for d in history:
            by_month.setdefault(d["month"], []).append(d["qty"])

        seasonal_avg = [
            {
                "month": mn,
                "month_name": MONTHS_SHORT[mn - 1],
                "avg_qty": round(sum(vals) / len(vals), 1),
                "is_festival": mn in FESTIVAL_BOOSTS and FESTIVAL_BOOSTS[mn] > 0,
                "is_low": mn in FESTIVAL_BOOSTS and FESTIVAL_BOOSTS[mn] < 0,
                "boost_pct": FESTIVAL_BOOSTS.get(mn, 0),
            }
            for mn, vals in sorted(by_month.items())
        ]

        return Response({"history": history, "seasonal_avg": seasonal_avg})

    # ── Supply plan: aggregated material requirements ─────────────────────────

    @action(detail=False, methods=["get"], url_path="supply-plan")
    def supply_plan(self, request):
        """
        Aggregate SupplyPrediction items across all products for a given month.
        Uses cached predictions only — run demand predictions first via /predictions/ranking/.
        """
        from decimal import Decimal as D
        from apps.suppliers.models import SupplierMaterialPrice

        today = date.today()
        year  = int(request.query_params.get("year",  today.year))
        month = int(request.query_params.get("month", today.month))

        preds = (
            DemandPrediction.objects  # type: ignore
            .filter(year=year, month=month)
            .prefetch_related(
                "supply_items__material",
                "supply_items__recommended_supplier",
            )
            .select_related("product")
        )

        if not preds.exists():
            from apps.products.models import Product
            products = Product.objects.all()  # type: ignore
            for product in products:
                predicted_qty, confidence, history, model_label = predict_demand(
                    product, year, month, skip_ai=True
                )
                with transaction.atomic():  # type: ignore
                    pred, _ = DemandPrediction.objects.update_or_create(  # type: ignore
                        product=product,
                        year=year,
                        month=month,
                        defaults={
                            "predicted_qty": predicted_qty,
                            "confidence": confidence,
                            "history_used": history,
                            "model_used": model_label,
                        },
                    )
                    pred.supply_items.all().delete()
                    for row in compute_supply_needs(pred):
                        SupplyPrediction.objects.create(  # type: ignore
                            demand_prediction=pred,
                            material=row["material"],
                            required_qty=row["required_qty"],
                            current_stock=row["current_stock"],
                            shortfall=row["shortfall"],
                            recommended_supplier=row["recommended_supplier"],
                        )
            # Re-fetch after generation
            preds = (
                DemandPrediction.objects  # type: ignore
                .filter(year=year, month=month)
                .prefetch_related(
                    "supply_items__material",
                    "supply_items__recommended_supplier",
                )
                .select_related("product")
            )

        mat_map: dict = {}
        for pred in preds:
            for sp in pred.supply_items.all():
                mid = sp.material_id
                if mid not in mat_map:
                    m = sp.material
                    mat_map[mid] = {
                        "material_id":   mid,
                        "material_name": m.name,
                        "material_unit": m.unit,
                        "category":      m.category,
                        "current_stock": float(m.current_stock),
                        "reorder_level": float(m.reorder_level),
                        "safety_stock":  float(m.safety_stock or 0),
                        "total_required": D("0"),
                        "products_using": [],
                        "recommended_supplier_id":   None,
                        "recommended_supplier_name": None,
                        "unit_price": None,
                    }
                mat_map[mid]["total_required"] += sp.required_qty
                mat_map[mid]["products_using"].append({
                    "product_name":   pred.product.name,
                    "required_qty":   float(sp.required_qty),
                    "predicted_demand": float(pred.predicted_qty),
                })
                if sp.recommended_supplier and not mat_map[mid]["recommended_supplier_id"]:
                    sid = sp.recommended_supplier_id
                    mat_map[mid]["recommended_supplier_id"]   = sid
                    mat_map[mid]["recommended_supplier_name"] = sp.recommended_supplier.name
                    # Fetch unit price from supplier price list
                    try:
                        smp = SupplierMaterialPrice.objects.get(supplier_id=sid, material_id=mid)  # type: ignore
                        mat_map[mid]["unit_price"] = float(smp.unit_price)
                    except SupplierMaterialPrice.DoesNotExist:  # type: ignore
                        pass

        result = []
        for data in mat_map.values():
            req = float(data.pop("total_required"))
            cur = data["current_stock"]
            shortfall = max(0.0, req - cur)
            # Overstock: more than double what's needed AND above reorder
            overstock = max(0.0, cur - req * 2) if req > 0 else 0.0
            data["total_required"] = round(req, 3)
            data["shortfall"]      = round(shortfall, 3)
            data["overstock"]      = round(overstock, 3)
            data["coverage_pct"]   = min(100, round(cur / req * 100, 1)) if req > 0 else 100
            result.append(data)

        result.sort(key=lambda x: (-x["shortfall"], x["coverage_pct"]))
        shortage_count   = sum(1 for r in result if r["shortfall"] > 0)
        sufficient_count = len(result) - shortage_count

        return Response({
            "year":               year,
            "month":              month,
            "month_label":        f"{MONTHS_SHORT[month - 1]} {year}",
            "products_forecasted": preds.count(),
            "total_materials":    len(result),
            "shortage_count":     shortage_count,
            "sufficient_count":   sufficient_count,
            "materials":          result,
        })

    # ── Material alerts: live stock health ───────────────────────────────────

    @action(detail=False, methods=["get"], url_path="material-alerts")
    def material_alerts(self, request):
        """Live raw-material stock health: low, safety breach, overstock, expiring."""
        from datetime import timedelta
        from apps.raw_materials.models import RawMaterial

        today           = date.today()
        expiry_horizon  = today + timedelta(days=30)

        low_stock, safety_breach, overstock_list, expiring = [], [], [], []

        for m in RawMaterial.objects.all():  # type: ignore
            cur   = float(m.current_stock)
            reord = float(m.reorder_level)
            safe  = float(m.safety_stock or 0)

            base = {
                "id": m.id, "name": m.name, "unit": m.unit,
                "category": m.category, "current_stock": cur,
            }

            if reord > 0 and cur <= reord:
                low_stock.append({
                    **base,
                    "reorder_level":  reord,
                    "deficit":        round(max(0, reord - cur), 3),
                    "pct_of_reorder": round(cur / reord * 100, 1) if reord else 0,
                })

            if safe > 0 and cur < safe:
                safety_breach.append({
                    **base,
                    "safety_stock": safe,
                    "deficit":      round(safe - cur, 3),
                })

            if reord > 0 and cur > reord * 3:
                overstock_list.append({
                    **base,
                    "reorder_level":    reord,
                    "excess":           round(cur - reord, 3),
                    "months_of_supply": round(cur / reord, 1),
                })

            if m.expiry_date and m.expiry_date <= expiry_horizon:
                days_left = (m.expiry_date - today).days
                expiring.append({
                    **base,
                    "expiry_date": str(m.expiry_date),
                    "days_left":   days_left,
                })

        return Response({
            "low_stock":     sorted(low_stock,     key=lambda x:  x["pct_of_reorder"]),
            "safety_breach": sorted(safety_breach, key=lambda x: -x["deficit"]),
            "overstock":     sorted(overstock_list,key=lambda x: -x["excess"]),
            "expiring_soon": sorted(expiring,      key=lambda x:  x["days_left"]),
            "summary": {
                "low_stock_count":     len(low_stock),
                "safety_breach_count": len(safety_breach),
                "overstock_count":     len(overstock_list),
                "expiring_count":      len(expiring),
            },
        })

    # ── Production feasibility: units producible from current stock ──────────

    @action(detail=False, methods=["get"], url_path="production-feasibility")
    def production_feasibility(self, request):
        """
        For each product, compute the maximum units producible from current
        raw-material inventory using BOM quantities.
        """
        products = (
            Product.objects  # type: ignore
            .prefetch_related("recipe__material")
            .all()
        )
        results = []

        for product in products:
            recipe_items = list(product.recipe.select_related("material").all())

            if not recipe_items:
                results.append({
                    "product_id":         product.id,
                    "product_name":       product.name,
                    "category":           product.category,
                    "unit":               product.unit,
                    "current_stock":      float(product.current_stock),
                    "min_stock_level":    float(product.min_stock_level),
                    "max_producible":     None,
                    "bottleneck_material": None,
                    "recipe_items":       [],
                })
                continue

            limits, items_detail = [], []
            for item in recipe_items:
                mat = item.material
                qpu = float(item.quantity_per_unit)
                can_make = float(mat.current_stock) / qpu if qpu > 0 else float("inf")
                limits.append((can_make, mat))
                items_detail.append({
                    "material_name":     mat.name,
                    "material_unit":     mat.unit,
                    "required_per_unit": qpu,
                    "current_stock":     float(mat.current_stock),
                    "can_support":       round(can_make, 1) if can_make != float("inf") else None,
                    "is_bottleneck":     False,
                })

            if limits:
                min_can_make, min_mat = min(limits, key=lambda x: x[0])
                max_producible = round(min_can_make, 1)
                for detail, (c, mat) in zip(items_detail, limits):
                    detail["is_bottleneck"] = (mat.id == min_mat.id)
            else:
                max_producible = 0
                min_mat = None

            results.append({
                "product_id":          product.id,
                "product_name":        product.name,
                "category":            product.category,
                "unit":                product.unit,
                "current_stock":       float(product.current_stock),
                "min_stock_level":     float(product.min_stock_level),
                "max_producible":      max_producible,
                "bottleneck_material": min_mat.name if min_mat else None,
                "recipe_items":        items_detail,
            })

        results.sort(key=lambda x: (x["max_producible"] or 0))
        return Response(results)
