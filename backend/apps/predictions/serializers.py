from rest_framework import serializers
from .models import DemandPrediction, SupplyPrediction
from apps.suppliers.services import rank_suppliers_for_material


class SupplyPredictionSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True)
    material_unit = serializers.CharField(source="material.unit", read_only=True)
    recommended_supplier_name = serializers.SerializerMethodField()
    ranked_suppliers = serializers.SerializerMethodField()

    class Meta:
        model = SupplyPrediction
        fields = [
            "id", "material", "material_name", "material_unit",
            "required_qty", "current_stock", "shortfall",
            "recommended_supplier", "recommended_supplier_name",
            "ranked_suppliers",
        ]

    def get_recommended_supplier_name(self, obj):
        return obj.recommended_supplier.name if obj.recommended_supplier else None

    def get_ranked_suppliers(self, obj):
        return rank_suppliers_for_material(obj.material)


class DemandPredictionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    month_label = serializers.CharField(read_only=True)
    mape = serializers.FloatField(read_only=True)
    supply_items = SupplyPredictionSerializer(many=True, read_only=True)

    class Meta:
        model = DemandPrediction
        fields = [
            "id", "product", "product_name",
            "year", "month", "month_label",
            "predicted_qty", "actual_qty", "confidence",
            "model_used", "history_used",
            "mape", "supply_items", "created_at",
        ]
        read_only_fields = [
            "id", "product_name", "month_label", "mape",
            "supply_items", "created_at",
        ]


class RunPredictionSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    year = serializers.IntegerField(min_value=2020, max_value=2100)
    month = serializers.IntegerField(min_value=1, max_value=12)
