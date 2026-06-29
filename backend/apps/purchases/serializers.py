from rest_framework import serializers
from .models import PurchaseOrder, PurchaseOrderItem


class PurchaseOrderItemSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True)
    material_unit = serializers.CharField(source="material.unit", read_only=True)
    line_total    = serializers.SerializerMethodField()
    shortfall     = serializers.SerializerMethodField()

    class Meta:
        model  = PurchaseOrderItem
        fields = [
            "id", "material", "material_name", "material_unit",
            "quantity", "unit_price", "received_qty", "line_total", "shortfall",
        ]

    def get_line_total(self, obj):
        return float(obj.line_total)

    def get_shortfall(self, obj):
        s = obj.shortfall
        return float(s) if s is not None else None


class PurchaseOrderSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    created_by_name = serializers.SerializerMethodField()
    items         = PurchaseOrderItemSerializer(many=True, read_only=True)
    item_count    = serializers.SerializerMethodField()

    class Meta:
        model  = PurchaseOrder
        fields = [
            "id", "supplier", "supplier_name", "status",
            "order_date", "expected_delivery", "actual_delivery",
            "total_amount", "notes",
            "created_by", "created_by_name", "created_at", "updated_at",
            "items", "item_count",
        ]
        read_only_fields = ["id", "total_amount", "created_by", "created_at", "updated_at"]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.username
        return None

    def get_item_count(self, obj):
        return obj.items.count()
