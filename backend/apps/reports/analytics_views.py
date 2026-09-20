"""
Analytics views for Module 15 — Business Intelligence & Visualization.
"""
from datetime import date, timedelta
from collections import defaultdict

from django.db.models import Sum, Count, Avg, F, ExpressionWrapper, DecimalField
from django.db.models.functions import TruncMonth
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.orders.models import Order
from apps.raw_materials.models import RawMaterial
from apps.products.models import Product
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.predictions.models import DemandPrediction, SupplyPrediction
from apps.production.models import ProductionBatch

REVENUE_EXPR = ExpressionWrapper(
    F("quantity") * F("product__selling_price"),
    output_field=DecimalField(max_digits=18, decimal_places=2),
)
COST_EXPR = ExpressionWrapper(
    F("quantity") * F("product__cost_price"),
    output_field=DecimalField(max_digits=18, decimal_places=2),
)
CATEGORY_LABELS = {
    "curry_powder": "Curry Powders", "whole_spice": "Whole Spices",
    "chilli": "Chilli Products",    "herb": "Herbs",
    "seed": "Seeds",                "blend": "Spice Blends", "other": "Other",
}
STATUS_LABELS = {
    "PENDING": "Pending", "CONFIRMED": "Confirmed", "PROCESSING": "Processing",
    "FULFILLED": "Fulfilled", "CANCELLED": "Cancelled",
}


def _month_labels(months):
    labels = []
    for i in range(months - 1, -1, -1):
        d = date.today().replace(day=1) - timedelta(days=i * 30)
        labels.append(d.strftime("%b %Y"))
    return labels


class AnalyticsKPIView(APIView):
    """Comprehensive KPI snapshot for the BI dashboard."""

    def get(self, request):
        today      = date.today()
        this_month = today.replace(day=1)
        last_month = (this_month - timedelta(days=1)).replace(day=1)
        ytd_start  = today.replace(month=1, day=1)

        this_m = Order.objects.filter(status="FULFILLED", order_date__gte=this_month).aggregate(
            revenue=Sum(REVENUE_EXPR), cost=Sum(COST_EXPR), orders=Count("id"), qty=Sum("quantity")
        )
        last_m = Order.objects.filter(
            status="FULFILLED", order_date__gte=last_month, order_date__lt=this_month
        ).aggregate(revenue=Sum(REVENUE_EXPR), orders=Count("id"))

        this_rev   = float(this_m["revenue"] or 0)
        last_rev   = float(last_m["revenue"] or 0)
        rev_change = round((this_rev - last_rev) / last_rev * 100, 1) if last_rev > 0 else 0
        this_ord   = this_m["orders"] or 0
        last_ord   = last_m["orders"] or 0
        ord_change = round((this_ord - last_ord) / last_ord * 100, 1) if last_ord > 0 else 0

        ytd = Order.objects.filter(status="FULFILLED", order_date__gte=ytd_start).aggregate(
            revenue=Sum(REVENUE_EXPR), cost=Sum(COST_EXPR), orders=Count("id")
        )
        ytd_rev  = float(ytd["revenue"] or 0)
        ytd_cost = float(ytd["cost"] or 0)

        total_orders  = Order.objects.count()
        fulfilled     = Order.objects.filter(status="FULFILLED").count()
        pending       = Order.objects.filter(status="PENDING").count()
        cancelled     = Order.objects.filter(status="CANCELLED").count()
        fulfilled_pct = round(fulfilled / total_orders * 100, 1) if total_orders else 0

        mat_list  = list(RawMaterial.objects.all())
        ok_stock  = sum(1 for m in mat_list if float(m.current_stock) > float(m.reorder_level))
        low_stock = sum(1 for m in mat_list if 0 < float(m.current_stock) <= float(m.reorder_level))
        out_stock = sum(1 for m in mat_list if float(m.current_stock) <= 0)

        batches    = ProductionBatch.objects.all()
        total_b    = batches.count()
        completed  = batches.filter(stage="COMPLETED").count()
        cancelled_b = batches.filter(stage="CANCELLED").count()
        active_b   = total_b - completed - cancelled_b
        comp_rate  = round(completed / total_b * 100, 1) if total_b else 0

        suppliers = Supplier.objects.all()
        avg_rel   = round(float(suppliers.aggregate(a=Avg("reliability_score"))["a"] or 0), 1)

        preds = DemandPrediction.objects.filter(actual_qty__isnull=False)
        mapes = [
            abs(float(p.predicted_qty or 0) - float(p.actual_qty or 0)) / float(p.actual_qty or 0) * 100
            for p in preds if float(p.actual_qty or 0) > 0
        ]
        avg_accuracy = round(100 - (sum(mapes) / len(mapes)), 1) if mapes else None

        return Response({
            "revenue": {
                "this_month": round(this_rev, 2), "last_month": round(last_rev, 2),
                "change_pct": rev_change, "ytd": round(ytd_rev, 2),
                "ytd_profit": round(ytd_rev - ytd_cost, 2), "ytd_orders": ytd["orders"] or 0,
            },
            "orders": {
                "this_month": this_ord, "last_month": last_ord, "change_pct": ord_change,
                "total": total_orders, "fulfilled": fulfilled, "pending": pending,
                "cancelled": cancelled, "fulfilled_pct": fulfilled_pct,
            },
            "inventory": {
                "total_materials": len(mat_list), "total_products": Product.objects.count(),
                "ok_stock": ok_stock, "low_stock": low_stock, "out_stock": out_stock,
            },
            "production": {
                "total_batches": total_b, "completed": completed,
                "active": active_b, "cancelled": cancelled_b, "completion_rate": comp_rate,
            },
            "suppliers": {
                "total": suppliers.count(), "active": suppliers.filter(is_active=True).count(),
                "avg_reliability": avg_rel,
            },
            "predictions": {"total": preds.count(), "avg_accuracy": avg_accuracy},
        })


