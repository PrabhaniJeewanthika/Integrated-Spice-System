from rest_framework import serializers
from .models import Supplier, SupplierMaterialPrice, SMSLog


class SupplierMaterialPriceSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True)
    material_unit = serializers.CharField(source="material.unit", read_only=True)

    class Meta:
        model = SupplierMaterialPrice
        fields = [
            "id", "supplier", "material", "material_name", "material_unit",
            "unit_price", "availability", "lead_time_days", "updated_at",
        ]
        read_only_fields = ["id", "supplier", "material_name", "material_unit", "updated_at"]


class SupplierSerializer(serializers.ModelSerializer):
    material_count = serializers.SerializerMethodField()

    class Meta:
        model = Supplier
        fields = [
            "id", "name", "phone", "email", "address",
            "reliability_score", "is_active", "notes",
            "material_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "material_count", "created_at", "updated_at"]

    def get_material_count(self, obj):
        return obj.material_prices.count()


class SMSLogSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    material_name = serializers.CharField(source="material.name", read_only=True)

    class Meta:
        model = SMSLog
        fields = [
            "id", "supplier", "supplier_name", "material", "material_name",
            "phone", "message", "status", "error_message", "sent_at",
        ]
        read_only_fields = ["id", "supplier_name", "material_name", "status", "sent_at"]


class RankingWeightsSerializer(serializers.Serializer):
    weight_price = serializers.FloatField(min_value=0, max_value=1, default=0.35)
    weight_availability = serializers.FloatField(min_value=0, max_value=1, default=0.25)
    weight_reliability = serializers.FloatField(min_value=0, max_value=1, default=0.25)
    weight_lead_time = serializers.FloatField(min_value=0, max_value=1, default=0.15)
