"""
Reports & Analytics API
"""
from datetime import date, timedelta
from collections import defaultdict
from decimal import Decimal

from django.db.models import Sum, Count, Avg, F, ExpressionWrapper, DecimalField
from django.db.models.functions import TruncMonth
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.orders.models import Order
from apps.raw_materials.models import RawMaterial
from apps.products.models import Product
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.predictions.models import DemandPrediction
from apps.purchases.models import PurchaseOrder


# ── helpers ───────────────────────────────────────────────────────────────────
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


# ══════════════════════════════════════════════════════════════════════════════
class RevenueTrendView(APIView):
    """
    Monthly revenue, cost & profit for fulfilled orders.
    Revenue is computed dynamically as quantity × product.selling_price
    so it works even before total_amount is back-filled.
    """

    def get(self, request):
        months = int(request.query_params.get("months", 12))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)

        # ── Monthly revenue + cost ────────────────────────────────────────────
        monthly_qs = (
            Order.objects
            .filter(status="FULFILLED", order_date__gte=cutoff)
            .annotate(month=TruncMonth("order_date"))
            .values("month")
            .annotate(
                revenue=Sum(REVENUE_EXPR),
                cost=Sum(COST_EXPR),
                orders=Count("id"),
                units=Sum("quantity"),
            )
            .order_by("month")
        )

        monthly_map = {}
        for r in monthly_qs:
            label = r["month"].strftime("%b %Y")
            rev  = float(r["revenue"] or 0)
            cost = float(r["cost"]    or 0)
            monthly_map[label] = {
                "revenue": rev,
                "cost":    cost,
                "profit":  round(rev - cost, 2),
                "margin":  round((rev - cost) / rev * 100, 1) if rev > 0 else 0,
                "orders":  r["orders"],
                "units":   float(r["units"] or 0),
            }

        labels = _month_labels(months)
        chart_data = []
        for label in labels:
            m = monthly_map.get(label, {})
            chart_data.append({
                "month":   label,
                "revenue": round(m.get("revenue", 0), 2),
                "cost":    round(m.get("cost",    0), 2),
                "profit":  round(m.get("profit",  0), 2),
                "margin":  m.get("margin", 0),
                "orders":  m.get("orders", 0),
                "units":   round(m.get("units", 0), 1),
            })

        # ── Revenue by category ───────────────────────────────────────────────
        cat_qs = (
            Order.objects
            .filter(status="FULFILLED", order_date__gte=cutoff)
            .values("product__category")
            .annotate(revenue=Sum(REVENUE_EXPR), units=Sum("quantity"))
            .order_by("-revenue")
        )
        by_category = [
            {
                "category": CATEGORY_LABELS.get(r["product__category"], r["product__category"]),
                "key":      r["product__category"],
                "revenue":  round(float(r["revenue"] or 0), 2),
                "units":    round(float(r["units"]   or 0), 1),
            }
            for r in cat_qs
        ]

        # ── Revenue by product (top 8) ────────────────────────────────────────
        prod_qs = (
            Order.objects
            .filter(status="FULFILLED", order_date__gte=cutoff)
            .values("product__name")
            .annotate(revenue=Sum(REVENUE_EXPR), units=Sum("quantity"))
            .order_by("-revenue")[:8]
        )
        by_product = [
            {
                "name":    r["product__name"],
                "revenue": round(float(r["revenue"] or 0), 2),
                "units":   round(float(r["units"]   or 0), 1),
            }
            for r in prod_qs
        ]

        # ── Totals ────────────────────────────────────────────────────────────
        totals = Order.objects.filter(status="FULFILLED", order_date__gte=cutoff).aggregate(
            revenue=Sum(REVENUE_EXPR),
            cost=Sum(COST_EXPR),
            orders=Count("id"),
        )
        total_rev  = float(totals["revenue"] or 0)
        total_cost = float(totals["cost"]    or 0)
        total_profit = total_rev - total_cost

        # Best month
        best = max(chart_data, key=lambda x: x["revenue"], default=None)

        # Purchase spend this period
        po_spend = PurchaseOrder.objects.filter(
            status="RECEIVED",
            order_date__gte=cutoff,
        ).aggregate(s=Sum("total_amount"))["s"] or 0

        return Response({
            "chart_data":    chart_data,
            "by_category":   by_category,
            "by_product":    by_product,
            "total_revenue": round(total_rev, 2),
            "total_cost":    round(total_cost, 2),
            "total_profit":  round(total_profit, 2),
            "avg_margin":    round(total_profit / total_rev * 100, 1) if total_rev > 0 else 0,
            "total_orders":  totals["orders"] or 0,
            "best_month":    best["month"] if best and best["revenue"] > 0 else None,
            "best_month_rev": best["revenue"] if best else 0,
            "po_spend":      round(float(po_spend), 2),
        })


# ══════════════════════════════════════════════════════════════════════════════
class SalesTrendView(APIView):
    """Monthly fulfilled order qty per product — last N months."""

    def get(self, request):
        months = int(request.query_params.get("months", 12))
        cutoff = date.today().replace(day=1) - timedelta(days=(months - 1) * 30)

        qs = (
            Order.objects
            .filter(status="FULFILLED", order_date__gte=cutoff)
            .annotate(month=TruncMonth("order_date"))
            .values("month", "product__name")
            .annotate(total_qty=Sum("quantity"))
            .order_by("month", "product__name")
        )

        monthly = defaultdict(dict)
        products = set()
        for row in qs:
            label = row["month"].strftime("%b %Y")
            pname = row["product__name"]
            monthly[label][pname] = float(row["total_qty"])
            products.add(pname)

        chart_data = []
        for label in _month_labels(months):
            row = {"month": label}
            for p in sorted(products):
                row[p] = monthly.get(label, {}).get(p, 0)
            chart_data.append(row)

        totals = defaultdict(float)
        for label_data in monthly.values():
            for pname, qty in label_data.items():
                totals[pname] += qty
        top = sorted(totals.items(), key=lambda x: x[1], reverse=True)[:5]

        return Response({
            "chart_data":   chart_data,
            "products":     sorted(products),
            "top_products": [{"name": n, "qty": round(q)} for n, q in top],
        })


