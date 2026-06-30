"""
SMS sending via Notify.lk.
Falls back to console logging when NOTIFY_API_KEY is not set.
"""
import os
import logging
import requests

logger = logging.getLogger(__name__)

COMPANY = "Paradise Spices & Herbs"
CONTACT = "+94112345678 | orders@paradisespices.lk"


def send_sms(to: str, body: str) -> tuple[bool, str]:
    user_id = os.getenv("NOTIFY_USER_ID", "")
    api_key = os.getenv("NOTIFY_API_KEY", "")
    sender_id = os.getenv("NOTIFY_SENDER_ID", "NotifyDEMO")
    server_url = os.getenv("NOTIFY_SERVER_URL", "https://app.notify.lk/api/v1/send")

    if not all([user_id, api_key]):
        logger.info("[SMS-CONSOLE] To: %s | %s", to, body)
        print(f"\n[SMS SIMULATION]\nTo : {to}\nMsg: {body}\n")
        return True, ""

    try:
        # Notify.lk expects the number to start with country code (e.g., 94) and no '+'
        to = to.replace("tel:", "").replace("+", "")
        if to.startswith("07"):
            to = "94" + to[1:]

        payload = {
            "user_id": user_id,
            "api_key": api_key,
            "sender_id": sender_id,
            "to": to,
            "message": body
        }

        # Notify.lk API uses form data (data=payload)
        response = requests.post(server_url, data=payload, timeout=10)

        if response.status_code == 200:
            data = response.json()
            if data.get("status") == "success":
                logger.info("SMS sent to %s via Notify.lk", to)
                return True, ""
            else:
                err = data.get("errors", "Unknown API error")
                if isinstance(err, list):
                    err = ", ".join(err)
                logger.error("Notify.lk Error Response: %s", data)
                return False, str(err)
        else:
            try:
                data = response.json()
                err = data.get("errors", response.text)
                if isinstance(err, list):
                    err = ", ".join(err)
            except:
                err = response.text
            logger.error("Notify.lk HTTP Error %s: %s", response.status_code, response.text)
            return False, str(err)
    except Exception as exc:
        logger.error("SMS failed to %s: %s", to, exc)
        return False, str(exc)


# ── SMS Template Builders ──────────────────────────────────────────────────────

def build_purchase_request_sms(supplier_name: str, items: list[dict]) -> str:
    lines = "\n".join(f"  - {i['material']}: {i['qty']} {i['unit']}" for i in items)
    return (
        f"{COMPANY} - Purchase Request\n"
        f"Dear {supplier_name},\n\n"
        f"We require the following materials urgently:\n"
        f"{lines}\n\n"
        f"Please confirm availability and estimated delivery date.\n"
        f"Contact: {CONTACT}"
    )


def build_material_requirement_sms(supplier_name: str, items: list[dict]) -> str:
    lines = "\n".join(f"  - {i['material']}: {i['qty']} {i['unit']}" for i in items)
    return (
        f"{COMPANY} - Material Requirement\n"
        f"Dear {supplier_name},\n\n"
        f"Please provide a quote for the following materials:\n"
        f"{lines}\n\n"
        f"Kindly respond with pricing and availability within 24 hours.\n"
        f"Contact: {CONTACT}"
    )


def build_delivery_reminder_sms(supplier_name: str, delivery_date: str, items: list[str] | None = None) -> str:
    item_block = ""
    if items:
        item_block = "Items expected:\n" + "\n".join(f"  - {i}" for i in items) + "\n\n"
    return (
        f"{COMPANY} - Delivery Reminder\n"
        f"Dear {supplier_name},\n\n"
        f"This is a reminder for your scheduled delivery on {delivery_date}.\n"
        f"{item_block}"
        f"Please confirm or contact us if there are any changes.\n"
        f"Contact: {CONTACT}"
    )


def build_low_stock_sms(items: list[dict]) -> str:
    lines = "\n".join(
        f"  - {i['material']}: {i['current']} {i['unit']} (min: {i['reorder']} {i['unit']})"
        for i in items
    )
    return (
        f"{COMPANY} - Low Stock Alert\n\n"
        f"The following materials are below reorder level:\n"
        f"{lines}\n\n"
        f"Please arrange purchase orders immediately.\n"
        f"- Operations Team"
    )


def build_production_alert_sms(alert_type: str, details: str) -> str:
    return (
        f"{COMPANY} - Production Alert\n"
        f"Alert: {alert_type}\n\n"
        f"{details}\n\n"
        f"- Production Manager\nContact: {CONTACT}"
    )


def build_order_alert_sms(customer_name: str, order_id: int, alert_type: str, details: str = "") -> str:
    return (
        f"{COMPANY} - Order Update\n"
        f"Dear {customer_name},\n\n"
        f"Your order #{order_id} has been {alert_type.lower()}.\n"
        f"{details}\n\n"
        f"For queries contact: {CONTACT}"
    )


def build_supply_sms(supplier_name: str, items: list[dict]) -> str:
    """Legacy — kept for backward compat."""
    return build_purchase_request_sms(supplier_name, items)
