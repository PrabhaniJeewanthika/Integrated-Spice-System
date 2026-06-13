from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum
from django.utils import timezone

from .models import Order
from .serializers import OrderSerializer


class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.select_related("product").all()
    serializer_class = OrderSerializer

    @action(detail=True, methods=["patch"], url_path="status")
    def update_status(self, request, pk=None):
        order = self.get_object()
        new_status = request.data.get("status")
        if new_status not in [s[0] for s in Order.Status.choices]:
            return Response(
                {"detail": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST
            )
        order.status = new_status
        order.save()
        return Response(OrderSerializer(order).data)

    @action(detail=False, methods=["get"], url_path="monthly-summary")
    def monthly_summary(self, request):
        """Return monthly order totals per product for the last 12 months."""
        from apps.products.models import Product
        import datetime

        today = timezone.now().date()
        results = []
        for p in Product.objects.all():
            monthly = []
            for i in range(11, -1, -1):
                # subtract i months from today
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
