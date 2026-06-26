"""
ml/trainer.py — Full 6-model training tournament.
Standalone version that reads from PostgreSQL directly.
"""

import json
import logging
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import mean_absolute_error

from core.config import MODEL_PATH, META_PATH
from ml.data import load_monthly_sales, add_features, active_feature_cols

warnings.filterwarnings("ignore")
logger = logging.getLogger(__name__)

TEST_MONTHS  = 3
RANDOM_STATE = 42


def mape(y_true, y_pred):
    y_true, y_pred = np.array(y_true), np.array(y_pred)
    mask = y_true > 0
    if not mask.any():
        return 999.0
    return float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100)


def mae(y_true, y_pred):
    return float(mean_absolute_error(y_true, y_pred))


def _encode_products(df):
    le = LabelEncoder()
    df = df.copy()
    df["product_encoded"] = le.fit_transform(df["product_name"])
    return df, le


def _split(df, test_months):
    unique_dates = sorted(df["date"].unique())
    cutoff = unique_dates[-test_months]
    return df[df["date"] < cutoff].copy(), df[df["date"] >= cutoff].copy()


def _Xy(df, feature_cols):
    df_clean = df.dropna(subset=feature_cols)
    return df_clean[feature_cols].values, df_clean["qty"].values, df_clean


def _train_ridge(X_tr, y_tr, X_te, y_te):
    m = Ridge(alpha=1.0)
    m.fit(X_tr, y_tr)
    preds = np.maximum(m.predict(X_te), 0)
    return m, mape(y_te, preds), mae(y_te, preds)


def _train_rf(X_tr, y_tr, X_te, y_te):
    m = RandomForestRegressor(n_estimators=300, max_depth=8,
                               min_samples_leaf=2, random_state=RANDOM_STATE, n_jobs=-1)
    m.fit(X_tr, y_tr)
    preds = np.maximum(m.predict(X_te), 0)
    return m, mape(y_te, preds), mae(y_te, preds)


def _train_xgb(X_tr, y_tr, X_te, y_te):
    from xgboost import XGBRegressor
    m = XGBRegressor(n_estimators=500, learning_rate=0.05, max_depth=5,
                     subsample=0.8, colsample_bytree=0.8, min_child_weight=3,
                     random_state=RANDOM_STATE, verbosity=0, n_jobs=-1)
    m.fit(X_tr, y_tr, eval_set=[(X_te, y_te)], verbose=False)
    preds = np.maximum(m.predict(X_te), 0)
    return m, mape(y_te, preds), mae(y_te, preds)


def _train_lgb(X_tr, y_tr, X_te, y_te):
    import lightgbm as lgb
    m = lgb.LGBMRegressor(n_estimators=500, learning_rate=0.05, num_leaves=31,
                           min_child_samples=5, subsample=0.8, colsample_bytree=0.8,
                           random_state=RANDOM_STATE, verbose=-1, n_jobs=-1)
    m.fit(X_tr, y_tr, eval_set=[(X_te, y_te)])
    preds = np.maximum(m.predict(X_te), 0)
    return m, mape(y_te, preds), mae(y_te, preds)


def _train_prophet(df_full, test_months):
    from prophet import Prophet
    all_mape, all_mae, models = [], [], {}

    for prod_name, group in df_full.groupby("product_name"):
        group = group.sort_values("date").reset_index(drop=True)
        if len(group) < 6:
            continue
        prophet_df = pd.DataFrame({"ds": pd.to_datetime(group["date"]), "y": group["qty"]})
        train_df   = prophet_df.iloc[:-test_months]
        test_df    = prophet_df.iloc[-test_months:]

        m = Prophet(yearly_seasonality=True, weekly_seasonality=False,
                    daily_seasonality=False, seasonality_mode="multiplicative",
                    changepoint_prior_scale=0.3, seasonality_prior_scale=5.0)
        m.add_seasonality(name="sinhala_new_year", period=365.25, fourier_order=3)
        m.fit(train_df)

        future   = m.make_future_dataframe(periods=test_months, freq="MS")
        forecast = m.predict(future)
        preds    = np.maximum(forecast["yhat"].values[-test_months:], 0)
        all_mape.append(mape(test_df["y"].values, preds))
        all_mae.append(mae(test_df["y"].values, preds))
        models[prod_name] = m

    return models, (float(np.mean(all_mape)) if all_mape else 999.0), \
                   (float(np.mean(all_mae))  if all_mae  else 999.0)


def _train_sarima(df_full, test_months):
    import warnings
    from statsmodels.tsa.statespace.sarimax import SARIMAX
    from statsmodels.tools.sm_exceptions import ConvergenceWarning

    all_mape, all_mae, results = [], [], {}

    for prod_name, group in df_full.groupby("product_name"):
        group = group.sort_values("date").reset_index(drop=True)
        if len(group) < 14:
            continue
        series = group["qty"].values
        train, test = series[:-test_months], series[-test_months:]
        try:
            model = SARIMAX(train, order=(1,1,1), seasonal_order=(1,0,1,12),
                            enforce_stationarity=False, enforce_invertibility=False)
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", ConvergenceWarning)
                warnings.simplefilter("ignore", UserWarning)
                result = model.fit(disp=False)
            preds = np.maximum(result.forecast(steps=test_months), 0)
            all_mape.append(mape(test, preds))
            all_mae.append(mae(test, preds))
            results[prod_name] = result
        except Exception as exc:
            logger.warning("SARIMA failed for %s: %s", prod_name, exc)

    return results, (float(np.mean(all_mape)) if all_mape else 999.0), \
                    (float(np.mean(all_mae))  if all_mae  else 999.0)


