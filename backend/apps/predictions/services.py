"""
Demand prediction service — 3-layer pipeline:

  Layer 1 (Primary)   : Best trained ML model (XGBoost / LightGBM / Prophet / …)
                         loaded from ml_models/best_model.pkl
  Layer 2 (Secondary) : EWMA + seasonal blend (always computed)
  Layer 3 (Optional)  : Gemini AI fine-tuning (+5% confidence boost)

Final blend when ML model is available:
    prediction = 0.70 × ML  +  0.30 × EWMA
When ML not trained yet:
    prediction = EWMA  (+ Gemini blend if key set)

Supply calculation uses BOM: required = predicted × recipe_qty_per_unit
"""

import sys
import os
from decimal import Decimal
from django.db.models import Sum


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def _get_monthly_qty(product, year, month):
    from apps.orders.models import Order
    return float(
        Order.objects.filter(
            product=product,
            order_date__year=year,
            order_date__month=month,
            status__in=["CONFIRMED", "FULFILLED"],
        ).aggregate(total=Sum("quantity"))["total"]
        or 0
    )


def _ewma_seasonal(product, year, month) -> tuple:
    """
    Pure EWMA + seasonal blend.
    Returns (ewma_qty: float, history: list[float])
    """
    history = []
    for i in range(12, 0, -1):
        y, m = _subtract_months(year, month, i)
        history.append(_get_monthly_qty(product, y, m))

    non_zero = [v for v in history if v > 0]
    if not non_zero:
        return 0.0, history

    # EWMA α = 0.35
    alpha = 0.35
    ewma = history[0]
    for h in history[1:]:
        ewma = alpha * h + (1 - alpha) * ewma

    # Seasonal signal — same month, prior 2 years
    seasonal_values = []
    for yr_offset in (1, 2):
        y, m = _subtract_months(year, month, 12 * yr_offset)
        qty = _get_monthly_qty(product, y, m)
        if qty:
            seasonal_values.append(qty)

    if seasonal_values:
        ewma = 0.75 * ewma + 0.25 * (sum(seasonal_values) / len(seasonal_values))

    return ewma, history


def predict_demand(product, year, month):
    """
    Run the full 3-layer prediction pipeline.

    Returns:
        predicted_qty : Decimal
        confidence    : int  (0–99)
        history       : list[float]  (12 months, oldest first)
        model_label   : str  (describes which layers fired)
    """
    # ── Layer 2: EWMA (always compute — used as fallback + blend) ────────
    ewma_qty, history = _ewma_seasonal(product, year, month)
    non_zero = sum(1 for v in history if v > 0)

    if ewma_qty == 0 and non_zero == 0:
        return Decimal("0"), 0, history, "No data"

    final_qty  = ewma_qty
    confidence = min(95, non_zero * 8)
    layers_used = []

    # ── Layer 1: Trained ML model ─────────────────────────────────────────
    try:
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.abspath(__file__))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)

        from ml.predictor import predict as ml_predict, model_info
        ml_qty = ml_predict(product.name, history, year, month)

        if ml_qty and ml_qty > 0:
            info = model_info() or {}
            model_name = info.get("best_model", "ML")
            # Blend: 70% ML + 30% EWMA
            final_qty = 0.70 * ml_qty + 0.30 * ewma_qty
            confidence = min(97, confidence + 8)
            layers_used.append(model_name)
    except Exception:
        pass  # ML failure → fall through to EWMA

    if not layers_used:
        layers_used.append("EWMA+Seasonal")

    # ── Layer 3: Gemini AI fine-tuning ───────────────────────────────────
    try:
        from apps.predictions.ai_service import get_ai_prediction
        ai_qty = get_ai_prediction(product.name, history, year, month)
        if ai_qty and ai_qty > 0:
            final_qty = 0.80 * final_qty + 0.20 * ai_qty
            confidence = min(99, confidence + 5)
            layers_used.append("Gemini AI")
    except Exception:
        pass

    model_label = " + ".join(layers_used)
    predicted   = Decimal(str(round(final_qty, 2)))
    return predicted, confidence, history, model_label


def compute_supply_needs(demand_prediction):
    """
    Compute raw-material requirements for a demand prediction using the BOM.
    """
    from apps.suppliers.services import rank_suppliers_for_material

    predicted = demand_prediction.predicted_qty
    results = []

    for item in demand_prediction.product.recipe.select_related("material").all():
        material = item.material
        required = item.quantity_per_unit * predicted
        current  = material.current_stock
        shortfall = max(Decimal("0"), required - current)

        top_supplier = None
        if shortfall > 0:
            ranked = rank_suppliers_for_material(material)
            if ranked:
                from apps.suppliers.models import Supplier
                try:
                    top_supplier = Supplier.objects.get(pk=ranked[0]["supplier_id"])
                except Supplier.DoesNotExist:
                    pass

        results.append({
            "material":             material,
            "required_qty":         required,
            "current_stock":        current,
            "shortfall":            shortfall,
            "recommended_supplier": top_supplier,
        })

    # Optional Gemini procurement insight
    shortfalls = [
        {
            "material":     r["material"].name,
            "shortfall":    float(r["shortfall"]),
            "top_supplier": r["recommended_supplier"].name if r["recommended_supplier"] else None,
        }
        for r in results if r["shortfall"] > 0
    ]
    if shortfalls:
        try:
            from apps.predictions.ai_service import get_ai_supply_insight
            insight = get_ai_supply_insight(demand_prediction.product.name, shortfalls)
            if insight:
                for r in results:
                    r.setdefault("ai_insight", insight)
        except Exception:
            pass

    return results
