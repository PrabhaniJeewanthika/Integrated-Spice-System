from django.contrib import admin
from .models import ProductionBatch, QualityCheck


@admin.register(ProductionBatch)
class ProductionBatchAdmin(admin.ModelAdmin):
    list_display = ["__str__", "product", "planned_qty", "actual_qty", "stage", "schedule_date", "started_at"]
    list_filter = ["stage", "product"]
    search_fields = ["product__name"]
    readonly_fields = ["started_at", "completed_at", "created_by"]


@admin.register(QualityCheck)
class QualityCheckAdmin(admin.ModelAdmin):
    list_display = ["__str__", "result", "color_grade", "aroma_grade", "texture_grade", "inspector", "checked_at"]
    list_filter = ["result", "color_grade"]
    readonly_fields = ["checked_at", "updated_at"]
