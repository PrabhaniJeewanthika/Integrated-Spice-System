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
from django.db.models import Sum  # type: ignore


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def _get_monthly_qty(product, year, month):
    from apps.orders.models import Order
    return float(
        Order.objects.filter(  # type: ignore
            product=product,
            order_date__year=year,
            order_date__month=month,
            status__in=["CONFIRMED", "FULFILLED"],
        ).aggregate(total=Sum("quantity"))["total"]
        or 0
    )


def _ewma_seasonal(product, year, month) -> tuple:
    """
    EWMA + seasonal + trend blend.
    Returns (ewma_qty: float, history: list[float])
    """
    history = []
    for i in range(12, 0, -1):
        y, m = _subtract_months(year, month, i)
        history.append(_get_monthly_qty(product, y, m))

    non_zero = [v for v in history if v > 0]
    
    # If no data found, shift exactly 1 year back at a time (up to 5 years)
    # to find the most recent 12-month history for this exact same month.
    shift_years = 0
    while not non_zero and shift_years < 5:
        shift_years += 1
        history = []
        for i in range(12, 0, -1):
            y, m = _subtract_months(year - shift_years, month, i)
            history.append(_get_monthly_qty(product, y, m))
        non_zero = [v for v in history if v > 0]

    if not non_zero:
        return 0.0, history

    # EWMA α = 0.3 (slightly smoother for spice market)
    alpha = 0.30
    ewma = history[0]
    for h in history[1:]:
        ewma = alpha * h + (1 - alpha) * ewma

    # ── Seasonal signal — same month, prior 3 years ─────────────────────
    seasonal_values = []
    for yr_offset in (1, 2, 3):
        y, m = _subtract_months(year, month, 12 * yr_offset)
        qty = _get_monthly_qty(product, y, m)
        if qty:
            seasonal_values.append(qty)

    if seasonal_values:
        seasonal_avg = sum(seasonal_values) / len(seasonal_values)
        ewma = 0.70 * ewma + 0.30 * seasonal_avg

    # ── Sri Lankan festival seasonality boost ───────────────────────────
    FESTIVAL_BOOSTS = {
        4:  0.35,   # April — Sinhala/Tamil New Year (+35%)
        12: 0.30,   # December — Christmas/New Year (+30%)
        11: 0.18,   # November — Deepavali (+18%)
        8:  0.10,   # August — Esala Perahera (+10%)
        2: -0.08,   # February — lowest demand (-8%)
    }
    boost = FESTIVAL_BOOSTS.get(month, 0.0)
    if boost != 0.0 and len(non_zero) >= 3:
        # Only apply boost if history doesn't already reflect it
        recent_avg = sum(history[-3:]) / 3 if history[-3:] else ewma
        # Soften boost if recent data already captures the pattern
        ewma = ewma * (1 + boost * 0.4)

    # ── Short-term trend (linear slope of last 4 non-zero months) ───────
    recent = [(i, v) for i, v in enumerate(history) if v > 0][-4:]
    if len(recent) >= 3:
        xs = [r[0] for r in recent]
        ys = [r[1] for r in recent]
        x_mean = sum(xs) / len(xs)
        y_mean = sum(ys) / len(ys)
        num = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
        den = sum((x - x_mean) ** 2 for x in xs)
        slope = num / den if den else 0
        # Project 1 step ahead: mild trend adjustment (max ±20%)
        trend_adj = slope / (y_mean or 1)
        trend_adj = max(-0.20, min(0.20, trend_adj))
        ewma = ewma * (1 + trend_adj * 0.5)  # blend 50% of trend signal

    return max(0.0, ewma), history


def predict_demand(product, year, month, skip_ai=False):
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

        # Fetch live weather and inject into predictor
        try:
            from apps.predictions.weather_service import get_weather_for_prediction
            weather = get_weather_for_prediction(year, month)
        except Exception:
            weather = {}

        from ml.core.predictor import predict as ml_predict, model_info
        ml_qty = ml_predict(product.name, history, year, month, weather=weather)

        if ml_qty and ml_qty > 0:
            info = model_info() or {}
            model_name = info.get("best_model", "ML")
            # Blend: 70% ML + 30% EWMA
            final_qty = 0.70 * ml_qty + 0.30 * ewma_qty
            confidence = min(97, confidence + 8)
            if weather.get("temperature"):
                model_name += " + Weather"
                confidence = min(98, confidence + 1)
            layers_used.append(model_name)
    except Exception:
        pass  # ML failure → fall through to EWMA

    if not layers_used:
        layers_used.append("EWMA+Seasonal")

    # ── Layer 3: Gemini AI fine-tuning ───────────────────────────────────
    if not skip_ai:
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


def compute_supply_needs(demand_prediction, skip_ai=False):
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
                    top_supplier = Supplier.objects.get(pk=ranked[0]["supplier_id"])  # type: ignore
                except Supplier.DoesNotExist:  # type: ignore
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
    if shortfalls and not skip_ai:
        try:
            from apps.predictions.ai_service import get_ai_supply_insight
            insight = get_ai_supply_insight(demand_prediction.product.name, shortfalls)
            if insight:
                for r in results:
                    r.setdefault("ai_insight", insight)
        except Exception:
            pass

    return results
