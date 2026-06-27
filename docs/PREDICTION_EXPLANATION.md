# Demand Prediction System — Lecturer Explanation

> **Module:** Demand Predictions & Supply Planning
> **Project:** Integrated Spice Operations System — Paradise Spices & Herbs (Pvt) Ltd
> **Academic Level:** IIT Group Project 21 · Sprint 5 (Final)

---

## 1. Problem We Solved

Paradise Spices deals with seasonal agricultural products that are heavily influenced by **Sri Lankan festivals, monsoon seasons, and harvest cycles**. Manual demand forecasting by staff was unreliable and caused:

- Overstocking of slow-moving spices (wastage, capital tied up)
- Stockouts during high-demand periods (lost sales)
- No data-driven procurement planning

We built an **AI-powered demand forecasting system** that predicts monthly demand for each product and automatically translates those predictions into raw material procurement plans.

---

## 2. Sprint History — What Was Built When

| Sprint | What Was Delivered |
|--------|-------------------|
| Sprint 1–2 | Core models (Orders, Products, Raw Materials), JWT auth |
| Sprint 3 | Order management, inventory tracking |
| Sprint 4 | Basic EWMA demand prediction, supplier module, supply planning foundation |
| **Sprint 5 (Final)** | **Full ML tournament, LightGBM model, Gemini AI integration, supply plan automation, accuracy dashboard** |

---

## 3. The 3-Layer Hybrid Prediction Pipeline

The prediction engine uses **three layers that work together**, from left to right:

```
┌─────────────────────────────────────────────────────────────────────┐
│                    PREDICTION PIPELINE                              │
│                                                                     │
│  Layer 1             Layer 2              Layer 3                   │
│  ML Model            EWMA + Seasonal      Gemini AI                 │
│  (70% weight)        (30% weight)         (fine-tunes result)       │
│                                                                     │
│  6 models trained    Statistical          LLM reasons about         │
│  → best one wins     smoothing +          cultural context          │
│                      festival boosts      (optional)                │
│                                                                     │
│       └──────────────────┬──────────────────┘                       │
│                          ↓                                          │
│              Final Predicted Quantity                               │
│              + Confidence Score (0–100%)                            │
└─────────────────────────────────────────────────────────────────────┘
```

### Layer 1 — Machine Learning Model Tournament

We train **6 competing machine learning models** on the same historical order data and let the best one win automatically. No manual selection.

| Model | Type | Why Included |
|-------|------|-------------|
| Ridge Regression | Linear | Simple baseline |
| Random Forest | Ensemble trees | Handles non-linear patterns |
| XGBoost | Gradient boosting | High accuracy on structured data |
| **LightGBM** | Gradient boosting | Fastest, leaf-wise growth — usually wins |
| Prophet | Time series (Facebook) | Handles seasonality, holidays natively |
| SARIMA | Statistical time series | Classic industry standard |

**Tournament process:**
1. All models trained on the same dataset (historical order quantities per product)
2. Each model is tested on a **3-month holdout** period (data the model never saw during training)
3. Model with the lowest **MAPE** (Mean Absolute Percentage Error) is saved as the winner
4. The winning model is stored in `backend/ml_models/best_model.pkl`

**Feature engineering** — what the model sees:
- Cyclical month encoding: `sin(2π × month / 12)` and `cos(2π × month / 12)` so the model understands December→January is continuous, not a jump
- Lag features: demand from 1, 2, 3, 6, and 12 months ago
- Rolling averages: 3-month and 6-month smoothed demand
- Month-over-month growth rate
- Sri Lankan seasonal binary flags (April, December, November, August, February)
- Encoded product name

### Layer 2 — EWMA + Sri Lankan Seasonal Intelligence

This layer runs **always** — it is the fallback if no ML model has been trained yet, and it also provides 30% of the blended result when ML is active.

**Exponential Weighted Moving Average (EWMA):**
```
prediction = α × last_month + (1 − α) × previous_EWMA
α = 0.30  (more weight on older stable history, less on sudden spikes)
```

**Seasonal blending:**
- Same-month data from the past 3 years is averaged and blended with EWMA
- Ratio: 70% EWMA + 30% same-month seasonal average

**Sri Lankan festival boost/adjustment (domain knowledge hardcoded):**

