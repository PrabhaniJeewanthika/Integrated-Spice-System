from rest_framework import serializers
from .models import Order


class OrderSerializer(serializers.ModelSerializer):
    product_name    = serializers.CharField(source="product.name",  read_only=True)
    product_unit    = serializers.CharField(source="product.unit",  read_only=True)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model  = Order
        fields = [
            "id",
            "customer_name", "customer_phone", "customer_email",
            "product", "product_name", "product_unit",
            "quantity", "unit_price", "total_amount",
            "status", "payment_status", "payment_amount",
            "order_date", "delivery_date",
            "shipping_address", "notes",
            "created_by", "created_by_name",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "product_name", "product_unit", "total_amount",
            "created_by", "created_by_name",
            "created_at", "updated_at",
        ]

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.email
        return None
