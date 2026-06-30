import re
import logging

from django.core.mail import send_mail
from django.conf import settings as django_settings
from django.db.models import F
from django.utils import timezone

from apps.raw_materials.models import RawMaterial
from apps.suppliers.models import SupplierMaterialPrice
from .models import Notification
from .sms import send_sms, build_supply_sms

logger = logging.getLogger(__name__)


def _normalize_phone(phone: str) -> str:
    digits = re.sub(r"[^0-9]", "", phone)
    if phone.strip().startswith("+"):
        return "+" + digits
    if digits.startswith("94"):
        return "+" + digits
    if digits.startswith("0"):
        return "+94" + digits[1:]
    return "+" + digits


# ── System Notification Scanners ──────────────────────────────────────────────

def scan_low_stock() -> int:
    today   = timezone.now().date()
    low     = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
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


def scan_production_alerts() -> int:
    """Alert on batches stalled >2 days in active stages and failed QC results."""
    from apps.production.models import ProductionBatch, QualityCheck

    today   = timezone.now()
    created = 0
    stale_threshold = today - timezone.timedelta(days=2)

    active_stages = [
        ProductionBatch.Stage.MIXING,
        ProductionBatch.Stage.PACKAGING,
        ProductionBatch.Stage.QUALITY_CHECK,
    ]
    stalled = ProductionBatch.objects.filter(
        stage__in=active_stages,
        started_at__lte=stale_threshold,
    ).select_related("product")

    for batch in stalled:
        already = Notification.objects.filter(
            type=Notification.Type.PRODUCTION_ALERT,
            title__icontains=f"Batch #{batch.pk}",
            created_at__date=today.date(),
        ).exists()
        if not already:
            days_stalled = (today - batch.started_at).days
            Notification.objects.create(
                type=Notification.Type.PRODUCTION_ALERT,
                category=Notification.Category.INTERNAL,
                title=f"Stalled Batch #{batch.pk}: {batch.product.name}",
                message=(
                    f"Production batch #{batch.pk} ({batch.product.name}) has been "
                    f"in the {batch.stage} stage for {days_stalled} day(s). "
                    f"Planned quantity: {batch.planned_qty}. Please review."
                ),
            )
            created += 1

    # Failed / Rejected QC results from today
    failed_qc = QualityCheck.objects.filter(
        result__in=[QualityCheck.Result.FAIL, QualityCheck.Result.REJECTED],
        checked_at__date=today.date(),
    ).select_related("batch__product")

    for qc in failed_qc:
        already = Notification.objects.filter(
            type=Notification.Type.PRODUCTION_ALERT,
            title__icontains=f"QC Batch #{qc.batch_id}",
            created_at__date=today.date(),
        ).exists()
        if not already:
            Notification.objects.create(
                type=Notification.Type.PRODUCTION_ALERT,
                category=Notification.Category.INTERNAL,
                title=f"QC {qc.result}: Batch #{qc.batch_id} — {qc.batch.product.name}",
                message=(
                    f"Quality check for batch #{qc.batch_id} ({qc.batch.product.name}) "
                    f"returned {qc.result}. "
                    f"Notes: {qc.notes or 'None'}. Immediate review required."
                ),
            )
            created += 1
    return created


