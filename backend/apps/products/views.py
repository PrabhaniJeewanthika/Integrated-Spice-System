from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Product, Recipe
from .serializers import ProductSerializer, RecipeItemSerializer
from apps.accounts.permissions import IsAdmin


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.prefetch_related("recipe__material").all()
    serializer_class = ProductSerializer

    def get_permissions(self):
        if self.action == "destroy":
            return [IsAdmin()]
        return super().get_permissions()

    @action(detail=True, methods=["post"], url_path="recipe")
    def add_recipe_item(self, request, pk=None):
        product = self.get_object()
        serializer = RecipeItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(product=product)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["delete"],
        url_path=r"recipe/(?P<item_id>\d+)",
    )
    def delete_recipe_item(self, request, pk=None, item_id=None):
        product = self.get_object()
        try:
            item = product.recipe.get(pk=item_id)
        except Recipe.DoesNotExist:
            return Response(
                {"detail": "Recipe item not found."}, status=status.HTTP_404_NOT_FOUND
            )
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