def _grade(m):
    if m < 10:   return "Excellent"
    if m < 20:   return "Good"
    if m < 35:   return "Acceptable"
    return "Needs more data"


def train(n_months: int = 36) -> dict:
    """
    Run full model tournament. Returns summary dict with best model info.
    """
    print("=" * 60)
    print("  Spice AI Service — ML Training Pipeline")
    print("=" * 60)

    print(f"Loading {n_months} months of sales data from database...")
    df_raw = load_monthly_sales(n_months)
    if df_raw.empty:
        return {"error": "No sales data found in database."}

    n_products = df_raw["product_name"].nunique()
    n_months_actual = df_raw["date"].nunique()
    print(f"  {n_products} products × {n_months_actual} months = {len(df_raw)} rows")

    df_feat, le = _encode_products(add_features(df_raw))
    feature_cols = active_feature_cols(df_feat)
    print(f"  Features: {len(feature_cols)} columns")

    train_df, test_df = _split(df_feat, TEST_MONTHS)
    X_tr, y_tr, _    = _Xy(train_df, feature_cols)
    X_te, y_te, _    = _Xy(test_df,  feature_cols)
    print(f"  Train: {len(X_tr)} rows  |  Test: {len(X_te)} rows\n")

    results = []

    for name, fn in [
        ("Ridge Regression", lambda: _train_ridge(X_tr, y_tr, X_te, y_te)),
        ("Random Forest",    lambda: _train_rf(X_tr, y_tr, X_te, y_te)),
        ("XGBoost",          lambda: _train_xgb(X_tr, y_tr, X_te, y_te)),
        ("LightGBM",         lambda: _train_lgb(X_tr, y_tr, X_te, y_te)),
    ]:
        print(f"Training {name}...")
        try:
            model, m, m_mae = fn()
            results.append({"name": name, "mape": m, "mae": m_mae,
                            "model": model, "type": "tabular",
                            "le": le, "feature_cols": feature_cols})
        except Exception as e:
            print(f"  FAILED: {e}")

    print("Training Prophet (per-product)...")
    try:
        models_dict, m, m_mae = _train_prophet(df_raw, TEST_MONTHS)
        results.append({"name": "Prophet", "mape": m, "mae": m_mae,
                        "model": models_dict, "type": "prophet",
                        "feature_cols": feature_cols})
    except Exception as e:
        print(f"  FAILED: {e}")

    print("Training SARIMA (per-product)...")
    try:
        models_dict, m, m_mae = _train_sarima(df_raw, TEST_MONTHS)
        results.append({"name": "SARIMA", "mape": m, "mae": m_mae,
                        "model": models_dict, "type": "sarima",
                        "feature_cols": feature_cols})
    except Exception as e:
        print(f"  FAILED: {e}")

    if not results:
        return {"error": "All models failed to train."}

    results.sort(key=lambda r: r["mape"])
    best = results[0]

    # Save best model
    product_stats = {}
    for name, grp in df_raw.groupby("product_name"):
        recent = grp.sort_values("date").tail(12)
        product_stats[name] = {
            "mean":         float(grp["qty"].mean()),
            "std":          float(grp["qty"].std()),
            "last_12":      recent["qty"].tolist(),
            "last_12_dates":[str(d) for d in recent["date"].tolist()],
        }

    payload = {
        "model":        best["model"],
        "type":         best["type"],
        "le":           best.get("le"),
        "feature_cols": best.get("feature_cols", []),
        "product_stats":product_stats,
    }
    joblib.dump(payload, MODEL_PATH, compress=3)

    meta = {
        "best_model": best["name"],
        "mape":       round(best["mape"], 2),
        "mae":        round(best["mae"],  2),
        "model_type": best["type"],
        "n_products": n_products,
        "n_months":   n_months_actual,
    }
    META_PATH.write_text(json.dumps(meta, indent=2))

    # Print results table
    print(f"\n{'=' * 60}")
    print(f"  {'Model':<25} {'MAPE':>8}   {'MAE':>8}  {'Rank'}")
    print(f"{'=' * 60}")
    medals = ["[1st] <<< BEST", "[2nd]", "[3rd]"]
    for i, r in enumerate(results):
        rank = medals[i] if i < 3 else f"[{i+1}]"
        print(f"  {r['name']:<25} {r['mape']:>7.1f}%   {r['mae']:>7.1f}u  {rank}")
    print(f"{'=' * 60}")
    print(f"\nBest model : {best['name']}")
    print(f"MAPE       : {best['mape']:.1f}%")
    print(f"Accuracy   : {_grade(best['mape'])}")
    print(f"Saved to   : {MODEL_PATH}\n")

    from ml.predictor import invalidate_cache
    invalidate_cache()

    return meta
