from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    material_name = serializers.CharField(source="material.name", read_only=True, default=None)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default=None)

    class Meta:
        model  = Notification
        fields = [
            "id", "type", "status", "category",
            "title", "message",
            "recipient_name",
            "material", "material_name",
            "supplier", "supplier_name",
            "sms_to", "sent_at",
            "email_to", "email_sent_at",
            "created_at", "read_at",
        ]
        read_only_fields = [
            "id", "material_name", "supplier_name",
            "created_at", "read_at", "sent_at", "email_sent_at",
        ]
