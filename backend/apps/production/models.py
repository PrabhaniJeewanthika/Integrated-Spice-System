from django.db import models
from django.conf import settings
from apps.products.models import Product


class ProductionBatch(models.Model):
    class Stage(models.TextChoices):
        MIXING = "MIXING", "Mixing"
        PACKAGING = "PACKAGING", "Packaging"
        QUALITY_CHECK = "QUALITY_CHECK", "Quality Check"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    # Ordered list used by advance_stage logic
    ACTIVE_STAGES = [Stage.MIXING, Stage.PACKAGING, Stage.QUALITY_CHECK, Stage.COMPLETED]

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="batches")
    planned_qty = models.DecimalField(max_digits=12, decimal_places=3)
    actual_qty = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.MIXING)
    notes = models.TextField(blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="production_batches",
    )

    class Meta:
        ordering = ["-started_at"]

    def __str__(self):
        return f"Batch #{self.pk} — {self.product.name} ({self.stage})"

    @property
    def is_active(self):
        return self.stage not in [self.Stage.COMPLETED, self.Stage.CANCELLED]

    def next_stage(self):
        try:
            idx = self.ACTIVE_STAGES.index(self.stage)
            return self.ACTIVE_STAGES[idx + 1] if idx + 1 < len(self.ACTIVE_STAGES) else None
        except ValueError:
            return None
