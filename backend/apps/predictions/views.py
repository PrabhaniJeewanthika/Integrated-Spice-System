from datetime import date
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.db.models import Sum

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
    """

    queryset = DemandPrediction.objects.prefetch_related(
        "supply_items__material",
        "supply_items__recommended_supplier",
    ).select_related("product").all()
    serializer_class = DemandPredictionSerializer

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
            product = Product.objects.get(pk=data["product"])
        except Product.DoesNotExist:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        year, month = data["year"], data["month"]
        predicted_qty, confidence, history, model_label = predict_demand(product, year, month)

        with transaction.atomic():
            pred, _ = DemandPrediction.objects.update_or_create(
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
                SupplyPrediction.objects.create(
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
            DemandPrediction.objects.prefetch_related(
                "supply_items__material",
                "supply_items__recommended_supplier",
            )
            .get(pk=pred.pk)
        )
        return Response(DemandPredictionSerializer(pred).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], url_path="model-status")
    def model_status(self, request):
        """Return active ML model info: name, MAPE, training date."""
        import sys, os
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.abspath(__file__))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)
        try:
            from ml.predictor import model_info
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

        products = Product.objects.all()
        result = []
        for product in products:
            pred = DemandPrediction.objects.filter(
                product=product, year=year, month=month
            ).first()
            if not pred:
                predicted_qty, confidence, history, model_label = predict_demand(
                    product, year, month
                )
                with transaction.atomic():
                    pred, _ = DemandPrediction.objects.update_or_create(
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
            product = Product.objects.get(pk=product_id)
        except Product.DoesNotExist:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        pred = DemandPrediction.objects.filter(
            product=product, year=year, month=month
        ).first()
        if not pred:
            predicted_qty, confidence, history, model_label = predict_demand(
                product, year, month
            )
            with transaction.atomic():
                pred, _ = DemandPrediction.objects.update_or_create(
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
            DemandPrediction.objects
            .filter(actual_qty__isnull=False)
            .select_related("product")
            .order_by("product__name", "year", "month")
        )

        predictions, model_buckets = [], {}
        for pred in qs:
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
            qs = Order.objects.filter(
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
