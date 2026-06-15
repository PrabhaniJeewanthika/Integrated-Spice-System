from django.conf import settings
from django.db import models
from apps.products.models import Product


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING   = "PENDING",   "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        FULFILLED = "FULFILLED", "Fulfilled"
        CANCELLED = "CANCELLED", "Cancelled"

    class PaymentStatus(models.TextChoices):
        UNPAID  = "UNPAID",  "Unpaid"
        PARTIAL = "PARTIAL", "Partially Paid"
        PAID    = "PAID",    "Paid"
        REFUNDED = "REFUNDED", "Refunded"

    # Customer
    customer_name  = models.CharField(max_length=200)
    customer_phone = models.CharField(max_length=20, blank=True)
    customer_email = models.EmailField(blank=True)

    # Order line
    product  = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="orders")
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    unit_price   = models.DecimalField(max_digits=10, decimal_places=2, default=0,
                       help_text="Price per unit at time of order (LKR)")
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0,
                       help_text="quantity × unit_price (auto-calculated)")

    # Status & payment
    status          = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_status  = models.CharField(max_length=10, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)
    payment_amount  = models.DecimalField(
        max_digits=14, decimal_places=2, default=0,
        help_text="Amount actually received so far (LKR)"
    )

    # Dates
    order_date    = models.DateField()
    delivery_date = models.DateField(null=True, blank=True,
                        help_text="Expected or actual delivery date")

    # Extra details
    shipping_address = models.TextField(blank=True)
    notes            = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="orders_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-order_date", "-created_at"]

    def save(self, *args, **kwargs):
        # Auto-calculate total if unit_price is set
        if self.unit_price and self.quantity:
            self.total_amount = self.unit_price * self.quantity
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Order #{self.pk} — {self.product.name} ×{self.quantity} [{self.status}]"
