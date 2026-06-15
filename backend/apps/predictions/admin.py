from django.contrib import admin
from .models import DemandPrediction, SupplyPrediction


class SupplyPredictionInline(admin.TabularInline):
    model = SupplyPrediction
    extra = 0
    readonly_fields = ["material", "required_qty", "current_stock", "shortfall", "recommended_supplier"]


@admin.register(DemandPrediction)
class DemandPredictionAdmin(admin.ModelAdmin):
    list_display = ["product", "year", "month", "predicted_qty", "actual_qty", "confidence"]
    list_filter = ["product", "year"]
    readonly_fields = ["model_used", "history_used", "created_at"]
    inlines = [SupplyPredictionInline]