def scan_supplier_alerts() -> int:
    """Alert on low-stock materials that lack a supplier or haven't been reordered."""
    today   = timezone.now().date()
    created = 0

    low = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
    for mat in low:
        supplier_prices = SupplierMaterialPrice.objects.filter(material=mat).select_related("supplier")
        if not supplier_prices.exists():
            already = Notification.objects.filter(
                type=Notification.Type.SYSTEM,
                category=Notification.Category.SUPPLIER,
                title__icontains=f"No supplier: {mat.name}",
                created_at__date=today,
            ).exists()
            if not already:
                Notification.objects.create(
                    type=Notification.Type.SYSTEM,
                    category=Notification.Category.SUPPLIER,
                    title=f"No supplier: {mat.name}",
                    message=(
                        f"{mat.name} is below reorder level ({mat.current_stock} {mat.unit}) "
                        f"but has no linked supplier. Please add a supplier immediately."
                    ),
                    material=mat,
                )
                created += 1
        else:
            best = supplier_prices.order_by("unit_price").first()
            already = Notification.objects.filter(
                type=Notification.Type.DELIVERY_REMINDER,
                category=Notification.Category.SUPPLIER,
                material=mat,
                created_at__date=today,
            ).exists()
            if not already:
                Notification.objects.create(
                    type=Notification.Type.DELIVERY_REMINDER,
                    category=Notification.Category.SUPPLIER,
                    title=f"Reorder needed: {mat.name}",
                    message=(
                        f"{mat.name} is at {mat.current_stock} {mat.unit} "
                        f"(reorder: {mat.reorder_level} {mat.unit}). "
                        f"Suggested supplier: {best.supplier.name}. "
                        f"Please raise a purchase request."
                    ),
                    material=mat,
                    supplier=best.supplier,
                )
                created += 1
    return created


def scan_prediction_alerts() -> int:
    """Alert on SupplyPrediction items with shortfall in upcoming months."""
    from apps.predictions.models import SupplyPrediction

    today   = timezone.now()
    created = 0

    upcoming = SupplyPrediction.objects.filter(
        shortfall__gt=0,
        demand_prediction__year__gte=today.year,
    ).select_related("material", "demand_prediction", "recommended_supplier")

    for sp in upcoming:
        pred = sp.demand_prediction
        label = f"{pred.year}/{pred.month:02d}"
        already = Notification.objects.filter(
            type=Notification.Type.PREDICTION_ALERT,
            material=sp.material,
            title__icontains=label,
            created_at__date=today.date(),
        ).exists()
        if not already:
            supplier_hint = (
                f"Recommended supplier: {sp.recommended_supplier.name}."
                if sp.recommended_supplier else "No supplier linked."
            )
            Notification.objects.create(
                type=Notification.Type.PREDICTION_ALERT,
                category=Notification.Category.INTERNAL,
                title=f"Supply shortfall {label}: {sp.material.name}",
                message=(
                    f"Demand prediction for {label} shows {sp.material.name} needs "
                    f"{sp.required_qty} {sp.material.unit} but only "
                    f"{sp.current_stock} {sp.material.unit} is available. "
                    f"Shortfall: {sp.shortfall} {sp.material.unit}. "
                    f"{supplier_hint}"
                ),
                material=sp.material,
                supplier=sp.recommended_supplier,
            )
            created += 1
    return created


# ── Email Sending ─────────────────────────────────────────────────────────────

def send_email_notification(
    recipient_email: str,
    subject: str,
    message: str,
    title: str = "",
    recipient_name: str = "",
) -> dict:
    """Send email and log a Notification record."""
    ok = False
    error = ""
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=django_settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        ok = True
        logger.info("Email sent to %s: %s", recipient_email, subject)
    except Exception as exc:
        error = str(exc)
        logger.error("Email failed to %s: %s", recipient_email, exc)

    notif = Notification.objects.create(
        type=Notification.Type.SYSTEM,
        category=Notification.Category.INTERNAL,
        status=Notification.Status.SENT if ok else Notification.Status.FAILED,
        title=title or subject,
        message=message,
        recipient_name=recipient_name,
        email_to=recipient_email,
        email_sent_at=timezone.now() if ok else None,
    )
    return {
        "ok":              ok,
        "email":           recipient_email,
        "notification_id": notif.id,
        **({"error": error} if not ok else {}),
    }


# ── SMS Sending (legacy supply) ───────────────────────────────────────────────

def send_supply_sms(material_id: int, required_qty: float, phone_override: str | None = None) -> dict:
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
    """Generic SMS sender used by the SMS module endpoints."""
    normalized = _normalize_phone(phone)
    ok, err    = send_sms(normalized, message)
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
        "error":           err,
    }
