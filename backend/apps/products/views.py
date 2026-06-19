from decimal import Decimal, InvalidOperation
from datetime import date, timedelta

from django.db.models import Sum, Count, Max
from django.db.models.deletion import ProtectedError
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response

from .models import Product, Recipe
from .serializers import ProductSerializer, RecipeItemSerializer
from apps.accounts.permissions import IsAdmin


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.prefetch_related("recipe__material").all()
    serializer_class = ProductSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.action == "destroy":
            return [IsAdmin()]
        return super().get_permissions()

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        force = request.query_params.get("force", "false").lower() == "true"

        if force:
            product.orders.all().delete()
            product.batches.all().delete()

        try:
            if product.image:
                product.image.delete(save=False)
            product.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except ProtectedError:
            orders_count = product.orders.count()
            batches_count = product.batches.count()
            reasons = []
            if orders_count:
                reasons.append(f"{orders_count} order(s)")
            if batches_count:
                reasons.append(f"{batches_count} production batch(es)")
            return Response(
                {
                    "detail": f"Cannot delete '{product.name}' — it is referenced by {' and '.join(reasons)}. Remove those records first.",
                    "orders_count": orders_count,
                    "batches_count": batches_count,
                },
                status=status.HTTP_409_CONFLICT,
            )

    @action(detail=True, methods=["post"], url_path="image",
            parser_classes=[MultiPartParser, FormParser])
    def upload_image(self, request, pk=None):
        product = self.get_object()
        if "image" not in request.FILES:
            return Response({"detail": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)
        if product.image:
            product.image.delete(save=False)
        product.image = request.FILES["image"]
        product.save()
        return Response(self.get_serializer(product, context={"request": request}).data)

    @action(detail=True, methods=["delete"], url_path="image/remove")
    def remove_image(self, request, pk=None):
        product = self.get_object()
        if product.image:
            product.image.delete(save=False)
            product.image = None
            product.save()
        return Response(self.get_serializer(product, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="recipe")
    def add_recipe_item(self, request, pk=None):
        product = self.get_object()
        serializer = RecipeItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(product=product)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"recipe/(?P<item_id>\d+)")
    def delete_recipe_item(self, request, pk=None, item_id=None):
        product = self.get_object()
        try:
            item = product.recipe.get(pk=item_id)
        except Recipe.DoesNotExist:
            return Response({"detail": "Recipe item not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="adjust-stock")
    def adjust_stock(self, request, pk=None):
        product = self.get_object()
        try:
            amount = Decimal(str(request.data.get("amount", "")))
        except (InvalidOperation, TypeError, ValueError):
            return Response({"detail": "Invalid amount."}, status=status.HTTP_400_BAD_REQUEST)

        new_stock = product.current_stock + amount
        if new_stock < 0:
            return Response(
                {"detail": f"Cannot reduce stock below zero. Current: {float(product.current_stock):.2f}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        product.current_stock = new_stock
        product.save(update_fields=["current_stock"])
        return Response(ProductSerializer(product).data)

    @action(detail=False, methods=["get"], url_path="performance")
    def performance(self, request):
        from apps.orders.models import Order

        days = int(request.query_params.get("days", 30))
        since = date.today() - timedelta(days=days)

        all_stats = (
            Order.objects.filter(status="FULFILLED")
            .values("product")
            .annotate(
                total_units=Sum("quantity"),
                total_revenue=Sum("total_amount"),
                order_count=Count("id"),
                last_order=Max("order_date"),
            )
        )
        stats_map = {s["product"]: s for s in all_stats}

        recent_map = {
            r["product"]: float(r["recent_units"])
            for r in Order.objects.filter(status="FULFILLED", order_date__gte=since)
            .values("product")
            .annotate(recent_units=Sum("quantity"))
        }

        result = []
        for p in Product.objects.all():
            s = stats_map.get(p.id, {})
            recent_units = recent_map.get(p.id, 0.0)
            velocity = round(recent_units / days, 4) if days > 0 else 0
            result.append({
                "id":               p.id,
                "name":             p.name,
                "barcode":          p.barcode,
                "category":         p.category,
                "unit":             p.unit,
                "selling_price":    float(p.selling_price),
                "cost_price":       float(p.cost_price),
                "profit_margin":    p.profit_margin,
                "current_stock":    float(p.current_stock),
                "total_units_sold": float(s.get("total_units") or 0),
                "total_revenue":    float(s.get("total_revenue") or 0),
                "order_count":      s.get("order_count", 0),
                "last_order_date":  str(s["last_order"]) if s.get("last_order") else None,
                "recent_units":     recent_units,
                "velocity":         velocity,
            })

        by_velocity = sorted(result, key=lambda x: -x["velocity"])
        by_revenue  = sorted(result, key=lambda x: -x["total_revenue"])

        total_revenue    = sum(r["total_revenue"] for r in result)
        total_units_sold = sum(r["total_units_sold"] for r in result)
        active_count     = sum(1 for r in result if r["recent_units"] > 0)
        margins = [r["profit_margin"] for r in result if r["profit_margin"] is not None]
        avg_margin = round(sum(margins) / len(margins), 1) if margins else 0

        return Response({
            "days":            days,
            "summary": {
                "total_revenue":    round(total_revenue, 2),
                "total_units_sold": round(total_units_sold, 2),
                "active_products":  active_count,
                "avg_margin":       avg_margin,
            },
            "products":     by_velocity,
            "fast_movers":  by_velocity[:8],
            "slow_movers":  [r for r in sorted(result, key=lambda x: x["velocity"]) if r["recent_units"] == 0][:8]
                            or sorted(result, key=lambda x: x["velocity"])[:8],
            "top_revenue":  by_revenue[:8],
        })
