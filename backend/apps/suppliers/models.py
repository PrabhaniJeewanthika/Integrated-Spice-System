from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from apps.raw_materials.models import RawMaterial


class Supplier(models.Model):
    name = models.CharField(max_length=200, unique=True)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    reliability_score = models.DecimalField(
        max_digits=4,
        decimal_places=1,
        default=5.0,
        validators=[MinValueValidator(0), MaxValueValidator(10)],
        help_text="Reliability score 0–10 (Admin-maintained)",
    )
    is_active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-reliability_score", "name"]

    def __str__(self):
        return f"{self.name} (reliability: {self.reliability_score}/10)"


class Availability(models.TextChoices):
    IN_STOCK = "IN_STOCK", "In Stock"
    LIMITED = "LIMITED", "Limited"
    OUT_OF_STOCK = "OUT_OF_STOCK", "Out of Stock"


class SupplierMaterialPrice(models.Model):
    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE, related_name="material_prices"
    )
    material = models.ForeignKey(
        RawMaterial, on_delete=models.CASCADE, related_name="supplier_prices"
    )
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Price per unit (e.g., per kg)",
    )
    availability = models.CharField(
        max_length=20,
        choices=Availability.choices,
        default=Availability.IN_STOCK,
    )
    lead_time_days = models.PositiveIntegerField(
        default=3,
        help_text="Estimated delivery time in days",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("supplier", "material")]
        ordering = ["material__name"]

    def __str__(self):
        return f"{self.supplier.name} → {self.material.name} @ {self.unit_price}/{self.material.unit}"


class SMSLog(models.Model):
    class Status(models.TextChoices):
        SENT = "SENT", "Sent"
        FAILED = "FAILED", "Failed"
        PENDING = "PENDING", "Pending"

    supplier = models.ForeignKey(
        Supplier, on_delete=models.SET_NULL, null=True, related_name="sms_logs"
    )
    material = models.ForeignKey(
        RawMaterial, on_delete=models.SET_NULL, null=True, blank=True
    )
    phone = models.CharField(max_length=20)
    message = models.TextField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    error_message = models.TextField(blank=True)
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-sent_at"]

    def __str__(self):
        return f"SMS to {self.phone} [{self.status}] at {self.sent_at:%Y-%m-%d %H:%M}"
