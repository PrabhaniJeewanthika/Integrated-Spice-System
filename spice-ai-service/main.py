"""
Spice AI Service — FastAPI microservice for demand prediction.

Endpoints:
  GET  /health                  — service health check
  GET  /model-status            — active ML model info
  POST /predict                 — run 3-layer demand forecast
  POST /predict/batch           — predict multiple products at once
  POST /train                   — trigger model retraining
  GET  /products                — list all products in the database

Run:
  uvicorn main:app --host 0.0.0.0 --port 8001 --reload
"""

import logging
from typing import Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Spice AI Prediction Service",
    description="3-layer demand forecasting: ML Tournament + EWMA Seasonal + Gemini AI",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ────────────────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    product_name: str   = Field(..., example="Curry Powder")
    year:         int   = Field(..., ge=2020, le=2100, example=2026)
    month:        int   = Field(..., ge=1,    le=12,   example=7)


class PredictResponse(BaseModel):
    product_name:  str
    year:          int
    month:         int
    predicted_qty: float
    confidence:    int
    model_label:   str
    history:       list[float]


class TrainRequest(BaseModel):
    n_months: int = Field(36, ge=12, le=120, description="Months of history to train on")


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "spice-ai-service"}


@app.get("/model-status")
def model_status():
    from ml.predictor import model_info
    info = model_info()
    if not info:
        return {"trained": False, "message": "No model trained yet. POST /train to train."}
    return {"trained": True, **info}


@app.get("/products")
def list_products():
    from core.database import get_product_list
    return get_product_list()


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    from core.database import get_product_by_name
    from core.ewma import ewma_seasonal
    from ml.predictor import predict as ml_predict, model_info

    product = get_product_by_name(req.product_name)
    if not product:
        raise HTTPException(status_code=404, detail=f"Product '{req.product_name}' not found.")

    product_id   = product["id"]
    product_name = product["name"]

    # Layer 2: EWMA (always runs)
    ewma_qty, history = ewma_seasonal(product_id, req.year, req.month)
    non_zero = sum(1 for v in history if v > 0)

    if ewma_qty == 0 and non_zero == 0:
        raise HTTPException(status_code=422, detail="No historical data for this product.")

    final_qty   = ewma_qty
    confidence  = min(95, non_zero * 8)
    layers_used = []

    # Layer 1: ML model
    try:
        ml_qty = ml_predict(product_name, history, req.year, req.month)
        if ml_qty and ml_qty > 0:
            info = model_info() or {}
            final_qty  = 0.70 * ml_qty + 0.30 * ewma_qty
            confidence = min(97, confidence + 8)
            layers_used.append(info.get("best_model", "ML Model"))
    except Exception as exc:
        logger.warning("ML inference skipped: %s", exc)

    if not layers_used:
        layers_used.append("EWMA + Seasonal")

    # Layer 3: Gemini AI
    try:
        from core.ai_service import get_ai_prediction
        ai_qty = get_ai_prediction(product_name, history, req.year, req.month)
        if ai_qty and ai_qty > 0:
            final_qty  = 0.80 * final_qty + 0.20 * ai_qty
            confidence = min(99, confidence + 5)
            layers_used.append("Gemini AI")
    except Exception as exc:
        logger.warning("Gemini AI skipped: %s", exc)

    return PredictResponse(
        product_name  = product_name,
        year          = req.year,
        month         = req.month,
        predicted_qty = round(final_qty, 2),
        confidence    = confidence,
        model_label   = " + ".join(layers_used),
        history       = history,
    )


@app.post("/predict/batch")
def predict_batch(requests: list[PredictRequest]):
    results = []
    for req in requests:
        try:
            result = predict(req)
            results.append(result)
        except HTTPException as e:
            results.append({"product_name": req.product_name, "error": e.detail})
    return results


@app.post("/train")
def train_models(req: TrainRequest, background_tasks: BackgroundTasks):
    """
    Trigger ML model retraining in the background.
    Returns immediately — check /model-status for results.
    """
    def _run_training():
        from ml.trainer import train
        train(n_months=req.n_months)

    background_tasks.add_task(_run_training)
    return {
        "status":   "training_started",
        "n_months": req.n_months,
        "message":  "Training running in background. Check /model-status when done.",
    }


@app.post("/train/sync")
def train_models_sync(req: TrainRequest):
    """Trigger ML model retraining synchronously (blocks until done)."""
    from ml.trainer import train
    result = train(n_months=req.n_months)
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    return {"status": "trained", **result}
