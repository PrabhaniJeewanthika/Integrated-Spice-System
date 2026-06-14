from django.db import models
from django.conf import settings


CATEGORY_CHOICES = [
    ("whole_spice", "Whole Spice"),
    ("ground_spice", "Ground Spice"),
    ("herb", "Herb"),
    ("seed", "Seed"),
    ("blend", "Blend"),
    ("additive", "Additive"),
    ("packaging", "Packaging"),
    ("other", "Other"),
]


class RawMaterial(models.Model):
    UNIT_CHOICES = [
        ("kg", "Kilograms"),
        ("g", "Grams"),
        ("L", "Litres"),
        ("ml", "Millilitres"),
        ("units", "Units"),
        ("bags", "Bags"),
    ]

    name    = models.CharField(max_length=200, unique=True)
    barcode = models.CharField(
        max_length=100, unique=True, null=True, blank=True,
        help_text="Unique barcode / SKU for scanner integration",
    )
    unit = models.CharField(max_length=20, choices=UNIT_CHOICES, default="kg")
    category = models.CharField(
        max_length=50, choices=CATEGORY_CHOICES, blank=True, default=""
    )
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="raw_materials/", null=True, blank=True)
    current_stock = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    reorder_level = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    safety_stock = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Minimum buffer stock to maintain at all times",
    )
    expiry_date = models.DateField(
        null=True, blank=True,
        help_text="Batch expiry date — set if materials have a shelf life",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.unit})"

    @property
    def is_low_stock(self):
        return self.current_stock <= self.reorder_level

    @property
    def is_safety_stock_breach(self):
        return float(self.current_stock) < float(self.safety_stock or 0)


class RawMaterialMovement(models.Model):
    IN = "IN"
    OUT = "OUT"
    ADJUSTMENT = "ADJUSTMENT"
    TRANSFER = "TRANSFER"
    MOVEMENT_TYPES = [
        (IN, "Stock In"),
        (OUT, "Stock Out"),
        (ADJUSTMENT, "Adjustment"),
        (TRANSFER, "Transfer"),
    ]

    material = models.ForeignKey(
        RawMaterial, on_delete=models.CASCADE, related_name="movements"
    )
    movement_type = models.CharField(max_length=12, choices=MOVEMENT_TYPES)
    quantity = models.DecimalField(max_digits=12, decimal_places=3)
    date = models.DateField()
    reason = models.CharField(max_length=500, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="material_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]

    def __str__(self):
        return (
            f"{self.movement_type} {self.quantity} {self.material.unit}"
            f" of {self.material.name}"
        )
