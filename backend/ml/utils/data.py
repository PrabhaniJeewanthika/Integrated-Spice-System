"""
ml/data.py — Data extraction and feature engineering for ML models.

Extracts monthly sales totals from the Order model, aggregates per product,
and builds a feature-rich DataFrame ready for model training.

If ml_models/monthly_features.json exists (written by import_sales_csv),
weather, festival, holiday, competitor price and promotion features are
merged in automatically.
"""

import json
import numpy as np
import pandas as pd
from datetime import date
from pathlib import Path

FEATURES_PATH = Path(__file__).resolve().parent.parent.parent / "ml_models" / "monthly_features.json"

# Extra feature columns loaded from the dataset (optional — present only when
# import_sales_csv has been run with a rich CSV).
EXTRA_FEATURE_COLS = [
    "avg_temperature",
    "avg_rainfall",
    "avg_competitor_price",
    "avg_discount",
    "has_promotion",
    "has_festival",
    "has_holiday",
]

# Base features always computed from order history
BASE_FEATURE_COLS = [
    "product_encoded",
    "month_sin", "month_cos",
    "is_april", "is_dec", "is_nov", "is_aug", "is_feb",
    "year_offset",
    "lag_1", "lag_2", "lag_3", "lag_6", "lag_12",
    "roll_3", "roll_6",
    "mom_change",
]

# Combined — extras appended only if present in the DataFrame
FEATURE_COLS = BASE_FEATURE_COLS + EXTRA_FEATURE_COLS


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def load_monthly_sales(n_months: int = 36) -> pd.DataFrame:
    """
    Query Order model and return monthly aggregated sales per product.
    Merges in rich features from monthly_features.json when available.

    Returns DataFrame with columns:
        product_id, product_name, year, month, date, qty
        + optional: avg_temperature, avg_rainfall, avg_competitor_price,
                    avg_discount, has_promotion, has_festival, has_holiday
    Sorted by (product_id, date).
    """
    from apps.orders.models import Order
    from apps.products.models import Product
    from django.db.models import Sum  # type: ignore

    today = date.today()
    rows = []

    for product in Product.objects.all():  # type: ignore
        for offset in range(n_months, 0, -1):
            y, m = _subtract_months(today.year, today.month, offset)
            qty = (
                Order.objects.filter(  # type: ignore
                    product=product,
                    order_date__year=y,
                    order_date__month=m,
                    status__in=["CONFIRMED", "FULFILLED"],
                ).aggregate(total=Sum("quantity"))["total"]
                or 0
            )
            rows.append({
                "product_id":   product.id,
                "product_name": product.name,
                "year":         y,
                "month":        m,
                "date":         date(y, m, 1),
                "qty":          float(qty),
            })

    df = pd.DataFrame(rows).sort_values(["product_id", "date"]).reset_index(drop=True)

    # Merge rich features if available
    if FEATURES_PATH.exists():
        df = _merge_rich_features(df)

    return df


def _merge_rich_features(df: pd.DataFrame) -> pd.DataFrame:
    """Load monthly_features.json and left-join onto the sales DataFrame."""
    try:
        with open(FEATURES_PATH, encoding="utf-8") as f:
            feat_data = json.load(f)
    except Exception:
        return df

    feat_rows = []
    for key, vals in feat_data.items():
        parts = key.split("|")
        if len(parts) != 3:
            continue
        product_name, year, month = parts[0], int(parts[1]), int(parts[2])
        feat_rows.append({
            "product_name": product_name,
            "year":         year,
            "month":        month,
            **vals,
        })

    if not feat_rows:
        return df

    feat_df = pd.DataFrame(feat_rows)
    df = df.merge(feat_df, on=["product_name", "year", "month"], how="left")

    # Fill missing extra features with neutral values
    for col in EXTRA_FEATURE_COLS:
        if col in df.columns:
            if col.startswith("has_"):
                df[col] = df[col].fillna(0).astype(int)
            else:
                df[col] = df[col].fillna(df[col].median())

    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add lag, rolling-average, cyclical, and rich external features to the
    monthly sales DataFrame.

    Always-added columns:
        month_sin, month_cos        — cyclical month encoding
        year_offset                 — relative year (0 = first year in dataset)
        is_april, is_dec, is_nov, is_aug, is_feb — Sri Lankan seasonal peaks
        lag_1 … lag_6, lag_12      — recent demand lags
        roll_3, roll_6             — rolling averages
        mom_change                 — month-over-month growth rate

    Added when present from rich CSV import:
        avg_temperature, avg_rainfall, avg_competitor_price,
        avg_discount, has_promotion, has_festival, has_holiday
    """
    df = df.sort_values(["product_id", "date"]).copy()

    # Cyclical month encoding
    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12)

    # Season indicators (Sri Lankan market)
    df["is_april"] = (df["month"] == 4).astype(int)
    df["is_dec"]   = (df["month"] == 12).astype(int)
    df["is_nov"]   = (df["month"] == 11).astype(int)
    df["is_aug"]   = (df["month"] == 8).astype(int)
    df["is_feb"]   = (df["month"] == 2).astype(int)

    # Relative year
    min_year = df["year"].min()
    df["year_offset"] = df["year"] - min_year

    # Lag features (per-product to avoid data leakage across products)
    grp = df.groupby("product_id")["qty"]
    for lag in [1, 2, 3, 6]:
        df[f"lag_{lag}"] = grp.shift(lag)

    # lag_12 — same month last year
    df["lag_12"] = grp.shift(12).fillna(0)

    # Rolling averages (shifted by 1 to avoid leakage)
    for window in [3, 6]:
        df[f"roll_{window}"] = grp.transform(
            lambda x: x.shift(1).rolling(window, min_periods=1).mean()
        )

    # Month-over-month change (clamped to ±200%)
    df["mom_change"] = grp.pct_change().fillna(0).clip(-2, 2)

    return df


def active_feature_cols(df: pd.DataFrame) -> list[str]:
    """Return the feature column list filtered to columns actually in df."""
    return [c for c in FEATURE_COLS if c in df.columns]
