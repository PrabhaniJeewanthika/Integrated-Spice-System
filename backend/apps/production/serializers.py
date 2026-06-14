from rest_framework import serializers
from .models import ProductionBatch, QualityCheck


class QualityCheckSerializer(serializers.ModelSerializer):
    inspector_name = serializers.SerializerMethodField()

    class Meta:
        model = QualityCheck
        fields = [
            "id", "result", "color_grade", "aroma_grade", "texture_grade",
            "moisture_pct", "foreign_matter", "notes",
            "inspector", "inspector_name", "checked_at", "updated_at",
        ]
        read_only_fields = ["id", "inspector", "inspector_name", "checked_at", "updated_at"]

    def get_inspector_name(self, obj):
        if obj.inspector:
            return obj.inspector.get_full_name() or obj.inspector.username
        return None


class ProductionBatchSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_unit = serializers.CharField(source="product.unit", read_only=True)
    created_by_name = serializers.SerializerMethodField()
    next_stage = serializers.SerializerMethodField()
    quality_check = QualityCheckSerializer(read_only=True)
    yield_pct = serializers.SerializerMethodField()

    class Meta:
        model = ProductionBatch
        fields = [
            "id", "product", "product_name", "product_unit",
            "planned_qty", "actual_qty", "stage", "next_stage",
            "schedule_date", "notes", "started_at", "completed_at",
            "created_by", "created_by_name", "quality_check", "yield_pct",
        ]
        read_only_fields = [
            "id", "stage", "actual_qty", "started_at",
            "completed_at", "created_by", "product_name", "product_unit",
            "created_by_name", "next_stage", "quality_check", "yield_pct",
        ]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.username
        return None

    def get_next_stage(self, obj):
        return obj.next_stage()

    def get_yield_pct(self, obj):
        if obj.actual_qty and obj.planned_qty and obj.planned_qty > 0:
            return round(float(obj.actual_qty / obj.planned_qty * 100), 1)
        return None
