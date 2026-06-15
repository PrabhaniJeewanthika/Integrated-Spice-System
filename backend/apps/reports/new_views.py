"""
Additional report views for Module 14.
These are appended to views.py via import in urls.py.
"""
from datetime import date, timedelta
from collections import defaultdict

from django.db.models import Sum, Count, Avg, F, ExpressionWrapper, DecimalField

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.orders.models import Order
from apps.raw_materials.models import RawMaterial
from apps.products.models import Product
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.predictions.models import DemandPrediction, SupplyPrediction

from apps.production.models import ProductionBatch, QualityCheck

REVENUE_EXPR = ExpressionWrapper(
    F("quantity") * F("product__selling_price"),
    output_field=DecimalField(max_digits=18, decimal_places=2),
)
COST_EXPR = ExpressionWrapper(
    F("quantity") * F("product__cost_price"),
    output_field=DecimalField(max_digits=18, decimal_places=2),
)

CATEGORY_LABELS = {
    "curry_powder": "Curry Powders",
    "whole_spice":  "Whole Spices",
    "chilli":       "Chilli Products",
    "herb":         "Herbs",
    "seed":         "Seeds",
    "blend":        "Spice Blends",
    "other":        "Other",
}


def _month_labels(months):
    labels = []
    for i in range(months - 1, -1, -1):
        d = date.today().replace(day=1) - timedelta(days=i * 30)
        labels.append(d.strftime("%b %Y"))
    return labels


class StockMovementView(APIView):
    def get(self, request):
        return Response({
            "rows":        [],
            "by_material": [],
            "total_spend": 0,
            "total_items": 0,
        })


class LowStockReportView(APIView):
    def get(self, request):
        materials = RawMaterial.objects.all().order_by("name")
        rows = []
        for m in materials:
            stock   = float(m.current_stock)
            reorder = float(m.reorder_level)
            if stock <= 0:
                stt = "OUT"
            elif stock <= reorder:
                stt = "LOW"
            else:
                continue

            prices = (
                SupplierMaterialPrice.objects
                .filter(material=m)
                .select_related("supplier")
                .order_by("unit_price")
            )
            best = prices.first()
            shortage = max(reorder - stock, 0)
            rows.append({
                "name":               m.name,
                "unit":               m.unit,
                "current_stock":      round(stock, 3),
                "reorder_level":      round(reorder, 3),
                "shortage":           round(shortage, 3),
                "status":             stt,
                "suggested_supplier": best.supplier.name if best else None,
                "unit_price":         float(best.unit_price) if best else None,
                "est_reorder_cost":   round(float(best.unit_price) * shortage, 2) if best else None,
            })

        return Response({
            "rows":       rows,
            "out_count":  sum(1 for r in rows if r["status"] == "OUT"),
            "low_count":  sum(1 for r in rows if r["status"] == "LOW"),
            "total_cost": round(sum(r["est_reorder_cost"] or 0 for r in rows), 2),
        })


class MaterialUsageView(APIView):
    def get(self, request):
        items = (
            SupplyPrediction.objects
            .select_related("material", "demand_prediction__product")
            .order_by("-created_at")
        )

        by_mat = defaultdict(lambda: {"unit": "", "required": 0.0, "current": 0.0, "shortfall": 0.0, "count": 0})
        rows = []
        for sp in items:
            rows.append({
                "material":  sp.material.name,
                "unit":      sp.material.unit,
                "required":  float(sp.required_qty),
                "current":   float(sp.current_stock),
                "shortfall": float(sp.shortfall),
                "product":   sp.demand_prediction.product.name,
                "period":    f"{sp.demand_prediction.year}/{sp.demand_prediction.month:02d}",
            })
            m = by_mat[sp.material.name]
            m["unit"]      = sp.material.unit
            m["required"] += float(sp.required_qty)
            m["current"]   = max(m["current"], float(sp.current_stock))
            m["shortfall"] += float(sp.shortfall)
            m["count"]    += 1

        return Response({
            "rows":            rows,
            "by_material":     [{"material": k, **v} for k, v in sorted(by_mat.items())],
            "total_required":  round(sum(r["required"]  for r in rows), 2),
            "total_shortfall": round(sum(r["shortfall"] for r in rows), 2),
        })


