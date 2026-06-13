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
        serializer = self.get_serializer(product, context={"request": request})
        return Response(serializer.data)

    @action(detail=True, methods=["delete"], url_path="image/remove")
    def remove_image(self, request, pk=None):
        product = self.get_object()
        if product.image:
            product.image.delete(save=False)
            product.image = None
            product.save()
        serializer = self.get_serializer(product, context={"request": request})
        return Response(serializer.data)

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