# ══════════════════════════════════════════════════════════════════════════════
class InventoryStatusView(APIView):
    """Current stock vs reorder level for all raw materials."""

    def get(self, request):
        materials = RawMaterial.objects.all().order_by("name")
        data, low_count = [], 0
        for m in materials:
            stock   = float(m.current_stock)
            reorder = float(m.reorder_level)
            if stock <= 0:
                status = "OUT"
            elif stock <= reorder:
                status = "LOW"
            else:
                status = "OK"
            if status != "OK":
                low_count += 1
            data.append({
                "name":          m.name,
                "unit":          m.unit,
                "current_stock": stock,
                "reorder_level": reorder,
                "status":        status,
                "pct":           min(round(stock / reorder * 100, 1) if reorder > 0 else 100, 200),
            })

        prod_data = [
            {
                "name":          p.name,
                "barcode":       p.barcode,
                "current_stock": float(p.current_stock),
                "unit":          p.unit,
            }
            for p in Product.objects.all().order_by("name")
        ]

        return Response({
            "raw_materials":   data,
            "products":        prod_data,
            "low_stock_count": low_count,
            "total_materials": materials.count(),
        })


# ══════════════════════════════════════════════════════════════════════════════
class SupplierPerformanceView(APIView):
    """Supplier ranking table + best price per material."""

    def get(self, request):
        suppliers = Supplier.objects.prefetch_related("material_prices__material").all()
        data = []
        for s in suppliers:
            prices    = s.material_prices.all()
            avg_price = prices.aggregate(avg=Avg("unit_price"))["avg"] or 0
            in_stock  = prices.filter(availability="IN_STOCK").count()
            total     = prices.count()
            data.append({
                "id":               s.id,
                "name":             s.name,
                "reliability_score": float(s.reliability_score),
                "avg_price_lkr":    round(float(avg_price), 2),
                "materials_supplied": total,
                "in_stock_count":   in_stock,
                "availability_pct": round(in_stock / total * 100, 1) if total else 0,
                "email":            s.email,
                "phone":            s.phone,
            })

        prices_qs = SupplierMaterialPrice.objects.select_related("supplier", "material")
        best = {}
        for p in prices_qs:
            mat = p.material.name
            if mat not in best or float(p.unit_price) < best[mat]["price"]:
                best[mat] = {
                    "material":     mat,
                    "supplier":     p.supplier.name,
                    "price":        float(p.unit_price),
                    "unit":         p.material.unit,
                    "availability": p.availability,
                }

        return Response({
            "suppliers":   sorted(data, key=lambda x: x["reliability_score"], reverse=True),
            "best_prices": sorted(best.values(), key=lambda x: x["material"]),
        })


# ══════════════════════════════════════════════════════════════════════════════
class PredictionAccuracyView(APIView):
    """Predicted vs actual demand where actuals have been recorded."""

    def get(self, request):
        predictions = (
            DemandPrediction.objects
            .filter(actual_qty__isnull=False)
            .select_related("product")
            .order_by("year", "month")
        )

        rows, mapes = [], []
        for p in predictions:
            pred   = float(p.predicted_qty)
            actual = float(p.actual_qty)
            if actual > 0:
                mape = abs(pred - actual) / actual * 100
                mapes.append(mape)
                mape_val = round(mape, 1)
            else:
                mape_val = None
            rows.append({
                "product":   p.product.name,
                "year":      p.year,
                "month":     p.month,
                "predicted": pred,
                "actual":    actual,
                "mape":      mape_val,
                "label":     f"{p.year}-{p.month:02d}",
            })

        return Response({
            "rows":         rows,
            "overall_mape": round(sum(mapes) / len(mapes), 1) if mapes else None,
            "count":        len(rows),
        })


# ══════════════════════════════════════════════════════════════════════════════
class OverviewView(APIView):
    """Summary KPIs for the reports header cards."""

    def get(self, request):
        today      = date.today()
        this_month = today.replace(day=1)
        last_month = (this_month - timedelta(days=1)).replace(day=1)

        this_m = Order.objects.filter(
            status="FULFILLED", order_date__gte=this_month
        ).aggregate(
            qty=Sum("quantity"),
            cnt=Count("id"),
            rev=Sum(REVENUE_EXPR),
        )
        last_m = Order.objects.filter(
            status="FULFILLED",
            order_date__gte=last_month,
            order_date__lt=this_month,
        ).aggregate(
            qty=Sum("quantity"),
            cnt=Count("id"),
            rev=Sum(REVENUE_EXPR),
        )

        return Response({
            "this_month_orders":   this_m["cnt"] or 0,
            "this_month_qty":      round(float(this_m["qty"] or 0)),
            "this_month_revenue":  round(float(this_m["rev"] or 0), 2),
            "last_month_orders":   last_m["cnt"] or 0,
            "last_month_qty":      round(float(last_m["qty"] or 0)),
            "last_month_revenue":  round(float(last_m["rev"] or 0), 2),
            "low_stock_materials": RawMaterial.objects.filter(
                current_stock__lte=F("reorder_level")
            ).count(),
            "total_materials":     RawMaterial.objects.count(),
            "total_products":      Product.objects.count(),
            "total_suppliers":     Supplier.objects.count(),
            "pending_orders":      Order.objects.filter(status="PENDING").count(),
        })
