from django.db import models
from django.conf import settings
from apps.suppliers.models import Supplier
from apps.raw_materials.models import RawMaterial


class PurchaseOrder(models.Model):
    class Status(models.TextChoices):
        DRAFT     = "DRAFT",     "Draft"
        SENT      = "SENT",      "Sent to Supplier"
        CONFIRMED = "CONFIRMED", "Confirmed"
        RECEIVED  = "RECEIVED",  "Received"
        CANCELLED = "CANCELLED", "Cancelled"

    supplier          = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="purchase_orders")
    status            = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    order_date        = models.DateField()
    expected_delivery = models.DateField(null=True, blank=True)
    actual_delivery   = models.DateField(null=True, blank=True)
    total_amount      = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    notes             = models.TextField(blank=True)
    created_by        = models.ForeignKey(
                            settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                            null=True, related_name="purchase_orders")
    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-order_date", "-created_at"]

    def recalculate_total(self):
        self.total_amount = sum(i.line_total for i in self.items.all())
        self.save(update_fields=["total_amount"])

    def __str__(self):
        return f"PO #{self.pk} — {self.supplier.name} [{self.status}]"


class PurchaseOrderItem(models.Model):
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="items")
    material       = models.ForeignKey(RawMaterial, on_delete=models.PROTECT)
    quantity       = models.DecimalField(max_digits=12, decimal_places=3)
    unit_price     = models.DecimalField(max_digits=10, decimal_places=2)
    received_qty   = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)

    class Meta:
        ordering = ["material__name"]

    @property
    def line_total(self):
        return self.quantity * self.unit_price

    @property
    def shortfall(self):
        if self.received_qty is not None:
            return max(self.quantity - self.received_qty, 0)
        return None

    def __str__(self):
        return f"PO#{self.purchase_order_id} {self.material.name} x{self.quantity}"
