from datetime import date, timedelta

from django.db.models import Sum, Count, Avg
from django.db.models.functions import TruncDate, TruncMonth
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Order
from .serializers import OrderSerializer


class OrderViewSet(viewsets.ModelViewSet):
    queryset         = Order.objects.select_related("product", "created_by").all()
    serializer_class = OrderSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        p  = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("product"):
            qs = qs.filter(product_id=p["product"])
        if p.get("date_from"):
            qs = qs.filter(order_date__gte=p["date_from"])
        if p.get("date_to"):
            qs = qs.filter(order_date__lte=p["date_to"])
        return qs

    def perform_create(self, serializer):
        serializer.save(
            created_by=self.request.user if self.request.user.is_authenticated else None
        )

    # ── PATCH /orders/{id}/status/ ───────────────────────────────────────────
    @action(detail=True, methods=["patch"], url_path="status")
    def update_status(self, request, pk=None):
        order      = self.get_object()
        new_status = request.data.get("status")
        if new_status not in [s[0] for s in Order.Status.choices]:
            return Response({"detail": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST)
        order.status = new_status
        order.save()
        return Response(OrderSerializer(order).data)

    # ── GET /orders/analytics/ ────────────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="analytics")
    def analytics(self, request):
        days  = int(request.query_params.get("days", 30))
        since = date.today() - timedelta(days=days)

        # All-time figures
        qs_active     = Order.objects.filter(status__in=["CONFIRMED", "FULFILLED"])
        total_revenue = float(qs_active.aggregate(r=Sum("total_amount"))["r"] or 0)
        avg_order_val = float(qs_active.aggregate(a=Avg("total_amount"))["a"] or 0)
        total_orders  = Order.objects.count()

        # Period figures
        period_qs      = Order.objects.filter(order_date__gte=since)
        period_revenue = float(
            period_qs.filter(status__in=["CONFIRMED", "FULFILLED"])
            .aggregate(r=Sum("total_amount"))["r"] or 0
        )
        period_count   = period_qs.count()

        by_status  = {r["status"]:         r["cnt"] for r in Order.objects.values("status").annotate(cnt=Count("id"))}
        by_payment = {r["payment_status"]: r["cnt"] for r in Order.objects.values("payment_status").annotate(cnt=Count("id"))}

        # Daily trend for the selected period
        daily = [
            {"date": str(r["d"]), "orders": r["cnt"], "revenue": round(float(r["rev"] or 0), 2)}
            for r in (
                Order.objects
                .filter(order_date__gte=since)
                .annotate(d=TruncDate("order_date"))
                .values("d")
                .annotate(cnt=Count("id"), rev=Sum("total_amount"))
                .order_by("d")
            )
        ]

        # Monthly revenue — last 12 months
        today      = date.today()
        twelve_ago = date(today.year - 1, today.month, 1)
        monthly = [
            {
                "year":        r["m"].year,
                "month":       r["m"].month,
                "month_label": r["m"].strftime("%b %Y"),
                "orders":      r["cnt"],
                "revenue":     round(float(r["rev"] or 0), 2),
            }
            for r in (
                Order.objects
                .filter(order_date__gte=twelve_ago, status__in=["CONFIRMED", "FULFILLED"])
                .annotate(m=TruncMonth("order_date"))
                .values("m")
                .annotate(cnt=Count("id"), rev=Sum("total_amount"))
                .order_by("m")
            )
        ]

        # Top customers
        top_customers = list(
            Order.objects
            .filter(status__in=["CONFIRMED", "FULFILLED"])
            .values("customer_name")
            .annotate(total_revenue=Sum("total_amount"), order_count=Count("id"))
            .order_by("-total_revenue")[:10]
        )

        # Top products
        top_products = list(
            Order.objects
            .filter(status__in=["CONFIRMED", "FULFILLED"])
            .values("product__name")
            .annotate(
                total_qty=Sum("quantity"),
                total_revenue=Sum("total_amount"),
                order_count=Count("id"),
            )
            .order_by("-total_revenue")[:10]
        )

        return Response({
            "days": days,
            "summary": {
                "total_revenue":   round(total_revenue, 2),
                "period_revenue":  round(period_revenue, 2),
                "total_orders":    total_orders,
                "period_orders":   period_count,
                "avg_order_value": round(avg_order_val, 2),
                "pending_count":   by_status.get("PENDING", 0),
                "confirmed_count": by_status.get("CONFIRMED", 0),
                "fulfilled_count": by_status.get("FULFILLED", 0),
                "cancelled_count": by_status.get("CANCELLED", 0),
            },
            "by_status":       by_status,
            "by_payment":      by_payment,
            "daily_trend":     daily,
            "monthly_revenue": monthly,
            "top_customers":   [
                {**c, "total_revenue": round(float(c["total_revenue"] or 0), 2)}
                for c in top_customers
            ],
            "top_products":    [
                {
                    "name":          p["product__name"],
                    "total_qty":     float(p["total_qty"] or 0),
                    "total_revenue": round(float(p["total_revenue"] or 0), 2),
                    "order_count":   p["order_count"],
                }
                for p in top_products
            ],
        })

    # ── GET /orders/monthly-summary/ ─────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="monthly-summary")
    def monthly_summary(self, request):
        """Return monthly order totals per product for the last 12 months."""
        from apps.products.models import Product

        today   = date.today()
        results = []
        for p in Product.objects.all():
            monthly = []
            for i in range(11, -1, -1):
                total_months = today.year * 12 + today.month - 1 - i
                y = total_months // 12
                m = total_months % 12 + 1
                qty = Order.objects.filter(
                    product=p,
                    order_date__year=y,
                    order_date__month=m,
                    status__in=["CONFIRMED", "FULFILLED"],
                ).aggregate(total=Sum("quantity"))["total"] or 0
                monthly.append({"year": y, "month": m, "qty": float(qty)})
            results.append({"product_id": p.id, "product_name": p.name, "monthly": monthly})
        return Response(results)