class AnalyticsTrendsView(APIView):
    """Revenue, production and order-status trends for line / area charts."""

    def get(self, request):
        months = int(request.query_params.get("months", 12))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)
        labels = _month_labels(months)

        rev_qs = (
            Order.objects.filter(status="FULFILLED", order_date__gte=cutoff)
            .annotate(month=TruncMonth("order_date"))
            .values("month")
            .annotate(revenue=Sum(REVENUE_EXPR), cost=Sum(COST_EXPR), orders=Count("id"), qty=Sum("quantity"))
            .order_by("month")
        )
        rev_map = {}
        for r in rev_qs:
            lbl  = r["month"].strftime("%b %Y")
            rev  = float(r["revenue"] or 0)
            cost = float(r["cost"] or 0)
            rev_map[lbl] = {
                "revenue": round(rev, 2), "cost": round(cost, 2),
                "profit":  round(rev - cost, 2),
                "margin":  round((rev - cost) / rev * 100, 1) if rev > 0 else 0,
                "orders":  r["orders"], "qty": float(r["qty"] or 0),
            }

        prod_qs = (
            ProductionBatch.objects.filter(started_at__isnull=False, started_at__date__gte=cutoff)
            .annotate(month=TruncMonth("started_at")).values("month")
            .annotate(started=Count("id")).order_by("month")
        )
        comp_qs = (
            ProductionBatch.objects.filter(stage="COMPLETED", completed_at__isnull=False, completed_at__date__gte=cutoff)
            .annotate(month=TruncMonth("completed_at")).values("month")
            .annotate(completed=Count("id")).order_by("month")
        )
        prod_map = {r["month"].strftime("%b %Y"): {"started": r["started"], "completed": 0} for r in prod_qs}
        for r in comp_qs:
            lbl = r["month"].strftime("%b %Y")
            prod_map.setdefault(lbl, {"started": 0, "completed": 0})["completed"] = r["completed"]

        ord_qs = (
            Order.objects.filter(order_date__gte=cutoff)
            .annotate(month=TruncMonth("order_date")).values("month", "status")
            .annotate(count=Count("id")).order_by("month")
        )
        ord_map = defaultdict(lambda: defaultdict(int))
        for r in ord_qs:
            ord_map[r["month"].strftime("%b %Y")][r["status"]] = r["count"]

        revenue_trend = production_trend = order_trend = []
        revenue_trend, production_trend, order_trend = [], [], []
        for lbl in labels:
            rm = rev_map.get(lbl, {})
            revenue_trend.append({
                "month": lbl, "revenue": rm.get("revenue", 0), "cost": rm.get("cost", 0),
                "profit": rm.get("profit", 0), "margin": rm.get("margin", 0),
                "orders": rm.get("orders", 0), "qty": rm.get("qty", 0),
            })
            pm = prod_map.get(lbl, {})
            production_trend.append({"month": lbl, "started": pm.get("started", 0), "completed": pm.get("completed", 0)})
            om = ord_map.get(lbl, {})
            order_trend.append({
                "month": lbl, "PENDING": om.get("PENDING", 0), "CONFIRMED": om.get("CONFIRMED", 0),
                "PROCESSING": om.get("PROCESSING", 0), "FULFILLED": om.get("FULFILLED", 0),
                "CANCELLED": om.get("CANCELLED", 0),
            })

        return Response({
            "revenue_trend":    revenue_trend,
            "production_trend": production_trend,
            "order_trend":      order_trend,
        })


