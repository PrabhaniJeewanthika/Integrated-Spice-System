from rest_framework import serializers
from .models import BarcodeLog


class BarcodeLogSerializer(serializers.ModelSerializer):
    product_name      = serializers.CharField(source="product.name",       read_only=True)
    raw_material_name = serializers.CharField(source="raw_material.name",  read_only=True)
    scanned_by_name   = serializers.SerializerMethodField()

    class Meta:
        model  = BarcodeLog
        fields = [
            "id", "barcode_value", "scan_type", "action", "status",
            "product", "product_name",
            "raw_material", "raw_material_name",
            "quantity", "notes", "device_info",
            "scanned_by", "scanned_by_name",
            "scanned_at",
        ]
        read_only_fields = ["id", "scanned_at", "scanned_by"]

    def get_scanned_by_name(self, obj):
        if obj.scanned_by:
            return obj.scanned_by.get_full_name() or obj.scanned_by.email
        return None
