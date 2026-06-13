"""
SMS sending via Twilio.
Falls back to console logging when TWILIO_* env vars are not set,
so the full flow works in development without spending credits.
"""
import os
import logging

logger = logging.getLogger(__name__)


def send_sms(to: str, body: str) -> bool:
    """
    Send an SMS to `to` (E.164 format, e.g. +94711234567).
    Returns True on success, False on failure.
    """
    account_sid = os.getenv("TWILIO_ACCOUNT_SID", "")
    auth_token  = os.getenv("TWILIO_AUTH_TOKEN", "")
    from_number = os.getenv("TWILIO_FROM_NUMBER", "")

    if not all([account_sid, auth_token, from_number]):
        # Dev mode — print to console
        logger.info("[SMS-CONSOLE] To: %s | %s", to, body)
        print(f"\n[SMS SIMULATION]\nTo : {to}\nMsg: {body}\n")
        return True

    try:
        from twilio.rest import Client
        client = Client(account_sid, auth_token)
        client.messages.create(body=body, from_=from_number, to=to)
        logger.info("SMS sent to %s", to)
        return True
    except Exception as exc:
        logger.error("SMS failed to %s: %s", to, exc)
        return False


def build_supply_sms(supplier_name: str, items: list[dict]) -> str:
    """
    Build a standard supply-order SMS body.
    items = [{"material": str, "qty": float, "unit": str}, ...]
    """
    lines = "\n".join(
        f"  - {i['material']}: {i['qty']} {i['unit']}"
        for i in items
    )
    return (
        f"Paradise Spices & Herbs - Supply Request\n"
        f"Dear {supplier_name},\n"
        f"Please supply the following materials:\n"
        f"{lines}\n"
        f"Contact: +94112345678 | orders@paradisespices.lk"
    )
