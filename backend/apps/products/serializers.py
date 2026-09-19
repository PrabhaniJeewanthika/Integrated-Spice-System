from rest_framework import serializers
from .models import Product, Recipe


class RecipeItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True)
    material_unit = serializers.CharField(source="material.unit", read_only=True)

    class Meta:
        model = Recipe
        fields = ["id", "material", "material_name", "material_unit", "quantity_per_unit"]


class ProductSerializer(serializers.ModelSerializer):
    recipe = RecipeItemSerializer(many=True, read_only=True)
    image_url = serializers.SerializerMethodField()

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    profit_margin = serializers.SerializerMethodField()

    def get_profit_margin(self, obj):
        return obj.profit_margin

    class Meta:
        model = Product
        fields = [
            "id", "name", "barcode", "category", "description", "unit",
            "selling_price", "cost_price", "profit_margin",
            "current_stock", "min_stock_level",
            "image", "image_url", "recipe",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "current_stock", "recipe", "image_url", "profit_margin", "created_at", "updated_at"]
        extra_kwargs = {
            "image": {"write_only": True, "required": False},
        }
