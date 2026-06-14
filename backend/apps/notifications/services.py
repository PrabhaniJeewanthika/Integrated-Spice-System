import re

from django.db.models import F
from django.utils import timezone

from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import SupplierMaterialPrice
from .models import Notification
from .sms import send_sms, build_supply_sms


def _normalize_phone(phone: str) -> str:
    digits = re.sub(r"[^0-9]", "", phone)
    if phone.strip().startswith("+"):
        return "+" + digits
    if digits.startswith("94"):
        return "+" + digits
    if digits.startswith("0"):
        return "+94" + digits[1:]
    return "+" + digits


def scan_low_stock():
    today = timezone.now().date()
    low   = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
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
                category=Notification.Category.INTERNAL,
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


def send_supply_sms(material_id: int, required_qty: float, phone_override: str = None) -> dict:
    try:
        mat = RawMaterial.objects.get(pk=material_id)
    except RawMaterial.DoesNotExist:
        return {"ok": False, "error": "Material not found"}

    price_qs = (
        SupplierMaterialPrice.objects
        .filter(material=mat)
        .select_related("supplier")
        .order_by("availability", "unit_price")
    )
    if not price_qs.exists():
        return {"ok": False, "error": "No supplier found for this material"}

    best     = price_qs.first()
    supplier = best.supplier
    raw_phone = phone_override.strip() if phone_override else supplier.phone
    recipient = _normalize_phone(raw_phone)

    items = [{"material": mat.name, "qty": round(required_qty, 2), "unit": mat.unit}]
    body  = build_supply_sms(supplier.name, items)
    ok    = send_sms(recipient, body)

    sms_status = Notification.Status.SENT if ok else Notification.Status.FAILED
    notif = Notification.objects.create(
        type=Notification.Type.SUPPLY_ORDER,
        category=Notification.Category.SUPPLIER,
        status=sms_status,
        title=f"Supply SMS {'sent' if ok else 'failed'}: {mat.name}",
        message=body,
        material=mat,
        supplier=supplier,
        recipient_name=supplier.name,
        sms_to=recipient,
        sent_at=timezone.now() if ok else None,
    )
    return {
        "ok": ok,
        "supplier": supplier.name,
        "phone": recipient,
        "message": body,
        "notification_id": notif.id,
    }


def send_custom_sms(
    sms_type: str,
    category: str,
    phone: str,
    message: str,
    title: str,
    recipient_name: str = "",
    material=None,
    supplier=None,
) -> dict:
    """Generic SMS sender used by the new SMS module endpoints."""
    normalized = _normalize_phone(phone)
    ok         = send_sms(normalized, message)
    status_val = Notification.Status.SENT if ok else Notification.Status.FAILED

    notif = Notification.objects.create(
        type=sms_type,
        category=category,
        status=status_val,
        title=title,
        message=message,
        recipient_name=recipient_name,
        sms_to=normalized,
        material=material,
        supplier=supplier,
        sent_at=timezone.now() if ok else None,
    )
    return {
        "ok":              ok,
        "phone":           normalized,
        "notification_id": notif.id,
        "message":         message,
    }
