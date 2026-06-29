"""
Layer 2 — EWMA + Sri Lankan Seasonal Intelligence.

Standalone version of backend/apps/predictions/services.py — no Django ORM.
Uses core.database for raw PostgreSQL queries.
"""

from core.database import get_monthly_qty


FESTIVAL_BOOSTS = {
    4:  0.35,   # April     — Sinhala/Tamil New Year (+35%)
    12: 0.30,   # December  — Christmas/New Year (+30%)
    11: 0.18,   # November  — Deepavali (+18%)
    8:  0.10,   # August    — Esala Perahera (+10%)
    2: -0.08,   # February  — lowest demand (-8%)
}


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def ewma_seasonal(product_id: int, year: int, month: int) -> tuple[float, list[float]]:
    """
    Compute EWMA + seasonal + trend blended forecast.

    Returns:
        (predicted_qty: float, history: list[float])  — 12-month history, oldest first
    """
    history = []
    for i in range(12, 0, -1):
        y, m = _subtract_months(year, month, i)
        history.append(get_monthly_qty(product_id, y, m))

    non_zero = [v for v in history if v > 0]
    if not non_zero:
        return 0.0, history

    # EWMA (α = 0.30)
    alpha = 0.30
    ewma = history[0]
    for h in history[1:]:
        ewma = alpha * h + (1 - alpha) * ewma

    # Seasonal signal — same month, prior 3 years
    seasonal_values = []
    for yr_offset in (1, 2, 3):
        y, m = _subtract_months(year, month, 12 * yr_offset)
        qty = get_monthly_qty(product_id, y, m)
        if qty:
            seasonal_values.append(qty)

    if seasonal_values:
        seasonal_avg = sum(seasonal_values) / len(seasonal_values)
        ewma = 0.70 * ewma + 0.30 * seasonal_avg

    # Festival boost
    boost = FESTIVAL_BOOSTS.get(month, 0.0)
    if boost != 0.0 and len(non_zero) >= 3:
        ewma = ewma * (1 + boost * 0.4)

    # Short-term trend (linear slope of last 4 non-zero months)
    recent = [(i, v) for i, v in enumerate(history) if v > 0][-4:]
    if len(recent) >= 3:
        xs = [r[0] for r in recent]
        ys = [r[1] for r in recent]
        x_mean = sum(xs) / len(xs)
        y_mean = sum(ys) / len(ys)
        num = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
        den = sum((x - x_mean) ** 2 for x in xs)
        slope = num / den if den else 0
        trend_adj = slope / (y_mean or 1)
        trend_adj = max(-0.20, min(0.20, trend_adj))
        ewma = ewma * (1 + trend_adj * 0.5)

    return max(0.0, ewma), history