class AnalyticsDistributionView(APIView):
    """Pie-chart distribution data: revenue by category, order statuses, stock health, stages."""

    def get(self, request):
        months = int(request.query_params.get("months", 12))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)

        cat_qs = (
            Order.objects.filter(status="FULFILLED", order_date__gte=cutoff)
            .values("product__category").annotate(value=Sum(REVENUE_EXPR)).order_by("-value")
        )
        revenue_by_category = [
            {"name": CATEGORY_LABELS.get(r["product__category"], r["product__category"]),
             "value": round(float(r["value"] or 0), 2)} for r in cat_qs
        ]

        ord_qs = Order.objects.values("status").annotate(value=Count("id")).order_by("-value")
        orders_by_status = [{"name": STATUS_LABELS.get(r["status"], r["status"]), "value": r["value"]} for r in ord_qs]

        mat_list = list(RawMaterial.objects.all())
        ok = low = out = 0
        for m in mat_list:
            s, rv = float(m.current_stock), float(m.reorder_level)
            if s <= 0:    out += 1
            elif s <= rv: low += 1
            else:          ok  += 1
        materials_by_status = [
            {"name": "In Stock", "value": ok}, {"name": "Low Stock", "value": low},
            {"name": "Out of Stock", "value": out},
        ]

        stage_qs = ProductionBatch.objects.values("stage").annotate(value=Count("id")).order_by("-value")
        production_by_stage = [{"name": r["stage"], "value": r["value"]} for r in stage_qs]

        top_qs = (
            Order.objects.filter(order_date__gte=cutoff).exclude(status="CANCELLED")
            .values("product__name").annotate(value=Sum("quantity")).order_by("-value")[:10]
        )
        top_products = [{"name": r["product__name"], "value": round(float(r["value"] or 0), 2)} for r in top_qs]

        sup_data = [
            {"name": s.name, "value": float(s.reliability_score)}
            for s in Supplier.objects.order_by("-reliability_score")
        ]

        return Response({
            "revenue_by_category": revenue_by_category,
            "orders_by_status":    orders_by_status,
            "materials_by_status": materials_by_status,
            "production_by_stage": production_by_stage,
            "top_products":        top_products,
            "supplier_reliability": sup_data,
        })


class AnalyticsHeatmapView(APIView):
    """
    Product × Month sales heatmap and Supplier × Material availability heatmap.
    """

    def get(self, request):
        months = int(request.query_params.get("months", 6))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)
        labels = _month_labels(months)

        qs = (
            Order.objects.filter(status="FULFILLED", order_date__gte=cutoff)
            .annotate(month=TruncMonth("order_date"))
            .values("month", "product__name")
            .annotate(qty=Sum("quantity"), revenue=Sum(REVENUE_EXPR))
            .order_by("product__name", "month")
        )

        product_set = set()
        qty_data = defaultdict(lambda: defaultdict(float))
        rev_data = defaultdict(lambda: defaultdict(float))
        for r in qs:
            lbl   = r["month"].strftime("%b %Y")
            pname = r["product__name"]
            product_set.add(pname)
            qty_data[pname][lbl] = float(r["qty"] or 0)
            rev_data[pname][lbl] = round(float(r["revenue"] or 0), 2)

        products   = sorted(product_set)
        matrix     = [[qty_data[p].get(m, 0) for m in labels] for p in products]
        rev_matrix = [[rev_data[p].get(m, 0) for m in labels] for p in products]
        all_vals   = [v for row in matrix for v in row if v > 0]
        max_val    = max(all_vals) if all_vals else 1

        sup_qs    = list(SupplierMaterialPrice.objects.select_related("supplier", "material").all())
        sups      = sorted(set(sp.supplier.name for sp in sup_qs))
        mats      = sorted(set(sp.material.name for sp in sup_qs))
        avail_map = {(sp.supplier.name, sp.material.name): 1 if sp.availability == "IN_STOCK" else 0 for sp in sup_qs}
        avail_matrix = [[avail_map.get((s, m), -1) for m in mats] for s in sups]

        return Response({
            "sales": {
                "months": labels, "products": products, "matrix": matrix,
                "rev_matrix": rev_matrix, "max_value": max_val,
            },
            "availability": {"suppliers": sups, "materials": mats, "matrix": avail_matrix},
        })
