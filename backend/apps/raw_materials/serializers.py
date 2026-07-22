from decimal import Decimal
from rest_framework import serializers
from .models import RawMaterial, RawMaterialMovement


class RawMaterialMovementSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.SerializerMethodField()
    material_name = serializers.CharField(source="material.name", read_only=True)
    material_unit = serializers.CharField(source="material.unit", read_only=True)

    class Meta:
        model = RawMaterialMovement
        fields = [
            "id", "material", "material_name", "material_unit",
            "movement_type", "quantity", "date",
            "reason", "recorded_by_name", "created_at",
        ]
        read_only_fields = ["id", "created_at", "recorded_by_name", "material_name", "material_unit"]

    def get_recorded_by_name(self, obj):
        if obj.recorded_by:
            return obj.recorded_by.get_full_name() or obj.recorded_by.username
        return None


class RawMaterialSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)
    is_safety_stock_breach = serializers.BooleanField(read_only=True)
    image_url = serializers.SerializerMethodField()
    category_display = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = RawMaterial
        fields = [
            "id", "name", "barcode", "unit", "category", "category_display",
            "description", "image", "image_url",
            "current_stock", "reorder_level", "safety_stock",
            "expiry_date", "is_low_stock", "is_safety_stock_breach",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "current_stock", "is_low_stock", "is_safety_stock_breach",
            "category_display", "image_url", "created_at", "updated_at",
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
    quantity = serializers.DecimalField(max_digits=12, decimal_places=3, min_value=Decimal("0"))
    date = serializers.DateField()
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True)

    def validate(self, data):
        material = self.context.get("material")
        mtype = data["movement_type"]

        if mtype == RawMaterialMovement.OUT:
            if material and data["quantity"] > material.current_stock:
                raise serializers.ValidationError(
                    f"Insufficient stock. Available: {material.current_stock} {material.unit}"
                )

        if mtype == RawMaterialMovement.IN and data["quantity"] < Decimal("0.001"):
            raise serializers.ValidationError("Stock-in quantity must be greater than 0.")

        return data
