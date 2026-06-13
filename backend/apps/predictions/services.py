"""
Demand prediction service.

Algorithm: Exponentially Weighted Moving Average (EWMA) with seasonal blending.

  1. Collect 12 months of confirmed/fulfilled order quantities (oldest→newest).
  2. Apply EWMA with α=0.35 — recent months weighted higher.
  3. Blend with same-month-last-year average (if available) for seasonal signal.
     Formula: 0.75 × EWMA_trend + 0.25 × seasonal_avg
  4. Confidence = min(95, months_with_data × 8).

Supply calculation:
  required_qty = predicted_demand × recipe_qty_per_unit
  shortfall    = max(0, required_qty − current_stock)
"""

from decimal import Decimal
from django.db.models import Sum


def _subtract_months(year, month, n):
    """Return (year, month) that is n calendar months before the given month."""
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def predict_demand(product, year, month):
    """
    Run EWMA+seasonal demand prediction.

    Returns (predicted_qty: Decimal, confidence: int, history: list[float])
    """
    from apps.orders.models import Order

    # Collect 12 months of history (oldest first)
    history = []
    for i in range(12, 0, -1):
        y, m = _subtract_months(year, month, i)
        qty = (
            Order.objects.filter(
                product=product,
                order_date__year=y,
                order_date__month=m,
                status__in=["CONFIRMED", "FULFILLED"],
            ).aggregate(total=Sum("quantity"))["total"]
            or 0
        )
        history.append(float(qty))

    non_zero = [v for v in history if v > 0]
    if not non_zero:
        return Decimal("0"), 0, history

    # EWMA (α = 0.35)
    alpha = 0.35
    ewma = history[0]
    for h in history[1:]:
        ewma = alpha * h + (1 - alpha) * ewma

    # Seasonal signal: average of the same month in the last 2 years
    seasonal_values = []
    for yr_offset in (1, 2):
        y, m = _subtract_months(year, month, 12 * yr_offset)
        qty = (
            Order.objects.filter(
                product=product,
                order_date__year=y,
                order_date__month=m,
                status__in=["CONFIRMED", "FULFILLED"],
            ).aggregate(total=Sum("quantity"))["total"]
            or 0
        )
        if qty:
            seasonal_values.append(float(qty))

    if seasonal_values:
        seasonal_avg = sum(seasonal_values) / len(seasonal_values)
        ewma = 0.75 * ewma + 0.25 * seasonal_avg

    confidence = min(95, len(non_zero) * 8)
    predicted = Decimal(str(round(ewma, 2)))
    return predicted, confidence, history


def compute_supply_needs(demand_prediction):
    """
    Compute required raw materials for a demand prediction using the BOM.
    Returns a list of dicts ready for SupplyPrediction creation.
    """
    from apps.suppliers.services import rank_suppliers_for_material

    predicted = demand_prediction.predicted_qty
    results = []

    for item in demand_prediction.product.recipe.select_related("material").all():
        material = item.material
        required = item.quantity_per_unit * predicted
        current = material.current_stock
        shortfall = max(Decimal("0"), required - current)

        # Find top-ranked supplier for this material (if shortfall exists)
        top_supplier = None
        if shortfall > 0:
            ranked = rank_suppliers_for_material(material)
            if ranked:
                from apps.suppliers.models import Supplier
                try:
                    top_supplier = Supplier.objects.get(pk=ranked[0]["supplier_id"])
                except Supplier.DoesNotExist:
                    pass

        results.append(
            {
                "material": material,
                "required_qty": required,
                "current_stock": current,
                "shortfall": shortfall,
                "recommended_supplier": top_supplier,
            }
        )

    return results
