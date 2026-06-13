from rest_framework import serializers
from .models import Order


class OrderSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model  = Order
        fields = [
            "id",
            "customer_name", "customer_phone", "customer_email",
            "product", "product_name", "quantity",
            "unit_price", "total_amount",
            "status", "payment_status",
            "order_date", "delivery_date",
            "notes", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "product_name", "total_amount", "created_at", "updated_at"]
