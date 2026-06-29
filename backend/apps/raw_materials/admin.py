from django.contrib import admin
from .models import RawMaterial, RawMaterialMovement


@admin.register(RawMaterial)
class RawMaterialAdmin(admin.ModelAdmin):
    list_display = ["name", "unit", "current_stock", "reorder_level", "is_low_stock"]
    list_filter = ["unit"]
    search_fields = ["name"]


@admin.register(RawMaterialMovement)
class RawMaterialMovementAdmin(admin.ModelAdmin):
    list_display = ["material", "movement_type", "quantity", "date", "recorded_by"]
    list_filter = ["movement_type", "date"]
    search_fields = ["material__name", "reason"]
