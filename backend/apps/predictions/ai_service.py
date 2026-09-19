"""
AI-enhanced demand forecasting — Google Gemini 1.5 Flash (free tier).

Free tier limits: 15 requests/min, 1 million tokens/day.
Get API key : https://aistudio.google.com  (no credit card needed)
Set in .env : GEMINI_API_KEY=your_key_here

Falls back to EWMA-only if the key is missing or the API call fails.
"""

import json
import logging
from django.conf import settings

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


def get_ai_prediction(product_name: str, history: list, year: int, month: int):
    """
    Query Gemini 1.5 Flash for a demand point forecast.

    Args:
        product_name: e.g. "Chilli Powder"
        history:      list of 12 monthly quantities (oldest → newest)
        year, month:  target period

    Returns:
        float — AI-predicted quantity, or None if unavailable.
    """
    api_key = getattr(settings, "GEMINI_API_KEY", None)
    if not api_key:
        return None

    try:
        import google.generativeai as genai  # type: ignore
    except ImportError:
        logger.warning("google-generativeai not installed. Run: pip install google-generativeai")
        return None

    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel(
            model_name="gemini-3.6-flash",
            generation_config={
                "temperature": 0.15,
                "top_p": 0.8,
                "max_output_tokens": 128,
            },
        )

        # Build labelled history
        lines = []
        for i, qty in enumerate(history):
            offset = len(history) - i
            hy, hm = _subtract_months(year, month, offset)
            lines.append(f"  {_MONTHS[hm - 1]} {hy}: {qty:.0f} units")
        history_block = "\n".join(lines)

        target_label = f"{_MONTHS[month - 1]} {year}"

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

        # Robustly extract the JSON object
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start >= 0 and end > start:
            data = json.loads(raw[start:end])
            qty = float(data.get("predicted_qty", 0))
            if qty > 0:
                logger.info(
                    "Gemini forecast for %s %s: %.0f units (%s)",
                    product_name, target_label, qty,
                    data.get("reasoning", ""),
                )
                return qty

    except Exception as exc:
        logger.warning("Gemini AI prediction failed for %s: %s", product_name, exc)

    return None


def get_ai_supply_insight(product_name: str, shortfall_items: list) -> str:
    """
    Ask Gemini for a brief procurement recommendation given supply shortfalls.

    Args:
        product_name:   finished product name
        shortfall_items: list of dicts with keys material, shortfall, top_supplier

    Returns:
        str — one-paragraph insight, or "" if API unavailable.
    """
    api_key = getattr(settings, "GEMINI_API_KEY", None)
    if not api_key:
        return ""

    try:
        import google.generativeai as genai  # type: ignore
    except ImportError:
        return ""

    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel(
            model_name="gemini-3.6-flash",
            generation_config={"temperature": 0.2, "max_output_tokens": 200},
        )

        lines = []
        for item in shortfall_items:
            supplier_info = (
                f"top supplier: {item['top_supplier']}" if item.get("top_supplier") else "no supplier ranked"
            )
            lines.append(
                f"  - {item['material']}: shortfall {item['shortfall']:.1f} kg, {supplier_info}"
            )
        shortfall_block = "\n".join(lines) if lines else "  No shortfalls."

        prompt = (
            f"You are a procurement advisor for a Sri Lankan spice manufacturer.\n"
            f"Product requiring procurement: {product_name}\n"
            f"Supply shortfalls:\n{shortfall_block}\n\n"
            f"Write ONE concise paragraph (max 60 words) with the most important "
            f"procurement action to take. Be specific and actionable."
        )

        response = model.generate_content(prompt)
        return response.text.strip()

    except Exception as exc:
        logger.warning("Gemini supply insight failed: %s", exc)
        return ""
