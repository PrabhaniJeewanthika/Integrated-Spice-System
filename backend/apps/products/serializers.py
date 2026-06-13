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

    class Meta:
        model = Product
        fields = [
            "id", "name", "barcode", "description", "unit",
            "current_stock", "recipe", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "current_stock", "recipe", "created_at", "updated_at"]
