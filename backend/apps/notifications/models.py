from django.db import models
from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import Supplier


class Notification(models.Model):
    class Type(models.TextChoices):
        LOW_STOCK  = "LOW_STOCK",  "Low Stock Alert"
        SUPPLY_ORDER = "SUPPLY_ORDER", "Supply Order Sent"
        SYSTEM     = "SYSTEM",     "System"

    class Status(models.TextChoices):
        UNREAD = "UNREAD", "Unread"
        READ   = "READ",   "Read"
        SENT   = "SENT",   "SMS Sent"
        FAILED = "FAILED", "SMS Failed"

    type        = models.CharField(max_length=20, choices=Type.choices, default=Type.SYSTEM)
    status      = models.CharField(max_length=10, choices=Status.choices, default=Status.UNREAD)
    title       = models.CharField(max_length=200)
    message     = models.TextField()
    material    = models.ForeignKey(RawMaterial, null=True, blank=True, on_delete=models.SET_NULL)
    supplier    = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL)
    sms_to      = models.CharField(max_length=20, blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)
    read_at     = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.type}] {self.title}"
