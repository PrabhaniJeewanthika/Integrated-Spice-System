from django.contrib import admin
from .models import BarcodeLog


@admin.register(BarcodeLog)
class BarcodeLogAdmin(admin.ModelAdmin):
    list_display  = ("barcode_value", "scan_type", "action", "status", "product", "raw_material", "scanned_by", "scanned_at")
    list_filter   = ("scan_type", "action", "status", "scanned_at")
    search_fields = ("barcode_value", "product__name", "raw_material__name", "scanned_by__email")
    readonly_fields = ("scanned_at",)
    ordering      = ("-scanned_at",)
