from django.db import models
from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import Supplier


class Notification(models.Model):
    class Type(models.TextChoices):
        LOW_STOCK            = "LOW_STOCK",            "Low Stock Alert"
        SUPPLY_ORDER         = "SUPPLY_ORDER",         "Supply Order Sent"
        PURCHASE_REQUEST     = "PURCHASE_REQUEST",     "Purchase Request"
        MATERIAL_REQUIREMENT = "MATERIAL_REQUIREMENT", "Material Requirement"
        DELIVERY_REMINDER    = "DELIVERY_REMINDER",    "Delivery Reminder"
        PRODUCTION_ALERT     = "PRODUCTION_ALERT",     "Production Alert"
        ORDER_ALERT          = "ORDER_ALERT",          "Order Alert"
        PREDICTION_ALERT     = "PREDICTION_ALERT",     "Prediction Alert"
        SYSTEM               = "SYSTEM",               "System"

    class Status(models.TextChoices):
        UNREAD = "UNREAD", "Unread"
        READ   = "READ",   "Read"
        SENT   = "SENT",   "SMS Sent"
        FAILED = "FAILED", "SMS Failed"

    class Category(models.TextChoices):
        SUPPLIER = "SUPPLIER", "Supplier"
        INTERNAL = "INTERNAL", "Internal"
        SYSTEM   = "SYSTEM",   "System"

    type           = models.CharField(max_length=22, choices=Type.choices, default=Type.SYSTEM)
    status         = models.CharField(max_length=10, choices=Status.choices, default=Status.UNREAD)
    category       = models.CharField(max_length=10, choices=Category.choices, default=Category.SYSTEM)
    title          = models.CharField(max_length=200)
    message        = models.TextField()
    recipient_name = models.CharField(max_length=200, blank=True)
    material       = models.ForeignKey(RawMaterial, null=True, blank=True, on_delete=models.SET_NULL)
    supplier       = models.ForeignKey(Supplier,    null=True, blank=True, on_delete=models.SET_NULL)
    sms_to         = models.CharField(max_length=20, blank=True)
    sent_at        = models.DateTimeField(null=True, blank=True)
    email_to       = models.EmailField(max_length=254, blank=True)
    email_sent_at  = models.DateTimeField(null=True, blank=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    read_at        = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.type}] {self.title}"
