"""
ml/data.py — Data extraction and feature engineering for ML models.

Extracts monthly sales totals from the Order model, aggregates per product,
and builds a feature-rich DataFrame ready for model training.
"""

import numpy as np
import pandas as pd
from datetime import date


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def load_monthly_sales(n_months: int = 36) -> pd.DataFrame:
    """
    Query Order model and return monthly aggregated sales per product.

    Returns DataFrame with columns:
        product_id, product_name, year, month, date, qty
    Sorted by (product_id, date).
    """
    import django
    from apps.orders.models import Order
    from apps.products.models import Product
    from django.db.models import Sum

    today = date.today()
    rows = []

    for product in Product.objects.all():
        for offset in range(n_months, 0, -1):
            y, m = _subtract_months(today.year, today.month, offset)
            qty = (
                Order.objects.filter(
                    product=product,
                    order_date__year=y,
                    order_date__month=m,
                    status__in=["CONFIRMED", "FULFILLED"],
                ).aggregate(total=Sum("quantity"))["total"]
                or 0
            )
            rows.append({
                "product_id": product.id,
                "product_name": product.name,
                "year": y,
                "month": m,
                "date": date(y, m, 1),
                "qty": float(qty),
            })

    df = pd.DataFrame(rows).sort_values(["product_id", "date"]).reset_index(drop=True)
    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add lag, rolling-average, and cyclical features to the monthly sales DataFrame.

    New columns added:
        month_sin, month_cos        — cyclical month encoding
        year_offset                 — relative year (0 = first year in dataset)
        is_april, is_dec, is_nov, is_aug  — Sri Lankan seasonal peaks
        lag_1 … lag_6              — recent demand lags
        roll_3, roll_6             — rolling averages
        mom_change                 — month-over-month growth rate
    """
    df = df.sort_values(["product_id", "date"]).copy()

    # Cyclical month encoding (avoids discontinuity between Dec and Jan)
    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12)

    # Season indicators (Sri Lankan market)
    df["is_april"]  = (df["month"] == 4).astype(int)   # Sinhala/Tamil New Year
    df["is_dec"]    = (df["month"] == 12).astype(int)  # Christmas/New Year
    df["is_nov"]    = (df["month"] == 11).astype(int)  # Deepavali
    df["is_aug"]    = (df["month"] == 8).astype(int)   # Esala Perahera
    df["is_feb"]    = (df["month"] == 2).astype(int)   # Slowest month

    # Relative year
    min_year = df["year"].min()
    df["year_offset"] = df["year"] - min_year

    # Lag features (per-product to avoid data leakage across products)
    grp = df.groupby("product_id")["qty"]
    for lag in [1, 2, 3, 6]:
        df[f"lag_{lag}"] = grp.shift(lag)

    # lag_12 — same month last year (fill 0 if not available)
    df["lag_12"] = grp.shift(12).fillna(0)

    # Rolling averages (shifted by 1 to avoid leakage)
    for window in [3, 6]:
        df[f"roll_{window}"] = grp.transform(
            lambda x: x.shift(1).rolling(window, min_periods=1).mean()
        )

    # Month-over-month change (clamped to ±200%)
    df["mom_change"] = grp.pct_change().fillna(0).clip(-2, 2)

    return df


FEATURE_COLS = [
    "product_encoded",
    "month_sin", "month_cos",
    "is_april", "is_dec", "is_nov", "is_aug", "is_feb",
    "year_offset",
    "lag_1", "lag_2", "lag_3", "lag_6", "lag_12",
    "roll_3", "roll_6",
    "mom_change",
]
