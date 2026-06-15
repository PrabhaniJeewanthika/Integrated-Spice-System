from django.db import models
from apps.products.models import Product
from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import Supplier


class DemandPrediction(models.Model):
    """Stores one demand forecast for a product in a specific month."""

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="demand_predictions"
    )
    year = models.PositiveIntegerField()
    month = models.PositiveIntegerField()
    predicted_qty = models.DecimalField(max_digits=12, decimal_places=2)
    actual_qty = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        help_text="Filled once the month has passed for accuracy tracking",
    )
    confidence = models.PositiveIntegerField(
        default=0,
        help_text="Prediction confidence 0–100 based on data richness",
    )
    model_used = models.CharField(max_length=50, default="EWMA+Seasonal")
    history_used = models.JSONField(
        default=list,
        help_text="Monthly history values fed into the model (oldest → newest)",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("product", "year", "month")]
        ordering = ["-year", "-month"]

    def __str__(self):
        return f"{self.product.name} — {self.year}/{self.month:02d}: {self.predicted_qty}"

    @property
    def month_label(self):
        import calendar
        return f"{calendar.month_abbr[self.month]} {self.year}"

    @property
    def mape(self):
        """Mean Absolute Percentage Error once actual_qty is available."""
        if self.actual_qty and self.predicted_qty:
            return round(
                abs(float(self.actual_qty) - float(self.predicted_qty))
                / float(self.actual_qty)
                * 100,
                1,
            )
        return None


class SupplyPrediction(models.Model):
    """Per-material supply requirement derived from a demand prediction."""

    demand_prediction = models.ForeignKey(
        DemandPrediction, on_delete=models.CASCADE, related_name="supply_items"
    )
    material = models.ForeignKey(RawMaterial, on_delete=models.PROTECT)
    required_qty = models.DecimalField(max_digits=12, decimal_places=3)
    current_stock = models.DecimalField(
        max_digits=12, decimal_places=3,
        help_text="Stock snapshot at time of prediction",
    )
    shortfall = models.DecimalField(
        max_digits=12, decimal_places=3,
        help_text="required − current (0 if sufficient)",
    )
    recommended_supplier = models.ForeignKey(
        Supplier, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-shortfall"]

    def __str__(self):
        return f"{self.material.name}: need {self.required_qty}, have {self.current_stock}"