class ProductionSummaryView(APIView):
    def get(self, request):
        months = int(request.query_params.get("months", 6))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)

        all_batches = (
            ProductionBatch.objects
            .filter(started_at__date__gte=cutoff)
            .select_related("product")
        )

        by_stage = defaultdict(int)
        for b in all_batches:
            by_stage[b.stage] += 1

        by_month = defaultdict(lambda: {"started": 0, "completed": 0})
        for b in all_batches:
            label = b.started_at.strftime("%b %Y")
            by_month[label]["started"] += 1
            if b.stage == "COMPLETED":
                by_month[label]["completed"] += 1

        labels = _month_labels(months)
        chart_data = [
            {"month": m, **by_month.get(m, {"started": 0, "completed": 0})}
            for m in labels
        ]

        by_product = defaultdict(lambda: {"total": 0, "completed": 0, "planned_qty": 0.0, "actual_qty": 0.0})
        for b in all_batches:
            pname = b.product.name
            by_product[pname]["total"]      += 1
            by_product[pname]["planned_qty"] += float(b.planned_qty)
            if b.stage == "COMPLETED":
                by_product[pname]["completed"] += 1
                by_product[pname]["actual_qty"] += float(b.actual_qty or b.planned_qty)

        total     = all_batches.count()
        completed = all_batches.filter(stage="COMPLETED").count()
        cancelled = all_batches.filter(stage="CANCELLED").count()

        return Response({
            "total_batches":     total,
            "completed_batches": completed,
            "cancelled_batches": cancelled,
            "active_batches":    total - completed - cancelled,
            "completion_rate":   round(completed / total * 100, 1) if total else 0,
            "by_stage":          [{"stage": k, "count": v} for k, v in by_stage.items()],
            "chart_data":        chart_data,
            "by_product":        [{"product": k, **v} for k, v in sorted(by_product.items())],
        })


class ProductionEfficiencyView(APIView):
    def get(self, request):
        batches = (
            ProductionBatch.objects
            .filter(stage="COMPLETED", actual_qty__isnull=False)
            .select_related("product")
            .order_by("-completed_at")
        )

        rows = []
        efficiencies = []
        for b in batches:
            planned = float(b.planned_qty)
            actual  = float(b.actual_qty or 0)
            eff     = round(actual / planned * 100, 1) if planned > 0 else 0
            efficiencies.append(eff)
            rows.append({
                "batch_id":     b.id,
                "product":      b.product.name,
                "planned_qty":  planned,
                "actual_qty":   actual,
                "efficiency":   eff,
                "yield_loss":   round(max(planned - actual, 0), 3),
                "started_at":   str(b.started_at.date()),
                "completed_at": str(b.completed_at.date()) if b.completed_at else None,
            })

        qc_summary = QualityCheck.objects.values("result").annotate(count=Count("id"))
        qc_data = {q["result"]: q["count"] for q in qc_summary}

        return Response({
            "rows":             rows,
            "avg_efficiency":   round(sum(efficiencies) / len(efficiencies), 1) if efficiencies else 0,
            "best_efficiency":  max(efficiencies) if efficiencies else 0,
            "worst_efficiency": min(efficiencies) if efficiencies else 0,
            "total_yield_loss": round(sum(r["yield_loss"] for r in rows), 2),
            "qc_summary":       qc_data,
        })


class BatchReportView(APIView):
    def get(self, request):
        stage = request.query_params.get("stage", "")
        qs    = ProductionBatch.objects.select_related("product").order_by("-started_at")
        if stage:
            qs = qs.filter(stage=stage)

        rows = [
            {
                "id":           b.id,
                "product":      b.product.name,
                "stage":        b.stage,
                "planned_qty":  float(b.planned_qty),
                "actual_qty":   float(b.actual_qty) if b.actual_qty else None,
                "schedule_date": str(b.schedule_date) if b.schedule_date else None,
                "started_at":   str(b.started_at.date()),
                "completed_at": str(b.completed_at.date()) if b.completed_at else None,
                "notes":        b.notes,
            }
            for b in qs[:500]
        ]
        return Response({"rows": rows, "total": qs.count()})


