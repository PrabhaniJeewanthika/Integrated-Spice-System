from django.db import models
from apps.raw_materials.models import RawMaterial


class Product(models.Model):
    UNIT_CHOICES = [
        ("kg", "Kilograms"),
        ("g", "Grams"),
        ("packets", "Packets"),
        ("bottles", "Bottles"),
        ("jars", "Jars"),
        ("units", "Units"),
    ]

    name = models.CharField(max_length=200, unique=True)
    barcode = models.CharField(max_length=100, blank=True, null=True, unique=True)
    description = models.TextField(blank=True)
    unit = models.CharField(max_length=20, choices=UNIT_CHOICES, default="packets")
    current_stock = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    image = models.ImageField(upload_to="products/", blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Recipe(models.Model):
    """Bill of Materials: one unit of product requires quantity_per_unit of material."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="recipe")
    material = models.ForeignKey(
        RawMaterial, on_delete=models.PROTECT, related_name="used_in_recipes"
    )
    quantity_per_unit = models.DecimalField(max_digits=12, decimal_places=4)

    class Meta:
        unique_together = [("product", "material")]
        ordering = ["material__name"]

    def __str__(self):
        return (
            f"{self.product.name}: "
            f"{self.quantity_per_unit} {self.material.unit} of {self.material.name}"
        )
