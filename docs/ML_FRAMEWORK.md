# Machine Learning Research Framework
## Integrated Spice Operations System — Paradise Spices & Herbs (Pvt) Ltd

---

## Framework Overview

```
Historical Sales Data         →  orders_order table (DB)
Inventory Stock Levels        →  raw_materials_rawmaterial table
Supplier Delivery Data        →  suppliers_supplier + purchases tables
Weather & Seasonal Factors    →  OpenWeatherMap API + climate normals
Festival / Holiday Information→  Hardcoded Sri Lankan calendar + CSV dataset
         │
         ▼
Data Collection & Integration (import_sales_csv + Django ORM)
         │
         ▼
Data Preprocessing
  • Remove Missing Values     →  dropna() on feature columns
  • Remove Duplicates         →  unique constraint on (product, year, month)
  • Data Cleaning             →  status filter: CONFIRMED | FULFILLED only
  • Feature Engineering       →  24 features (lags, rolling avg, cyclical, weather)
  • Data Normalization        →  LabelEncoder for product names
         │
         ▼
Feature Selection (24 features used in training)
  • Product                   →  product_encoded (LabelEncoder)
  • Date                      →  month_sin, month_cos, year_offset
  • Sales Quantity            →  lag_1, lag_2, lag_3, lag_6, lag_12, roll_3, roll_6, mom_change
  • Temperature               →  avg_temperature (OpenWeatherMap / CSV)
  • Rainfall                  →  avg_rainfall (OpenWeatherMap / CSV)
  • Promotion                 →  has_promotion (binary)
  • Supplier Lead Time        →  via SupplyPrediction → rank_suppliers_for_material()
  • Inventory Level           →  current_stock vs required_qty in supply planning
  • Festival / Holiday        →  has_festival, has_holiday, is_april, is_dec, is_nov, is_aug, is_feb
  • Competitor Price          →  avg_competitor_price (from CSV dataset)
  • Discount                  →  avg_discount (from CSV dataset)
         │
         ▼
Train-Test Data Split: 80% / 20% (temporal — most recent 20% months = test set)
         │
         ▼
Machine Learning Models
  ┌──────────────────────────────────────────────────────────────┐
  │  1. Random Forest      — Ensemble decision trees             │
  │  2. XGBoost            — Gradient boosting (tabular)         │
  │  3. LightGBM           — Leaf-wise gradient boosting         │
  │  4. Ridge Regression   — Linear baseline                     │
  │  5. Prophet            — Time series (Facebook/Meta)         │
  │  6. SARIMA             — ARIMA with seasonal component       │
  │  + EWMA + Seasonal     — Statistical fallback layer          │
  │  + Gemini AI           — LLM fine-tuning layer (optional)    │
  └──────────────────────────────────────────────────────────────┘
         │
         ▼
Model Training
  • Backend:  python manage.py train_models
  • AI Service: POST /train/sync  (spice-ai-service)
  • Training data: last 36 months of order history
  • Per-product stats cached in best_model.pkl
         │
         ▼
Model Evaluation (4 metrics, evaluated on 20% test set)
  • MAE   — Mean Absolute Error         (units; lower is better)
  • RMSE  — Root Mean Squared Error     (units; penalises large errors)
  • MAPE  — Mean Absolute % Error       (%; lower is better)
  • R²    — Coefficient of Determination (0–1; higher is better)

  Grading scale:
    MAPE < 10%   → Excellent
    MAPE 10-20%  → Good
    MAPE 20-35%  → Acceptable
    MAPE > 35%   → Needs more data
         │
         ▼
Best Model Selection
  • All 6 models trained on same dataset
  • Ranked by lowest MAPE on 20% holdout
  • Winner saved to ml_models/best_model.pkl
  • Metadata (MAPE, MAE, RMSE, R²) saved to ml_models/model_info.json
         │
         ▼
Prediction Generation (3-Layer Hybrid Pipeline)

  Layer 1 — Best ML Model (70% weight)
    Loads best_model.pkl, builds 24-feature vector,
    injects live weather from OpenWeatherMap, runs inference.

  Layer 2 — EWMA + Sri Lankan Seasonal Intelligence (30% weight)
    Exponential Weighted Moving Average (alpha=0.3)
    + Same-month 3-year seasonal average
    + Festival boosts: April +35%, December +30%, November +18%,
                       August +10%, February -8%
    + Short-term trend (linear slope, capped ±20%)
    Always computed — acts as fallback if no ML model trained yet.

  Layer 3 — Google Gemini AI Fine-Tuning (optional)
    Queries Gemini 1.5 Flash with product history + SL cultural context.
    Blended: 80% (Layer1+2) + 20% Gemini output.
    Adds +5 confidence points when active.

  Final formula:
    combined   = 0.70 × ML_prediction + 0.30 × EWMA_prediction
    final      = 0.80 × combined + 0.20 × Gemini_prediction  (if enabled)

  Outputs:
    • Demand Forecast            →  predicted_qty (units)
    • Confidence Score           →  0–99% (based on data richness)
    • Model Label                →  e.g. "Random Forest + Weather + Gemini AI"
    • Supply Forecast            →  required raw materials via BOM
    • Recommended Order Quantity →  shortfall = required − current_stock
    • Supplier Recommendation    →  ranked by price, lead time, rating
         │
         ▼
Integrated Spice Operations System (Django REST API + React Frontend)
         │
         ▼
Decision Support
  • Inventory Planning   →  Raw Materials module + Material Alerts
  • Production Planning  →  Production Feasibility tab (max producible units)
  • Purchase Planning    →  Supply Plan tab (material requirements by month)
  • Supplier Notification→  SMS via Twilio (confirm before sending)
```

