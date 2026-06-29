from django.conf import settings
from django.db import models


class BarcodeLog(models.Model):
    SCAN_TYPE_CHOICES = [
        ("PRODUCT",      "Product"),
        ("RAW_MATERIAL", "Raw Material"),
        ("UNKNOWN",      "Unknown"),
    ]
    ACTION_CHOICES = [
        ("LOOKUP",   "Lookup"),
        ("STOCK_IN", "Stock In"),
        ("STOCK_OUT","Stock Out"),
    ]
    STATUS_CHOICES = [
        ("SUCCESS",   "Success"),
        ("NOT_FOUND", "Not Found"),
        ("ERROR",     "Error"),
    ]

    barcode_value = models.CharField(max_length=200)
    scan_type     = models.CharField(max_length=20, choices=SCAN_TYPE_CHOICES, default="UNKNOWN")
    action        = models.CharField(max_length=20, choices=ACTION_CHOICES,    default="LOOKUP")
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES,    default="SUCCESS")

    product = models.ForeignKey(
        "products.Product",
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="barcode_logs",
    )
    raw_material = models.ForeignKey(
        "raw_materials.RawMaterial",
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="barcode_logs",
    )

    quantity    = models.DecimalField(max_digits=10, decimal_places=3, null=True, blank=True)
    notes       = models.TextField(blank=True)
    device_info = models.CharField(max_length=500, blank=True)

    scanned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="barcode_scans",
    )
    scanned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-scanned_at"]

    def __str__(self):
        return f"{self.barcode_value} [{self.scan_type}] {self.action} @ {self.scanned_at:%Y-%m-%d %H:%M}"
