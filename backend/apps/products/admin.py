from django.contrib import admin
from .models import Product, Recipe


class RecipeInline(admin.TabularInline):
    model = Recipe
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "barcode", "unit", "current_stock"]
    search_fields = ["name", "barcode"]
    inlines = [RecipeInline]


@admin.register(Recipe)
class RecipeAdmin(admin.ModelAdmin):
    list_display = ["product", "material", "quantity_per_unit"]
    list_filter = ["product"]
