"""
ml/predictor.py — ML model inference.
Loads best_model.pkl and runs predictions.
"""

import json
import logging
import warnings
from datetime import date
from pathlib import Path

import numpy as np

from core.config import MODEL_PATH, META_PATH

warnings.filterwarnings("ignore")
logger = logging.getLogger(__name__)

_CACHE: dict = {}


def _load_payload() -> dict | None:
    if "payload" in _CACHE:
        return _CACHE["payload"]
    if not MODEL_PATH.exists():
        return None
    try:
        import joblib
        payload = joblib.load(MODEL_PATH)
        _CACHE["payload"] = payload
        return payload
    except Exception as exc:
        logger.warning("Could not load ML model: %s", exc)
        return None


def model_info() -> dict | None:
    if not META_PATH.exists():
        return None
    return json.loads(META_PATH.read_text())


def invalidate_cache():
    _CACHE.clear()


def _build_tabular_row(product_name, history, year, month, le, feature_cols):
    try:
        prod_enc = int(le.transform([product_name])[0])
    except ValueError:
        prod_enc = 0

    month_sin = np.sin(2 * np.pi * month / 12)
    month_cos = np.cos(2 * np.pi * month / 12)

    is_april = int(month == 4)
    is_dec   = int(month == 12)
    is_nov   = int(month == 11)
    is_aug   = int(month == 8)
    is_feb   = int(month == 2)

    year_offset = year - 2024

    def lag(n):
        idx = len(history) - n
        return history[idx] if 0 <= idx < len(history) else 0.0

    lag_1  = lag(1)
    lag_2  = lag(2)
    lag_3  = lag(3)
    lag_6  = lag(6)
    lag_12 = lag(12)

    roll_3 = np.mean(history[-3:]) if len(history) >= 3 else np.mean(history)
    roll_6 = np.mean(history[-6:]) if len(history) >= 6 else np.mean(history)

    mom_change = float(np.clip(((lag_1 - lag_2) / lag_2) if lag_2 > 0 else 0.0, -2, 2))

    base_row = [
        prod_enc,
        month_sin, month_cos,
        is_april, is_dec, is_nov, is_aug, is_feb,
        year_offset,
        lag_1, lag_2, lag_3, lag_6, lag_12,
        roll_3, roll_6,
        mom_change,
    ]

    # Pad extra feature columns with 0 if not available at inference time
    extra_cols = [
        "avg_temperature", "avg_rainfall", "avg_competitor_price",
        "avg_discount", "has_promotion", "has_festival", "has_holiday",
    ]
    base_names = [
        "product_encoded", "month_sin", "month_cos",
        "is_april", "is_dec", "is_nov", "is_aug", "is_feb",
        "year_offset", "lag_1", "lag_2", "lag_3", "lag_6", "lag_12",
        "roll_3", "roll_6", "mom_change",
    ]

    extra_vals = [0.0] * sum(1 for c in feature_cols if c in extra_cols)
    row = base_row + extra_vals

    # Trim/pad to exact feature_cols length
    row = row[:len(feature_cols)]
    while len(row) < len(feature_cols):
        row.append(0.0)

    return np.array(row, dtype=float).reshape(1, -1)


def predict(product_name: str, history: list, year: int, month: int) -> float | None:
    """
    Run inference with the saved best model.
    Returns predicted quantity (float) or None if no model is saved.
    """
    payload = _load_payload()
    if payload is None:
        return None

    model_type   = payload["type"]
    model        = payload["model"]
    feature_cols = payload.get("feature_cols", [])

    try:
        if model_type == "tabular":
            le = payload["le"]
            X  = _build_tabular_row(product_name, history, year, month, le, feature_cols)
            return float(max(model.predict(X)[0], 0))

        elif model_type == "prophet":
            import pandas as pd
            prod_model = model.get(product_name)
            if prod_model is None:
                return None
            future   = prod_model.make_future_dataframe(periods=6, freq="MS")
            forecast = prod_model.predict(future)
            target   = pd.Timestamp(date(year, month, 1))
            row      = forecast[forecast["ds"] == target]
            if row.empty:
                return None
            return float(max(row["yhat"].values[0], 0))

        elif model_type == "sarima":
            result = model.get(product_name)
            if result is None:
                return None
            preds = result.forecast(steps=12)
            val   = preds.iloc[-1] if hasattr(preds, "iloc") else preds[-1]
            return float(max(val, 0))

    except Exception as exc:
        logger.warning("ML inference failed for %s: %s", product_name, exc)

    return None