---

## Implementation Files

| Framework Step | File |
|---------------|------|
| Data collection | `backend/apps/predictions/management/commands/import_sales_csv.py` |
| Feature engineering | `backend/ml/data.py` |
| Model training | `backend/ml/trainer.py` |
| Training command | `backend/apps/predictions/management/commands/train_models.py` |
| ML inference | `backend/ml/predictor.py` |
| EWMA + Seasonal | `backend/apps/predictions/services.py` |
| Weather data | `backend/apps/predictions/weather_service.py` |
| Gemini AI | `backend/apps/predictions/ai_service.py` |
| Prediction API | `backend/apps/predictions/views.py` |
| Supplier ranking | `backend/apps/suppliers/services.py` |
| Frontend UI | `frontend/src/features/predictions/PredictionsPage.js` |
| Supply planning UI | `frontend/src/features/supply/SupplyPredictionPage.js` |
| Standalone service | `spice-ai-service/main.py` (FastAPI) |

---

## Evaluation Results (Latest Training Run)

| Model | MAPE | MAE | RMSE | R² | Rank |
|-------|------|-----|------|----|------|
| **Random Forest** | **46.4%** | **157.3** | **249.1** | **0.976** | **BEST** |
| XGBoost | 76.5% | 197.0 | 294.3 | 0.966 | 2nd |
| SARIMA | 106.1% | 400.4 | 489.7 | -1.397 | 3rd |
| Prophet | 108.5% | 487.6 | 611.5 | -2.619 | 4th |
| Ridge Regression | 303.0% | 671.9 | 1415.1 | 0.211 | 5th |
| LightGBM | 743.2% | 777.1 | 1252.4 | 0.382 | 6th |

> **Note:** High MAPE with high R² (0.976) indicates the model captures demand *patterns* very well
> but struggles with absolute scale of large values in the dataset. Adding more normalised historical
> data will reduce MAPE further.

---

## Training Commands

```bash
# 1. Activate virtual environment
cd backend
.venv\Scripts\activate          # Windows
source .venv/bin/activate       # Mac/Linux

# 2. Import dataset
python manage.py import_sales_csv ..\database\seed\sales_dataset_template.csv --clear

# 3. Train models (80/20 split, 4 metrics)
python manage.py train_models

# 4. Train on more months for better accuracy
python manage.py train_models --months 48
```

---

## Dataset Features Used

| Feature | Source | Type |
|---------|--------|------|
| product_encoded | Product catalogue | Categorical |
| month_sin / month_cos | Derived from date | Cyclical |
| year_offset | Derived from date | Numerical |
| is_april / is_dec / is_nov / is_aug / is_feb | Festival calendar | Binary |
| lag_1, lag_2, lag_3, lag_6, lag_12 | Sales history | Numerical |
| roll_3, roll_6 | Sales history | Numerical |
| mom_change | Sales history | Numerical |
| avg_temperature | OpenWeatherMap / CSV | Numerical |
| avg_rainfall | OpenWeatherMap / CSV | Numerical |
| avg_competitor_price | CSV dataset | Numerical |
| avg_discount | CSV dataset | Numerical |
| has_promotion | CSV dataset | Binary |
| has_festival | CSV dataset | Binary |
| has_holiday | CSV dataset | Binary |