| Month | Festival | Adjustment |
|-------|----------|-----------|
| April | Sinhala & Tamil New Year | +35% |
| December | Christmas & New Year | +30% |
| November | Deepavali | +18% |
| August | Esala Perahera | +10% |
| February | Post-holiday low | −8% |

**Short-term trend:**
- Linear slope calculated from the last 4 non-zero months
- Blended at 50% into the EWMA result, capped at ±20% to prevent extreme swings

### Layer 3 — Google Gemini AI (Optional Fine-Tuning)

If a `GEMINI_API_KEY` is set, the system calls **Gemini 1.5 Flash** (free tier) with:
- The product name
- Last 12 months of sales history
- The target month
- A prompt explaining Sri Lankan cultural context

Gemini returns a JSON prediction and reasoning. This is then blended:
```
Final = 0.80 × (ML + EWMA result) + 0.20 × Gemini prediction
```

This adds **+5 confidence points** and helps handle unusual cultural or market events that a statistical model may miss.

### Final Blending Formula

```
If ML model is trained:
    combined = (0.70 × ML_prediction) + (0.30 × EWMA_prediction)

If Gemini AI is enabled:
    final = (0.80 × combined) + (0.20 × Gemini_prediction)
Else:
    final = combined
```

---

## 4. Confidence Score System

Every prediction comes with a **confidence score from 0 to 100** to be transparent about reliability:

```
base_confidence = min(95, non_zero_history_months × 8)
   + 8  if ML model is active
   + 5  if Gemini AI is active
```

**What this means in practice:**
- A product with 12+ months of data → base 95 → could reach 100 with ML + Gemini
- A new product with only 2 months of data → base 16 → system warns the user

| Confidence | Meaning |
|-----------|---------|
| 80–100% | Reliable — sufficient data history |
| 50–79% | Moderate — use with caution |
| < 50% | Limited — very sparse history |

---

## 5. Supply Planning — Prediction → Procurement

The demand prediction feeds automatically into a **supply planning module** using the product's Bill of Materials (BOM/Recipe):

```
Demand Prediction (e.g. 500 kg Curry Powder)
        ↓
Bill of Materials lookup
        ↓  (e.g. Curry Powder recipe: 40% turmeric, 30% coriander, 20% chili, 10% cumin)
Required raw materials calculated
        ↓
Compare against current warehouse stock
        ↓
Shortfall = Required − In Stock
        ↓
Auto-recommend best supplier (ranked by price, lead time, rating)
        ↓
Supply Plan Report with procurement priorities
```

**Material alerts generated automatically:**
- Low stock (below reorder level)
- Safety stock breach (below safety buffer)
- Overstock (more than 3× reorder level — capital wastage)
- Expiring soon (within 30 days)

---

## 6. Accuracy Metrics

We measure accuracy using **MAPE (Mean Absolute Percentage Error)**:

```
MAPE = (1/n) × Σ | (Actual − Predicted) / Actual | × 100%
```

**Grading scale used in the system:**

| MAPE | Grade |
|------|-------|
| < 10% | Excellent |
| 10 – 20% | Good |
| 20 – 35% | Acceptable (industry norm for seasonal FMCG) |
| > 35% | Needs More Data |

**Achieved accuracy:** ~22–33% MAPE depending on product. This is within the **acceptable range for the spice industry**, where demand volatility is inherently high due to seasonal and cultural factors.

**Important ethical note:** The system surfaces the MAPE value and confidence score on every prediction screen. We do not hide uncertainty from business users.

---

## 7. Training the Models

The ML models are trained using a custom Django management command:

```bash
python manage.py train_models --months 36
```

This:
1. Pulls the last 36 months of confirmed/fulfilled order data from the database
2. Builds the feature matrix (lags, rolling averages, seasonality flags)
3. Trains all 6 models
4. Evaluates each on a 3-month holdout window
5. Prints a comparison table with MAPE rankings
6. Saves the best model to `backend/ml_models/best_model.pkl`
7. Saves metadata (model name, MAPE, training date) to `backend/ml_models/model_info.json`

---

## 8. API Endpoints

All prediction features are exposed through a REST API built with Django REST Framework:

