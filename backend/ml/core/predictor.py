"""
ml/predictor.py — ML model inference service.

Loads the best saved model from ml_models/ and runs predictions.
Falls back gracefully if no model has been trained yet.
"""

import logging
import warnings
from datetime import date
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")
logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parent.parent.parent / "ml_models"
MODEL_PATH  = MODELS_DIR / "best_model.pkl"
META_PATH   = MODELS_DIR / "model_info.json"

_CACHE: dict = {}   # in-process model cache


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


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
    """Return metadata about the trained model, or None."""
    if not META_PATH.exists():
        return None
    import json
    return json.loads(META_PATH.read_text())


def _build_tabular_row(
    product_name: str,
    history: list,
    year: int,
    month: int,
    le,
    feature_cols: list,
    weather: dict | None = None,
) -> np.ndarray:
    """
    Build a single feature vector for tabular models
    (Ridge / Random Forest / XGBoost / LightGBM).
    """
    # Product encoding — handle unseen products gracefully
    try:
        prod_enc = int(le.transform([product_name])[0])
    except ValueError:
        prod_enc = 0

    # Cyclical month encoding
    month_sin = np.sin(2 * np.pi * month / 12)
    month_cos = np.cos(2 * np.pi * month / 12)

    # Season indicators
    is_april = int(month == 4)
    is_dec   = int(month == 12)
    is_nov   = int(month == 11)
    is_aug   = int(month == 8)
    is_feb   = int(month == 2)

    # Year offset — approximate from current year
    year_offset = year - 2024

    # Lag features (history[-1] = most recent month)
    def lag(n):
        idx = len(history) - n
        return history[idx] if 0 <= idx < len(history) else 0.0

    lag_1  = lag(1)
    lag_2  = lag(2)
    lag_3  = lag(3)
    lag_6  = lag(6)
    lag_12 = lag(12)

    # Rolling averages (last 3 and 6 months before target)
    roll_3 = np.mean(history[-3:]) if len(history) >= 3 else np.mean(history)
    roll_6 = np.mean(history[-6:]) if len(history) >= 6 else np.mean(history)

    # Month-over-month change
    mom_change = ((lag_1 - lag_2) / lag_2) if lag_2 > 0 else 0.0
    mom_change = float(np.clip(mom_change, -2, 2))

    # Extra feature columns — use live weather if provided, else 0
    extra_cols = [
        "avg_temperature", "avg_rainfall", "avg_competitor_price",
        "avg_discount", "has_promotion", "has_festival", "has_holiday",
    ]
    weather = weather or {}
    extra_defaults = {
        "avg_temperature":      weather.get("temperature", 0.0),
        "avg_rainfall":         weather.get("rainfall", 0.0),
        "avg_competitor_price": 0.0,
        "avg_discount":         0.0,
        "has_promotion":        0,
        "has_festival":         0,
        "has_holiday":          0,
    }

    base_names = [
        "product_encoded", "month_sin", "month_cos",
        "is_april", "is_dec", "is_nov", "is_aug", "is_feb",
        "year_offset", "lag_1", "lag_2", "lag_3", "lag_6", "lag_12",
        "roll_3", "roll_6", "mom_change",
    ]
    base_vals = [
        prod_enc, month_sin, month_cos,
        is_april, is_dec, is_nov, is_aug, is_feb,
        year_offset,
        lag_1, lag_2, lag_3, lag_6, lag_12,
        roll_3, roll_6, mom_change,
    ]

    row = []
    for col in feature_cols:
        if col in base_names:
            row.append(base_vals[base_names.index(col)])
        else:
            row.append(extra_defaults.get(col, 0.0))

    return np.array(row, dtype=float).reshape(1, -1)


def predict(product_name: str, history: list, year: int, month: int,
            weather: dict | None = None) -> float | None:
    """
    Run inference with the saved best model.

    Args:
        product_name: e.g. "Chilli Powder"
        history:      12 monthly quantities (oldest → newest)
        year, month:  target period
        weather:      optional dict with keys 'temperature' and 'rainfall'
                      (from OpenWeatherMap) — injected into feature row

    Returns:
        Predicted quantity (float) or None if no model is saved.
    """
    payload = _load_payload()
    if payload is None:
        return None

    model_type   = payload["type"]
    model        = payload["model"]
    feature_cols = payload["feature_cols"]

    try:
        if model_type == "tabular":
            le = payload["le"]
            X = _build_tabular_row(product_name, history, year, month, le,
                                   feature_cols, weather=weather)
            pred = float(max(model.predict(X)[0], 0))
            return pred

        elif model_type == "prophet":
            # model is dict: {product_name: Prophet model}
            prod_model = model.get(product_name)
            if prod_model is None:
                return None
            import pandas as pd
            # Build a future dataframe 1 month ahead of training data
            future = prod_model.make_future_dataframe(periods=6, freq="MS")
            forecast = prod_model.predict(future)
            target_ds = pd.Timestamp(date(year, month, 1))
            row = forecast[forecast["ds"] == target_ds]
            if row.empty:
                return None
            return float(max(row["yhat"].values[0], 0))

        elif model_type == "sarima":
            # model is dict: {product_name: fitted result}
            # SARIMA results stored from training — re-forecast
            result = model.get(product_name)
            if result is None:
                return None
            preds = result.forecast(steps=12)
            return float(max(preds.iloc[-1] if hasattr(preds, "iloc") else preds[-1], 0))

    except Exception as exc:
        logger.warning("ML inference failed for %s: %s", product_name, exc)

    return None


def invalidate_cache():
    """Call this after retraining to force a model reload."""
    _CACHE.clear()
