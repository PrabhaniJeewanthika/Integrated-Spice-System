from decimal import Decimal
from rest_framework import serializers
from .models import RawMaterial, RawMaterialMovement


class RawMaterialMovementSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = RawMaterialMovement
        fields = [
            "id", "movement_type", "quantity", "date",
            "reason", "recorded_by_name", "created_at",
        ]
        read_only_fields = ["id", "created_at", "recorded_by_name"]

    def get_recorded_by_name(self, obj):
        if obj.recorded_by:
            return obj.recorded_by.get_full_name() or obj.recorded_by.username
        return None


class RawMaterialSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = RawMaterial
        fields = [
            "id", "name", "unit", "description",
            "image", "image_url",
            "current_stock", "reorder_level", "is_low_stock",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "current_stock", "is_low_stock",
            "image_url", "created_at", "updated_at",
        ]
        extra_kwargs = {"image": {"required": False, "allow_null": True}}

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(obj.image.url)
        return obj.image.url


class AddMovementSerializer(serializers.Serializer):
    movement_type = serializers.ChoiceField(choices=RawMaterialMovement.MOVEMENT_TYPES)
    quantity = serializers.DecimalField(max_digits=12, decimal_places=3, min_value=Decimal("0.001"))
    date = serializers.DateField()
    reason = serializers.CharField(max_length=300, required=False, allow_blank=True)

    def validate(self, data):
        if data["movement_type"] == RawMaterialMovement.OUT:
            material = self.context.get("material")
            if material and data["quantity"] > material.current_stock:
                raise serializers.ValidationError(
                    f"Insufficient stock. Available: {material.current_stock} {material.unit}"
                )
        return data
