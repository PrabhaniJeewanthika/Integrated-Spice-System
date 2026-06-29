from django.contrib import admin
from .models import Supplier, SupplierMaterialPrice, SMSLog


class SupplierMaterialPriceInline(admin.TabularInline):
    model = SupplierMaterialPrice
    extra = 1


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ["name", "phone", "reliability_score", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "phone", "email"]
    inlines = [SupplierMaterialPriceInline]


@admin.register(SMSLog)
class SMSLogAdmin(admin.ModelAdmin):
    list_display = ["supplier", "material", "phone", "status", "sent_at"]
    list_filter = ["status"]
    readonly_fields = ["sent_at"]
