"""
Supplier ranking service.

Ranks suppliers for a given raw material using a weighted score:

  score = w_price       × (1 − normalised_price)     # lower price → higher score
        + w_availability × availability_score          # IN_STOCK=1, LIMITED=0.5, OUT=0
        + w_reliability  × (reliability / 10)          # 0–10 → 0–1
        + w_lead_time    × (1 − normalised_lead_time)  # shorter lead → higher score

All factors are normalised so the final score is 0–100.
"""

from .models import SupplierMaterialPrice, Availability

AVAILABILITY_SCORES = {
    Availability.IN_STOCK: 1.0,
    Availability.LIMITED: 0.5,
    Availability.OUT_OF_STOCK: 0.0,
}

DEFAULT_WEIGHTS = {
    "price": 0.35,
    "availability": 0.25,
    "reliability": 0.25,
    "lead_time": 0.15,
}


def rank_suppliers_for_material(material, weights=None):
    """
    Return a ranked list of dicts, best supplier first.
    Each dict contains supplier info, raw factors, and the composite score.
    """
    w = {**DEFAULT_WEIGHTS, **(weights or {})}

    prices = list(
        SupplierMaterialPrice.objects.filter(
            material=material,
            supplier__is_active=True,
        ).select_related("supplier")
    )

    if not prices:
        return []

    unit_prices = [float(p.unit_price) for p in prices]
    lead_times = [p.lead_time_days for p in prices]

    min_p, max_p = min(unit_prices), max(unit_prices)
    min_l, max_l = min(lead_times), max(lead_times)
    price_range = max_p - min_p or 1
    lead_range = max_l - min_l or 1

    ranked = []
    for p in prices:
        norm_price = 1.0 - (float(p.unit_price) - min_p) / price_range
        norm_lead = 1.0 - (p.lead_time_days - min_l) / lead_range
        avail = AVAILABILITY_SCORES.get(p.availability, 0.0)
        reliability = float(p.supplier.reliability_score) / 10.0

        score = (
            w["price"] * norm_price
            + w["availability"] * avail
            + w["reliability"] * reliability
            + w["lead_time"] * norm_lead
        ) * 100

        ranked.append(
            {
                "supplier_id": p.supplier.id,
                "supplier_name": p.supplier.name,
                "supplier_phone": p.supplier.phone,
                "supplier_email": p.supplier.email,
                "unit_price": float(p.unit_price),
                "availability": p.availability,
                "lead_time_days": p.lead_time_days,
                "reliability_score": float(p.supplier.reliability_score),
                "score": round(score, 1),
                "breakdown": {
                    "price": round(w["price"] * norm_price * 100, 1),
                    "availability": round(w["availability"] * avail * 100, 1),
                    "reliability": round(w["reliability"] * reliability * 100, 1),
                    "lead_time": round(w["lead_time"] * norm_lead * 100, 1),
                },
            }
        )

    return sorted(ranked, key=lambda x: x["score"], reverse=True)


def build_sms_message(supplier, material, required_qty):
    return (
        f"Dear {supplier.name},\n\n"
        f"Spice Paradise requires {required_qty} {material.unit} of "
        f"{material.name} for upcoming production.\n\n"
        f"Please confirm availability and earliest delivery date.\n"
        f"Contact: orders@spiceparadise.lk | +94 11 234 5678\n\n"
        f"Thank you."
    )


def _normalize_phone(phone: str) -> str:
    import re
    digits = re.sub(r"[^0-9]", "", phone)
    if phone.strip().startswith("+"):
        return "+" + digits
    if digits.startswith("94"):
        return "+" + digits
    if digits.startswith("0"):
        return "+94" + digits[1:]
    return "+" + digits


def send_sms(supplier, material, required_qty, phone_override=None):
    """Send an SMS via Twilio (or console fallback) and persist the log."""
    from .models import SMSLog
    from apps.notifications.sms import send_sms as _twilio_send

    message = build_sms_message(supplier, material, required_qty)
    raw_phone = phone_override.strip() if phone_override else supplier.phone
    recipient = _normalize_phone(raw_phone)

    log = SMSLog(
        supplier=supplier,
        material=material,
        phone=recipient,
        message=message,
    )
    ok, err = _twilio_send(recipient, message)
    log.status = SMSLog.Status.SENT if ok else SMSLog.Status.FAILED
    log.save()
    return log
