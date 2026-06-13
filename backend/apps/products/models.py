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

    CATEGORY_CHOICES = [
        ("curry_powder", "Curry Powders"),
        ("whole_spice",  "Whole Spices"),
        ("chilli",       "Chilli Products"),
        ("herb",         "Herbs"),
        ("seed",         "Seeds"),
        ("blend",        "Spice Blends"),
        ("other",        "Other"),
    ]

    name             = models.CharField(max_length=200, unique=True)
    barcode          = models.CharField(max_length=100, blank=True, null=True, unique=True)
    category         = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default="other")
    description      = models.TextField(blank=True)
    unit             = models.CharField(max_length=20, choices=UNIT_CHOICES, default="packets")
    selling_price    = models.DecimalField(max_digits=10, decimal_places=2, default=0,
                           help_text="Customer selling price per unit (LKR)")
    cost_price       = models.DecimalField(max_digits=10, decimal_places=2, default=0,
                           help_text="Estimated production cost per unit (LKR)")
    current_stock    = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    min_stock_level  = models.DecimalField(max_digits=12, decimal_places=3, default=0,
                           help_text="Alert threshold for finished-goods stock")
    image            = models.ImageField(upload_to="products/", blank=True, null=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    @property
    def profit_margin(self):
        if self.selling_price and self.cost_price and self.selling_price > 0:
            return round(float((self.selling_price - self.cost_price) / self.selling_price * 100), 1)
        return None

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
