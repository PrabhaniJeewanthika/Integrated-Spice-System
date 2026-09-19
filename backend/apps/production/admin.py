from django.contrib import admin
from .models import ProductionBatch


@admin.register(ProductionBatch)
class ProductionBatchAdmin(admin.ModelAdmin):
    list_display = ["__str__", "product", "planned_qty", "actual_qty", "stage", "started_at"]
    list_filter = ["stage", "product"]
    search_fields = ["product__name"]
    readonly_fields = ["started_at", "completed_at", "created_by"]
