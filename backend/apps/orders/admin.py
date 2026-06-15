from django.contrib import admin
from .models import Order


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["__str__", "customer_name", "product", "quantity", "status", "order_date"]
    list_filter = ["status", "product"]
    search_fields = ["customer_name", "customer_phone"]
    date_hierarchy = "order_date"
