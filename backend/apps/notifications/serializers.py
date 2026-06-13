from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True, default=None)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default=None)

    class Meta:
        model = Notification
        fields = [
            "id", "type", "status", "title", "message",
            "material", "material_name",
            "supplier", "supplier_name",
            "sms_to", "created_at", "read_at",
        ]
        read_only_fields = ["id", "created_at", "read_at", "material_name", "supplier_name"]
