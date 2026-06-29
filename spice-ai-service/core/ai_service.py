"""
Layer 3 — Google Gemini AI fine-tuning.
Standalone version of backend/apps/predictions/ai_service.py.
"""

import json
import logging
from core.config import GEMINI_API_KEY

logger = logging.getLogger(__name__)

_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
           "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

_SL_CONTEXT = (
    "Sri Lankan spice market seasonal context:\n"
    "- April (Sinhala/Tamil New Year): demand spikes 40-45%\n"
    "- December (Christmas/New Year):  demand spikes 35-40%\n"
    "- November (Deepavali):           demand spikes 20-25%\n"
    "- August (Esala Perahera):        demand increases 10-15%\n"
    "- February: typically the lowest demand month\n"
    "- Post-harvest Jan-Mar: stable demand, good supply availability"
)


def _subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


def get_ai_prediction(product_name: str, history: list, year: int, month: int) -> float | None:
    """
    Query Gemini 1.5 Flash for a demand point forecast.
    Returns float or None if API unavailable / key not set.
    """
    if not GEMINI_API_KEY:
        return None

    try:
        import google.generativeai as genai
    except ImportError:
        logger.warning("google-generativeai not installed.")
        return None

    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            generation_config={
                "temperature": 0.15,
                "top_p": 0.8,
                "max_output_tokens": 128,
            },
        )

        lines = []
        for i, qty in enumerate(history):
            offset = len(history) - i
            hy, hm = _subtract_months(year, month, offset)
            lines.append(f"  {_MONTHS[hm - 1]} {hy}: {qty:.0f} units")
        history_block = "\n".join(lines)
        target_label  = f"{_MONTHS[month - 1]} {year}"

        prompt = (
            f"You are a demand forecasting AI for Paradise Spices & Herbs, "
            f"a Sri Lankan spice manufacturer.\n\n"
            f"Product: {product_name}\n"
            f"Forecast target: {target_label}\n\n"
            f"Historical monthly sales (oldest → newest):\n"
            f"{history_block}\n\n"
            f"{_SL_CONTEXT}\n\n"
            f"Analyze trend and seasonal patterns. "
            f"Respond ONLY with valid JSON — no markdown, no explanation:\n"
            f'{{ "predicted_qty": <integer>, "reasoning": "<10 words max>" }}'
        )

        response = model.generate_content(prompt)
        raw = response.text.strip()
        start = raw.find("{")
        end   = raw.rfind("}") + 1
        if start >= 0 and end > start:
            data = json.loads(raw[start:end])
            qty  = float(data.get("predicted_qty", 0))
            if qty > 0:
                logger.info("Gemini → %s %s: %.0f units (%s)",
                            product_name, target_label, qty,
                            data.get("reasoning", ""))
                return qty

    except Exception as exc:
        logger.warning("Gemini prediction failed for %s: %s", product_name, exc)

    return None


def get_ai_supply_insight(product_name: str, shortfall_items: list) -> str:
    """Ask Gemini for a brief procurement recommendation given supply shortfalls."""
    if not GEMINI_API_KEY:
        return ""

    try:
        import google.generativeai as genai
    except ImportError:
        return ""

    try:
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            generation_config={"temperature": 0.2, "max_output_tokens": 200},
        )

        lines = []
        for item in shortfall_items:
            supplier = item.get("top_supplier", "no supplier ranked")
            lines.append(
                f"  - {item['material']}: shortfall {item['shortfall']:.1f} kg, "
                f"top supplier: {supplier}"
            )

        prompt = (
            f"You are a procurement advisor for a Sri Lankan spice manufacturer.\n"
            f"Product: {product_name}\n"
            f"Supply shortfalls:\n" + "\n".join(lines) + "\n\n"
            f"Write ONE concise paragraph (max 60 words) with the most important "
            f"procurement action. Be specific and actionable."
        )

        response = model.generate_content(prompt)
        return response.text.strip()

    except Exception as exc:
        logger.warning("Gemini supply insight failed: %s", exc)
        return ""
