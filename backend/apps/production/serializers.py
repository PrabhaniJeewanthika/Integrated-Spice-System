from rest_framework import serializers
from .models import ProductionBatch


class ProductionBatchSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    created_by_name = serializers.SerializerMethodField()
    next_stage = serializers.SerializerMethodField()

    class Meta:
        model = ProductionBatch
        fields = [
            "id", "product", "product_name",
            "planned_qty", "actual_qty", "stage", "next_stage",
            "notes", "started_at", "completed_at",
            "created_by", "created_by_name",
        ]
        read_only_fields = [
            "id", "stage", "actual_qty", "started_at",
            "completed_at", "created_by", "product_name",
            "created_by_name", "next_stage",
        ]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.username
        return None

    def get_next_stage(self, obj):
        return obj.next_stage()
