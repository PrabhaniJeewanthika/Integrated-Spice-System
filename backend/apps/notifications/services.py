"""
Notification business logic:
  - scan_low_stock()   → create LOW_STOCK notifications for under-threshold materials
  - send_supply_sms()  → send SMS to best supplier for a material shortfall
"""
from django.db.models import F
from django.utils import timezone

from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import SupplierMaterialPrice
from .models import Notification
from .sms import send_sms, build_supply_sms


def scan_low_stock():
    """
    Check all raw materials. Create a LOW_STOCK Notification for each
    that is at or below its reorder level and doesn't already have an
    unread alert today.
    """
    today = timezone.now().date()
    low = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
    created = 0
    for mat in low:
        already = Notification.objects.filter(
            type=Notification.Type.LOW_STOCK,
            material=mat,
            status=Notification.Status.UNREAD,
            created_at__date=today,
        ).exists()
        if not already:
            Notification.objects.create(
                type=Notification.Type.LOW_STOCK,
                title=f"Low stock: {mat.name}",
                message=(
                    f"{mat.name} is at {mat.current_stock} {mat.unit} "
                    f"(reorder level: {mat.reorder_level} {mat.unit}). "
                    "Please arrange a purchase order."
                ),
                material=mat,
            )
            created += 1
    return created


import re


def _normalize_phone(phone: str) -> str:
    """
    Normalize a phone number to E.164 (+94XXXXXXXXX for Sri Lanka).
    Handles: 07X..., 94X..., +94X...
    """
    digits = re.sub(r"[^0-9]", "", phone)
    if phone.strip().startswith("+"):
        return "+" + digits
    if digits.startswith("94"):
        return "+" + digits
    if digits.startswith("0"):
        return "+94" + digits[1:]
    return "+" + digits


def send_supply_sms(material_id: int, required_qty: float, phone_override: str = None) -> dict:
    """
    Find best supplier for material_id (lowest price + IN_STOCK) and send
    an SMS supply request.  If phone_override is provided, the SMS goes to
    that number instead of the supplier's stored phone.  Returns result dict.
    """
    try:
        mat = RawMaterial.objects.get(pk=material_id)
    except RawMaterial.DoesNotExist:
        return {"ok": False, "error": "Material not found"}

    # Best supplier: IN_STOCK first, then lowest price
    price_qs = (
        SupplierMaterialPrice.objects
        .filter(material=mat)
        .select_related("supplier")
        .order_by("availability", "unit_price")
    )
    if not price_qs.exists():
        return {"ok": False, "error": "No supplier found for this material"}

    best = price_qs.first()
    supplier = best.supplier

    # Determine recipient phone
    raw_phone = phone_override.strip() if phone_override else supplier.phone
    recipient = _normalize_phone(raw_phone)

    items = [{"material": mat.name, "qty": round(required_qty, 2), "unit": mat.unit}]
    body = build_supply_sms(supplier.name, items)

    ok = send_sms(recipient, body)
    sms_status = Notification.Status.SENT if ok else Notification.Status.FAILED

    notif = Notification.objects.create(
        type=Notification.Type.SUPPLY_ORDER,
        status=sms_status,
        title=f"Supply SMS {'sent' if ok else 'failed'}: {mat.name}",
        message=body,
        material=mat,
        supplier=supplier,
        sms_to=recipient,
    )
    return {
        "ok": ok,
        "supplier": supplier.name,
        "phone": recipient,
        "message": body,
        "notification_id": notif.id,
    }
