"""
SMS sending via Dialog IdeaMart.
Falls back to console logging when IDEAMART_* env vars are not set.
"""
import os
import logging
import requests

logger = logging.getLogger(__name__)

COMPANY = "Paradise Spices & Herbs"
CONTACT = "+94112345678 | orders@paradisespices.lk"


def send_sms(to: str, body: str) -> bool:
    app_id = os.getenv("IDEAMART_APP_ID", "")
    password = os.getenv("IDEAMART_PASSWORD", "")
    server_url = os.getenv("IDEAMART_SERVER_URL", "https://api.ideamart.io/sms/send")

    if not all([app_id, password]):
        logger.info("[SMS-CONSOLE] To: %s | %s", to, body)
        print(f"\n[SMS SIMULATION]\nTo : {to}\nMsg: {body}\n")
        return True

    try:
        # IdeaMart usually expects tel: prefix
        if not to.startswith("tel:"):
            to = f"tel:{to}"

        payload = {
            "message": body,
            "destinationAddresses": [to],
            "password": password,
            "applicationId": app_id
        }

        response = requests.post(
            server_url,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=10
        )

        if response.status_code in [200, 201]:
            # Typical successful IdeaMart response has statusCode 'S1000'
            data = response.json()
            if data.get("statusCode") == "S1000":
                logger.info("SMS sent to %s via IdeaMart", to)
                return True
            else:
                logger.error("IdeaMart Error Response: %s", data)
                return False
        else:
            logger.error("IdeaMart HTTP Error %s: %s", response.status_code, response.text)
            return False
    except Exception as exc:
        logger.error("SMS failed to %s: %s", to, exc)
        return False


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


def build_delivery_reminder_sms(supplier_name: str, delivery_date: str, items: list[str] = None) -> str:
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
