"""
ml/trainer.py — Full model training pipeline.

Trains 6 models on monthly spice sales data, evaluates each on a 3-month
holdout, and saves the best-performing model to disk.

Models:
  1. Ridge Regression (Linear baseline)
  2. Random Forest
  3. XGBoost
  4. LightGBM
  5. Prophet (per-product seasonal decomposition)
  6. SARIMA (per-product ARIMA with seasonal component)

Metric: MAPE (Mean Absolute Percentage Error) — lower is better.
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

warnings.filterwarnings("ignore")
logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parent.parent / "ml_models"
MODELS_DIR.mkdir(exist_ok=True)

TEST_MONTHS = 3   # holdout window for evaluation
RANDOM_STATE = 42


# ── Metric helpers ─────────────────────────────────────────────────────────────

def mape(y_true, y_pred):
    """Mean Absolute Percentage Error (ignores zero-actual rows)."""
    y_true, y_pred = np.array(y_true), np.array(y_pred)
    mask = y_true > 0
    if not mask.any():
        return 999.0
    return float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100)


def mae(y_true, y_pred):
    return float(mean_absolute_error(y_true, y_pred))


# ── Data preparation ───────────────────────────────────────────────────────────

def _encode_products(df: pd.DataFrame):
    le = LabelEncoder()
    df = df.copy()
    df["product_encoded"] = le.fit_transform(df["product_name"])
    return df, le


def _split(df: pd.DataFrame, test_months: int):
    """
    Temporal train/test split.
    Test set = the last `test_months` date-months (per product).
    """
    unique_dates = sorted(df["date"].unique())
    cutoff = unique_dates[-test_months]
    train = df[df["date"] < cutoff].copy()
    test  = df[df["date"] >= cutoff].copy()
    return train, test


def _tabular_Xy(df, feature_cols):
    """Drop rows with NaN in features; return X, y arrays."""
    df_clean = df.dropna(subset=feature_cols)
    X = df_clean[feature_cols].values
    y = df_clean["qty"].values
    return X, y, df_clean


# ── Individual model trainers ─────────────────────────────────────────────────

def _train_ridge(X_train, y_train, X_test, y_test):
    model = Ridge(alpha=1.0)
    model.fit(X_train, y_train)
    preds = np.maximum(model.predict(X_test), 0)
    return model, mape(y_test, preds), mae(y_test, preds), preds


def _train_random_forest(X_train, y_train, X_test, y_test):
    model = RandomForestRegressor(
        n_estimators=300,
        max_depth=8,
        min_samples_leaf=2,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    preds = np.maximum(model.predict(X_test), 0)
    return model, mape(y_test, preds), mae(y_test, preds), preds


def _train_xgboost(X_train, y_train, X_test, y_test):
    from xgboost import XGBRegressor
    model = XGBRegressor(
        n_estimators=500,
        learning_rate=0.05,
        max_depth=5,
        subsample=0.8,
        colsample_bytree=0.8,
        min_child_weight=3,
        random_state=RANDOM_STATE,
        verbosity=0,
        n_jobs=-1,
    )
    model.fit(X_train, y_train, eval_set=[(X_test, y_test)], verbose=False)
    preds = np.maximum(model.predict(X_test), 0)
    return model, mape(y_test, preds), mae(y_test, preds), preds


def _train_lightgbm(X_train, y_train, X_test, y_test):
    import lightgbm as lgb
    model = lgb.LGBMRegressor(
        n_estimators=500,
        learning_rate=0.05,
        num_leaves=31,
        min_child_samples=5,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=RANDOM_STATE,
        verbose=-1,
        n_jobs=-1,
    )
    model.fit(X_train, y_train, eval_set=[(X_test, y_test)])
    preds = np.maximum(model.predict(X_test), 0)
    return model, mape(y_test, preds), mae(y_test, preds), preds


def _train_prophet(df_full: pd.DataFrame, test_months: int):
    """
    Train one Prophet model per product, evaluate on holdout,
    return dict of per-product models + mean MAPE.
    """
    from prophet import Prophet

    all_mape, all_mae = [], []
    per_product_models = {}

    for prod_name, group in df_full.groupby("product_name"):
        group = group.sort_values("date").reset_index(drop=True)
        if len(group) < 6:
            continue

        prophet_df = pd.DataFrame({
            "ds": pd.to_datetime(group["date"]),
            "y": group["qty"],
        })

        # Custom Sri Lankan seasonality
        train_df = prophet_df.iloc[:-test_months]
        test_df  = prophet_df.iloc[-test_months:]

        m = Prophet(
            yearly_seasonality=True,
            weekly_seasonality=False,
            daily_seasonality=False,
            seasonality_mode="multiplicative",
            changepoint_prior_scale=0.3,
            seasonality_prior_scale=5.0,
        )
        # Add Sinhala/Tamil New Year and Christmas as custom seasonalities
        m.add_seasonality(name="sinhala_new_year", period=365.25, fourier_order=3)
        m.fit(train_df)

        future = m.make_future_dataframe(periods=test_months, freq="MS")
        forecast = m.predict(future)
        preds = np.maximum(forecast["yhat"].values[-test_months:], 0)
        actuals = test_df["y"].values

        m_score = mape(actuals, preds)
        m_mae = mae(actuals, preds)
        all_mape.append(m_score)
        all_mae.append(m_mae)
        per_product_models[prod_name] = m

    avg_mape = float(np.mean(all_mape)) if all_mape else 999.0
    avg_mae  = float(np.mean(all_mae))  if all_mae  else 999.0
    return per_product_models, avg_mape, avg_mae


def _train_sarima(df_full: pd.DataFrame, test_months: int):
    """
    Train SARIMA(1,1,1)(1,0,1,12) per product.
    Returns dict of per-product fitted results + mean MAPE.
    """
    import warnings
    from statsmodels.tsa.statespace.sarimax import SARIMAX
    from statsmodels.tools.sm_exceptions import ConvergenceWarning

    all_mape, all_mae = [], []
    per_product_results = {}

    for prod_name, group in df_full.groupby("product_name"):
        group = group.sort_values("date").reset_index(drop=True)
        if len(group) < 14:  # need at least 2 seasonal cycles for s=12
            continue

        series = group["qty"].values
        train, test = series[:-test_months], series[-test_months:]

        try:
            model = SARIMAX(
                train,
                order=(1, 1, 1),
                seasonal_order=(1, 0, 1, 12),
                enforce_stationarity=False,
                enforce_invertibility=False,
            )
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", ConvergenceWarning)
                warnings.simplefilter("ignore", UserWarning)
                result = model.fit(disp=False)
            preds = np.maximum(result.forecast(steps=test_months), 0)

            m_score = mape(test, preds)
            m_mae   = mae(test, preds)
            all_mape.append(m_score)
            all_mae.append(m_mae)
            per_product_results[prod_name] = result
        except Exception as exc:
            logger.warning("SARIMA failed for %s: %s", prod_name, exc)

    avg_mape = float(np.mean(all_mape)) if all_mape else 999.0
    avg_mae  = float(np.mean(all_mae))  if all_mae  else 999.0
    return per_product_results, avg_mape, avg_mae


# ── Main pipeline ──────────────────────────────────────────────────────────────

class ModelTrainer:
    """
    Orchestrates training of all 6 models, compares MAPE,
    and saves the best model to ml_models/.
    """

    def __init__(self, n_months: int = 36, test_months: int = TEST_MONTHS):
        self.n_months = n_months
        self.test_months = test_months
        self.results: list[dict] = []

    def run(self) -> list[dict]:
        """
        Full training run. Returns list of result dicts sorted by MAPE.
        """
        from ml.data import load_monthly_sales, add_features, active_feature_cols

        print("Loading monthly sales data...")
        df_raw = load_monthly_sales(self.n_months)
        n_products = df_raw["product_name"].nunique()
        n_months_actual = df_raw["date"].nunique()
        total_records = len(df_raw)
        print(f"  {n_products} products x {n_months_actual} months = {total_records} data points")

        # Feature engineering
        df_feat, le = _encode_products(add_features(df_raw))

        # Use all available feature columns (base + any rich features present)
        feature_cols = active_feature_cols(df_feat)
        print(f"  Feature columns  : {len(feature_cols)}  ({', '.join(feature_cols)})\n")

        # Train/test split
        train_df, test_df = _split(df_feat, self.test_months)

        # Tabular X, y (requires complete feature rows)
        X_tr, y_tr, _ = _tabular_Xy(train_df, feature_cols)
        X_te, y_te, test_clean = _tabular_Xy(test_df, feature_cols)

        print(f"  Train rows: {len(X_tr)}  |  Test rows: {len(X_te)}")
        print()

        results = []

        # ── 1. Ridge Regression ────────────────────────────────────────
        print("Training Ridge Regression...")
        try:
            model, m, m_mae, _ = _train_ridge(X_tr, y_tr, X_te, y_te)
            results.append({"name": "Ridge Regression", "mape": m, "mae": m_mae,
                            "model": model, "type": "tabular", "le": le,
                            "feature_cols": feature_cols})
        except Exception as e:
            print(f"  FAILED: {e}")

        # ── 2. Random Forest ───────────────────────────────────────────
        print("Training Random Forest...")
        try:
            model, m, m_mae, _ = _train_random_forest(X_tr, y_tr, X_te, y_te)
            results.append({"name": "Random Forest", "mape": m, "mae": m_mae,
                            "model": model, "type": "tabular", "le": le,
                            "feature_cols": feature_cols})
        except Exception as e:
            print(f"  FAILED: {e}")

        # ── 3. XGBoost ─────────────────────────────────────────────────
        print("Training XGBoost...")
        try:
            model, m, m_mae, _ = _train_xgboost(X_tr, y_tr, X_te, y_te)
            results.append({"name": "XGBoost", "mape": m, "mae": m_mae,
                            "model": model, "type": "tabular", "le": le,
                            "feature_cols": feature_cols})
        except Exception as e:
            print(f"  FAILED: {e}")

        # ── 4. LightGBM ────────────────────────────────────────────────
        print("Training LightGBM...")
        try:
            model, m, m_mae, _ = _train_lightgbm(X_tr, y_tr, X_te, y_te)
            results.append({"name": "LightGBM", "mape": m, "mae": m_mae,
                            "model": model, "type": "tabular", "le": le,
                            "feature_cols": feature_cols})
        except Exception as e:
            print(f"  FAILED: {e}")

        # ── 5. Prophet ─────────────────────────────────────────────────
        print("Training Prophet (per-product)...")
        try:
            models_dict, m, m_mae = _train_prophet(df_raw, self.test_months)
            results.append({"name": "Prophet", "mape": m, "mae": m_mae,
                            "model": models_dict, "type": "prophet"})
        except Exception as e:
            print(f"  FAILED: {e}")

        # ── 6. SARIMA ──────────────────────────────────────────────────
        print("Training SARIMA (per-product)...")
        try:
            models_dict, m, m_mae = _train_sarima(df_raw, self.test_months)
            results.append({"name": "SARIMA", "mape": m, "mae": m_mae,
                            "model": models_dict, "type": "sarima"})
        except Exception as e:
            print(f"  FAILED: {e}")

        # Sort by MAPE
        results.sort(key=lambda r: r["mape"])
        self.results = results

        # Save best model
        if results:
            self._save_best(results[0], df_raw)

        return results

    def _save_best(self, best: dict, df_raw: pd.DataFrame):
        """Persist the best model and its metadata."""
        model_path = MODELS_DIR / "best_model.pkl"
        meta_path  = MODELS_DIR / "model_info.json"

        # Store product-level stats for inference
        product_stats = {}
        for name, grp in df_raw.groupby("product_name"):
            recent = grp.sort_values("date").tail(12)
            product_stats[name] = {
                "mean": float(grp["qty"].mean()),
                "std":  float(grp["qty"].std()),
                "last_12": recent["qty"].tolist(),
                "last_12_dates": [str(d) for d in recent["date"].tolist()],
            }

        payload = {
            "model": best["model"],
            "type":  best["type"],
            "le":    best.get("le"),
            "feature_cols": best.get("feature_cols", []),
            "product_stats": product_stats,
        }
        joblib.dump(payload, model_path, compress=3)

        meta = {
            "best_model":   best["name"],
            "mape":         round(best["mape"], 2),
            "mae":          round(best["mae"],  2),
            "model_type":   best["type"],
            "trained_on":   str(df_raw["date"].max()),
            "n_products":   int(df_raw["product_name"].nunique()),
            "n_months":     int(df_raw["date"].nunique()),
        }
        meta_path.write_text(json.dumps(meta, indent=2))

        print(f"\nBest model saved: {model_path}")
        print(f"Metadata:         {meta_path}")
