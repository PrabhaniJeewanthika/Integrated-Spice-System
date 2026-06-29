"""
ml/data.py — Data loading and feature engineering for the AI service.
Reads directly from PostgreSQL (no Django ORM dependency).
"""

import json
from datetime import date

import numpy as np
import pandas as pd

from core.config import FEATURES_PATH
from core.database import get_monthly_sales


EXTRA_FEATURE_COLS = [
    "avg_temperature",
    "avg_rainfall",
    "avg_competitor_price",
    "avg_discount",
    "has_promotion",
    "has_festival",
    "has_holiday",
]

BASE_FEATURE_COLS = [
    "product_encoded",
    "month_sin", "month_cos",
    "is_april", "is_dec", "is_nov", "is_aug", "is_feb",
    "year_offset",
    "lag_1", "lag_2", "lag_3", "lag_6", "lag_12",
    "roll_3", "roll_6",
    "mom_change",
]

FEATURE_COLS = BASE_FEATURE_COLS + EXTRA_FEATURE_COLS


def load_monthly_sales(n_months: int = 36) -> pd.DataFrame:
    """
    Load and return monthly aggregated sales from PostgreSQL.
    Merges rich features from models/monthly_features.json when available.
    """
    rows = get_monthly_sales(n_months)
    if not rows:
        return pd.DataFrame(columns=["product_id", "product_name", "year", "month", "date", "qty"])

    df = pd.DataFrame(rows)
    df["date"] = df.apply(lambda r: date(int(r["year"]), int(r["month"]), 1), axis=1)
    df["qty"]  = df["qty"].astype(float)
    df = df.sort_values(["product_id", "date"]).reset_index(drop=True)

    if FEATURES_PATH.exists():
        df = _merge_rich_features(df)

    return df


def _merge_rich_features(df: pd.DataFrame) -> pd.DataFrame:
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
        feat_rows.append({
            "product_name": parts[0],
            "year":         int(parts[1]),
            "month":        int(parts[2]),
            **vals,
        })

    if not feat_rows:
        return df

    feat_df = pd.DataFrame(feat_rows)
    df = df.merge(feat_df, on=["product_name", "year", "month"], how="left")

    for col in EXTRA_FEATURE_COLS:
        if col in df.columns:
            if col.startswith("has_"):
                df[col] = df[col].fillna(0).astype(int)
            else:
                df[col] = df[col].fillna(df[col].median())

    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.sort_values(["product_id", "date"]).copy()

    df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12)
    df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12)

    df["is_april"] = (df["month"] == 4).astype(int)
    df["is_dec"]   = (df["month"] == 12).astype(int)
    df["is_nov"]   = (df["month"] == 11).astype(int)
    df["is_aug"]   = (df["month"] == 8).astype(int)
    df["is_feb"]   = (df["month"] == 2).astype(int)

    min_year = df["year"].min()
    df["year_offset"] = df["year"] - min_year

    grp = df.groupby("product_id")["qty"]
    for lag in [1, 2, 3, 6]:
        df[f"lag_{lag}"] = grp.shift(lag)
    df["lag_12"] = grp.shift(12).fillna(0)

    for window in [3, 6]:
        df[f"roll_{window}"] = grp.transform(
            lambda x: x.shift(1).rolling(window, min_periods=1).mean()
        )

    df["mom_change"] = grp.pct_change().fillna(0).clip(-2, 2)
    return df


def active_feature_cols(df: pd.DataFrame) -> list[str]:
    return [c for c in FEATURE_COLS if c in df.columns]