class SupplierRankingView(APIView):
    def get(self, request):
        suppliers = Supplier.objects.prefetch_related("material_prices__material").all()
        data = []
        for s in suppliers:
            prices    = s.material_prices.all()
            avg_price = prices.aggregate(avg=Avg("unit_price"))["avg"] or 0
            in_stock  = prices.filter(availability="IN_STOCK").count()
            total     = prices.count()
            avail_pct = round(in_stock / total * 100, 1) if total > 0 else 0
            score     = float(s.reliability_score)
            composite = round((score / 10 * 0.5 + avail_pct / 100 * 0.5) * 10, 2)
            data.append({
                "name":               s.name,
                "reliability_score":  score,
                "avg_price_lkr":      round(float(avg_price), 2),
                "materials_supplied": total,
                "in_stock_count":     in_stock,
                "availability_pct":   avail_pct,
                "composite_score":    composite,
                "is_active":          s.is_active,
                "email":              s.email,
                "phone":              s.phone,
            })

        ranked = sorted(data, key=lambda x: x["composite_score"], reverse=True)
        for i, r in enumerate(ranked):
            r["rank"] = i + 1

        return Response({
            "rows":              ranked,
            "total":             len(ranked),
            "avg_reliability":   round(sum(d["reliability_score"] for d in data) / len(data), 2) if data else 0,
        })


class DemandPredictionReportView(APIView):
    def get(self, request):
        predictions = (
            DemandPrediction.objects
            .select_related("product")
            .order_by("-year", "-month")
        )
        today = date.today()
        rows = [
            {
                "id":            p.id,
                "product":       p.product.name,
                "category":      p.product.category,
                "year":          p.year,
                "month":         p.month,
                "period":        f"{p.year}/{p.month:02d}",
                "month_label":   p.month_label,
                "predicted_qty": float(p.predicted_qty),
                "actual_qty":    float(p.actual_qty) if p.actual_qty else None,
                "confidence":    p.confidence,
                "model_used":    p.model_used,
                "mape":          p.mape,
                "is_future":     (p.year > today.year) or (p.year == today.year and p.month >= today.month),
            }
            for p in predictions
        ]
        return Response({
            "rows":           rows,
            "total":          len(rows),
            "future_count":   sum(1 for r in rows if r["is_future"]),
            "avg_confidence": round(sum(r["confidence"] for r in rows) / len(rows), 1) if rows else 0,
        })


class SupplyPredictionReportView(APIView):
    def get(self, request):
        items = (
            SupplyPrediction.objects
            .select_related("material", "demand_prediction__product", "recommended_supplier")
            .order_by("-shortfall", "-created_at")
        )
        rows = [
            {
                "id":                   sp.id,
                "material":             sp.material.name,
                "unit":                 sp.material.unit,
                "period":               f"{sp.demand_prediction.year}/{sp.demand_prediction.month:02d}",
                "product":              sp.demand_prediction.product.name,
                "required_qty":         float(sp.required_qty),
                "current_stock":        float(sp.current_stock),
                "shortfall":            float(sp.shortfall),
                "has_shortfall":        float(sp.shortfall) > 0,
                "recommended_supplier": sp.recommended_supplier.name if sp.recommended_supplier else None,
            }
            for sp in items
        ]
        return Response({
            "rows":            rows,
            "total":           len(rows),
            "critical_count":  sum(1 for r in rows if r["has_shortfall"]),
            "total_shortfall": round(sum(r["shortfall"] for r in rows), 2),
        })


class ProductSalesReportView(APIView):
    def get(self, request):
        months = int(request.query_params.get("months", 12))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)

        qs = (
            Order.objects
            .filter(status="FULFILLED", order_date__gte=cutoff)
            .values("product__name", "product__category")
            .annotate(
                total_orders=Count("id"),
                total_qty=Sum("quantity"),
                total_revenue=Sum(REVENUE_EXPR),
                total_cost=Sum(COST_EXPR),
            )
            .order_by("-total_revenue")
        )

        rows = []
        for r in qs:
            rev  = float(r["total_revenue"] or 0)
            cost = float(r["total_cost"]    or 0)
            qty  = float(r["total_qty"]     or 0)
            rows.append({
                "product":       r["product__name"],
                "category":      CATEGORY_LABELS.get(r["product__category"], r["product__category"]),
                "total_orders":  r["total_orders"],
                "total_qty":     round(qty, 1),
                "total_revenue": round(rev, 2),
                "total_cost":    round(cost, 2),
                "profit":        round(rev - cost, 2),
                "margin_pct":    round((rev - cost) / rev * 100, 1) if rev > 0 else 0,
                "avg_order_val": round(rev / r["total_orders"], 2) if r["total_orders"] else 0,
            })

        return Response({
            "rows":          rows,
            "total_revenue": round(sum(r["total_revenue"] for r in rows), 2),
            "total_orders":  sum(r["total_orders"] for r in rows),
            "total_qty":     round(sum(r["total_qty"] for r in rows), 1),
            "total_profit":  round(sum(r["profit"] for r in rows), 2),
        })
