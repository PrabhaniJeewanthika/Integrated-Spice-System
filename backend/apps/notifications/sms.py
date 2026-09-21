"""
SMS sending via SLTMobitel mSMS Premier REST API.
Falls back to console logging when Mobitel credentials are not set.
"""
import os
import re
import logging
from datetime import datetime, timedelta

import requests

logger = logging.getLogger(__name__)

COMPANY = "Paradise Spices & Herbs"
CONTACT = "+94112345678 | orders@paradisespices.lk"

DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

ERROR_CODES = {
    "201": "Exception inside the web method",
    "208": "Invalid SMS content",
    "209": "Invalid sender ID",
    "210": "Invalid username or password",
    "214": "Text file generation error",
    "215": "Number list error",
    "218": "Invalid account number",
    "220": "SMS is empty",
    "221": "Invalid SMS content",
    "222": "Invalid language",
    "223": "SMS contains a null value",
    "224": "Bulk start time has passed",
    "225": "Invalid bulk start date",
    "226": "Invalid bulk end date",
    "227": "Bulk end date is outside the allowed window",
    "228": "Bulk end date must be after the start date",
    "229": "Invalid tax setting",
}


def _normalize_recipients(recipients) -> list[str]:
    if isinstance(recipients, str):
        recipients = recipients.split(",")

    number_list = []
    for recipient in recipients:
        number = re.sub(r"\D", "", str(recipient))
        if number.startswith("0") and len(number) == 10:
            number = f"94{number[1:]}"
        elif number.startswith("7") and len(number) == 9:
            number = f"94{number}"
        if number:
            number_list.append(number)

    return number_list


def _build_payload(number_list: list[str], message: str, config: dict) -> dict:
    now = datetime.now()
    start_offset = int(config.get("start_offset_seconds", 120))
    validity_hours = float(config.get("validity_hours", 3))
    start = now + timedelta(seconds=start_offset)
    end = now + timedelta(hours=validity_hours)

    return {
        "account_no": config["account_no"],
        "username": config["username"],
        "password": config["password"],
        "send_id": config["send_id"],
        "language": str(config.get("language", "1")),
        "sms_content": message,
        "bulk_start_date": start.strftime(DATE_FORMAT),
        "bulk_end_date": end.strftime(DATE_FORMAT),
        "campaign_name": config.get("campaign_name", "API Test"),
        "number_list": number_list,
        "add_block_notification": "",
        "taxEnable": str(config.get("tax_enable", "1")),
        "callBackUrl": "",
    }


def send_sms(to: str, body: str) -> tuple[bool, str]:
    config = {
        "url": os.getenv("MOBITEL_URL", "https://msmsent.mobitel.lk/mSMSRest-1.0/api/SendInstantSMS"),
        "username": os.getenv("MOBITEL_USERNAME", ""),
        "password": os.getenv("MOBITEL_PASSWORD", ""),
        "account_no": os.getenv("MOBITEL_ACCOUNT_NO", ""),
        "send_id": os.getenv("MOBITEL_SEND_ID", ""),
        "language": os.getenv("MOBITEL_LANGUAGE", "1"),
        "campaign_name": os.getenv("MOBITEL_CAMPAIGN_NAME", "API Test"),
        "tax_enable": os.getenv("MOBITEL_TAX_ENABLE", "1"),
        "start_offset_seconds": os.getenv("MOBITEL_START_OFFSET_SECONDS", "120"),
        "validity_hours": os.getenv("MOBITEL_VALIDITY_HOURS", "3"),
        "timeout": os.getenv("MOBITEL_TIMEOUT", "30"),
        "verify_tls": os.getenv("MOBITEL_VERIFY_TLS", "1"),
    }

    required = ["username", "password", "account_no", "send_id"]
    if not all(config[key] for key in required):
        logger.info("[SMS-CONSOLE] To: %s | %s", to, body)
        print(f"\n[SMS SIMULATION]\nTo : {to}\nMsg: {body}\n")
        return True, ""

    number_list = _normalize_recipients(to)
    if not number_list:
        return False, "No valid recipient number provided"

    try:
        response = requests.post(
            config["url"],
            json=_build_payload(number_list, body, config),
            timeout=int(config["timeout"]),
            verify=config["verify_tls"] not in ("0", "false", "False"),
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        logger.error("SMS failed to %s: %s", to, exc)
        return False, str(exc)

    result = response.text.strip()

    if result in ERROR_CODES:
        err = ERROR_CODES[result]
        logger.error("Mobitel SMS failed (%s): %s", result, err)
        return False, f"{result}: {err}"

    if not result or re.fullmatch(r"\d{3}", result):
        err = result or "(empty)"
        logger.error("Mobitel returned an unrecognized response: %s", err)
        return False, f"Unrecognized response: {err}"

    logger.info("SMS sent to %s via Mobitel", number_list)
    return True, ""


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