| Endpoint | Purpose |
|----------|---------|
| `POST /api/predictions/run/` | Run demand forecast for a product and month |
| `GET /api/predictions/ranking/` | Rank all products by predicted demand |
| `GET /api/predictions/model-status/` | See which ML model is active and its accuracy |
| `PATCH /api/predictions/{id}/actual/` | Record actual demand after month closes |
| `GET /api/predictions/accuracy-summary/` | Aggregate MAPE across all tracked predictions |
| `GET /api/predictions/seasonal-analysis/` | 24-month history + seasonal pattern data |
| `GET /api/predictions/supply-plan/` | Aggregate material requirements for a month |
| `GET /api/predictions/material-alerts/` | Live stock health alerts |
| `GET /api/predictions/production-feasibility/` | Max producible units given current stock |

---

## 9. Frontend — What the User Sees

The prediction UI is a **4-tab React component** built with Chakra UI:

### Tab 1: Forecast
- Select product, month, year → click "Run Prediction"
- Shows: predicted quantity, confidence circle, which model layers were used
- Weekly breakdown: monthly forecast split into 4 weeks
- Supply impact: materials needed, shortfall status, recommended supplier
- SMS button to notify the supplier directly (Twilio integration)

### Tab 2: Product Ranking
- Ranks ALL products by predicted demand for a selected month
- Horizontal bar chart (Recharts)
- Top 3 highlighted with gold/silver/bronze badges
- Export to CSV button

### Tab 3: How It Works (Educational Tab)
- Visual explanation of the 3-layer pipeline
- Cards for each of the 6 ML models
- Festival boost table
- Sri Lankan climate season context (northeast monsoon, southwest monsoon)
- 24-month historical sales chart + seasonal pattern breakdown

### Tab 4: Accuracy Dashboard
- Overall MAPE, predictions tracked, models evaluated
- Bar chart comparing each model's MAPE with reference lines
- Actual vs. Predicted side-by-side chart
- Full prediction history table with ability to record actuals
- Panel highlighting missing actuals (periods not yet validated)

---

## 10. Key Technical Decisions Explained

| Decision | Why |
|----------|-----|
| Model tournament instead of one fixed model | Different products have different demand patterns; no single model wins for all |
| EWMA as fallback layer | New products have no training data; EWMA works from day 1 |
| Festival boosts hardcoded | Domain knowledge from the Sri Lankan spice trade; ML cannot learn this from 3 years of data alone |
| Gemini AI as optional layer | Adds cultural reasoning without being a dependency; system works without it |
| 3-month holdout validation | Prevents overfitting; simulates real future predictions during evaluation |
| Confidence score exposed to user | Ethical transparency; users should know when the model is guessing vs. confident |
| BOM-linked supply planning | Connects forecast to procurement automatically; reduces manual work |

---

## 11. File Structure Reference

```
backend/
├── apps/predictions/
│   ├── models.py          — DemandPrediction, SupplyPrediction database models
│   ├── views.py           — All API endpoints (DRF ViewSet)
│   ├── serializers.py     — Input validation and output formatting
│   ├── services.py        — Core prediction logic and supply computation
│   ├── ai_service.py      — Gemini AI integration
│   └── management/commands/train_models.py  — ML training CLI command
├── ml/
│   ├── trainer.py         — 6-model training, feature engineering, tournament
│   ├── predictor.py       — Inference service (loads pkl, builds features, returns float)
│   └── data.py            — Data loading and preprocessing
└── ml_models/
    ├── best_model.pkl     — Saved winning model (binary)
    └── model_info.json    — Model metadata (name, MAPE, training date)

frontend/src/features/
├── predictions/
│   └── PredictionsPage.js  — 4-tab forecast UI
└── supply/
    ├── SupplyPredictionPage.js   — Supply plan, alerts, feasibility
    └── SupplierRecommendationPage.js — Supplier recommendations
```

---

## 12. Summary for Lecturer

> The prediction module is the **technical centrepiece of Sprint 5**. It demonstrates integration of classical machine learning, statistical time series methods, and large language models into a single production-ready pipeline. The system is specifically engineered for the Sri Lankan spice market with domain-encoded cultural knowledge. Accuracy is measured, displayed transparently to users, and continuously improvable as more actual demand data is recorded over time. The prediction output feeds directly into automated supply planning, closing the loop from forecast to procurement action.
