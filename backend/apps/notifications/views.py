from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Notification
from .serializers import NotificationSerializer
from .services import (
    scan_low_stock, send_supply_sms, send_custom_sms,
    scan_production_alerts, scan_supplier_alerts, scan_prediction_alerts,
    send_email_notification,
)
from .sms import (
    build_purchase_request_sms,
    build_material_requirement_sms,
    build_delivery_reminder_sms,
    build_low_stock_sms,
    build_production_alert_sms,
    build_order_alert_sms,
)


class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        p  = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("category"):
            qs = qs.filter(category=p["category"])
        if p.get("type"):
            qs = qs.filter(type=p["type"])
        if p.get("sms_only") == "true":
            qs = qs.exclude(sms_to="")
        if p.get("email_only") == "true":
            qs = qs.exclude(email_to="")
        if p.get("in_app") == "true":
            qs = qs.filter(sms_to="", email_to="")
        return qs

    # ── In-app notification helpers ───────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="scan-low-stock")
    def scan_low_stock_view(self, request):
        count = scan_low_stock()
        return Response({"created": count, "message": f"{count} new low-stock alert(s) generated."})

    @action(detail=True, methods=["post"], url_path="mark-read")
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.status = Notification.Status.READ
        notif.read_at = timezone.now()
        notif.save()
        return Response(self.get_serializer(notif).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        Notification.objects.filter(status=Notification.Status.UNREAD).update(
            status=Notification.Status.READ,
            read_at=timezone.now(),
        )
        return Response({"ok": True})

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        count = Notification.objects.filter(status=Notification.Status.UNREAD).count()
        return Response({"count": count})

    # ── System notification scanners ──────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="scan-production")
    def scan_production(self, request):
        count = scan_production_alerts()
        return Response({"created": count, "message": f"{count} production alert(s) generated."})

    @action(detail=False, methods=["post"], url_path="scan-supplier")
    def scan_supplier(self, request):
        count = scan_supplier_alerts()
        return Response({"created": count, "message": f"{count} supplier alert(s) generated."})

    @action(detail=False, methods=["post"], url_path="scan-predictions")
    def scan_predictions(self, request):
        count = scan_prediction_alerts()
        return Response({"created": count, "message": f"{count} prediction alert(s) generated."})

    # ── Notification Center stats ─────────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="center-stats")
    def center_stats(self, request):
        today = timezone.now().date()

        def _type_stats(type_val):
            qs = Notification.objects.filter(type=type_val)
            return {
                "total":   qs.count(),
                "unread":  qs.filter(status=Notification.Status.UNREAD).count(),
                "today":   qs.filter(created_at__date=today).count(),
            }

        def _cat_stats(cat_val):
            qs = Notification.objects.filter(category=cat_val)
            return {
                "total":   qs.count(),
                "unread":  qs.filter(status=Notification.Status.UNREAD).count(),
                "today":   qs.filter(created_at__date=today).count(),
            }

        sms_qs   = Notification.objects.exclude(sms_to="")
        email_qs = Notification.objects.exclude(email_to="")
        app_qs   = Notification.objects.filter(sms_to="", email_to="")

        return Response({
            "system": {
                "low_stock":   _type_stats(Notification.Type.LOW_STOCK),
                "production":  _type_stats(Notification.Type.PRODUCTION_ALERT),
                "supplier":    _cat_stats(Notification.Category.SUPPLIER),
                "prediction":  _type_stats(Notification.Type.PREDICTION_ALERT),
            },
            "user": {
                "dashboard": {
                    "total":  app_qs.count(),
                    "unread": app_qs.filter(status=Notification.Status.UNREAD).count(),
                    "today":  app_qs.filter(created_at__date=today).count(),
                },
                "email": {
                    "total":  email_qs.count(),
                    "sent":   email_qs.filter(status=Notification.Status.SENT).count(),
                    "failed": email_qs.filter(status=Notification.Status.FAILED).count(),
                    "today":  email_qs.filter(created_at__date=today).count(),
                },
                "sms": {
                    "total":  sms_qs.count(),
                    "sent":   sms_qs.filter(status=Notification.Status.SENT).count(),
                    "failed": sms_qs.filter(status=Notification.Status.FAILED).count(),
                    "today":  sms_qs.filter(created_at__date=today).count(),
                },
            },
        })

    # ── Send Email ────────────────────────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="send-email")
    def send_email(self, request):
        email          = request.data.get("email", "").strip()
        subject        = request.data.get("subject", "").strip()
        message        = request.data.get("message", "").strip()
        recipient_name = request.data.get("recipient_name", "").strip()

        if not email or not subject or not message:
            return Response(
                {"error": "email, subject, and message are required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = send_email_notification(
            recipient_email=email,
            subject=subject,
            message=message,
            title=subject,
            recipient_name=recipient_name,
        )
        return Response(result)

    # ── Legacy supply SMS ─────────────────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="send-sms")
    def send_sms_legacy(self, request):
        material_id    = request.data.get("material_id")
        required_qty   = float(request.data.get("required_qty", 0))
        phone_override = request.data.get("phone_override", "").strip() or None
        if not material_id:
            return Response({"error": "material_id required"}, status=status.HTTP_400_BAD_REQUEST)
        result = send_supply_sms(int(material_id), required_qty, phone_override)
        return Response(result)

    # ── Supplier SMS ──────────────────────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="send-supplier-sms")
    def send_supplier_sms(self, request):
        sms_type       = request.data.get("sms_type", "PURCHASE_REQUEST")
        supplier_name  = request.data.get("supplier_name", "Supplier").strip()
        phone          = request.data.get("phone", "").strip()
        items          = request.data.get("items", [])
        delivery_date  = request.data.get("delivery_date", "")
        custom_message = request.data.get("message", "").strip()

        if not phone:
            return Response({"error": "phone required"}, status=status.HTTP_400_BAD_REQUEST)

        if custom_message:
            body = custom_message
        elif sms_type == "PURCHASE_REQUEST":
            body = build_purchase_request_sms(supplier_name, items)
        elif sms_type == "MATERIAL_REQUIREMENT":
            body = build_material_requirement_sms(supplier_name, items)
        elif sms_type == "DELIVERY_REMINDER":
            item_names = [i.get("material", "") for i in items if i.get("material")]
            body = build_delivery_reminder_sms(supplier_name, delivery_date, item_names)
        else:
            body = custom_message or "No message provided."

        supplier_obj = None
        supplier_id  = request.data.get("supplier_id")
        if supplier_id:
            from apps.suppliers.models import Supplier
            try:
                supplier_obj = Supplier.objects.get(pk=supplier_id)
            except Supplier.DoesNotExist:
                pass

        title  = f"{sms_type.replace('_', ' ').title()} → {supplier_name}"
        result = send_custom_sms(
            sms_type=sms_type,
            category=Notification.Category.SUPPLIER,
            phone=phone,
            message=body,
            title=title,
            recipient_name=supplier_name,
            supplier=supplier_obj,
        )
        return Response(result)

    # ── Internal SMS ──────────────────────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="send-internal-sms")
    def send_internal_sms(self, request):
        sms_type       = request.data.get("sms_type", "PRODUCTION_ALERT")
        phone          = request.data.get("phone", "").strip()
        recipient_name = request.data.get("recipient_name", "").strip()
        custom_message = request.data.get("message", "").strip()
        alert_type     = request.data.get("alert_type", "")
        details        = request.data.get("details", "")
        items          = request.data.get("items", [])

        if not phone:
            return Response({"error": "phone required"}, status=status.HTTP_400_BAD_REQUEST)

        if custom_message:
            body = custom_message
        elif sms_type == "LOW_STOCK":
            body = build_low_stock_sms(items)
        elif sms_type == "PRODUCTION_ALERT":
            body = build_production_alert_sms(alert_type or "Alert", details)
        elif sms_type == "ORDER_ALERT":
            order_id = request.data.get("order_id", 0)
            customer = request.data.get("customer_name", "Customer")
            body = build_order_alert_sms(customer, order_id, alert_type or "updated", details)
        else:
            body = details or "No message provided."

        title = f"{sms_type.replace('_', ' ').title()}"
        if alert_type:
            title += f": {alert_type}"

        result = send_custom_sms(
            sms_type=sms_type,
            category=Notification.Category.INTERNAL,
            phone=phone,
            message=body,
            title=title,
            recipient_name=recipient_name,
        )
        return Response(result)

    # ── SMS Stats ─────────────────────────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="sms-stats")
    def sms_stats(self, request):
        sms_qs = Notification.objects.exclude(sms_to="")
        today  = timezone.now().date()
        week   = timezone.now().date() - timedelta(days=7)

        total_sent   = sms_qs.filter(status="SENT").count()
        total_failed = sms_qs.filter(status="FAILED").count()
        total        = total_sent + total_failed
        success_rate = round(total_sent / total * 100) if total else 0

        by_type = {
            r["type"]: {"sent": r["sent"], "failed": r["failed"]}
            for r in (
                sms_qs
                .values("type")
                .annotate(
                    sent=Count("id", filter=Q(status="SENT")),
                    failed=Count("id", filter=Q(status="FAILED")),
                )
            )
        }

        by_category = {
            r["category"]: {"sent": r["sent"], "failed": r["failed"]}
            for r in (
                sms_qs
                .values("category")
                .annotate(
                    sent=Count("id", filter=Q(status="SENT")),
                    failed=Count("id", filter=Q(status="FAILED")),
                )
            )
        }

        daily = [
            {
                "date":   str(r["d"]),
                "sent":   r["sent"],
                "failed": r["failed"],
            }
            for r in (
                sms_qs
                .filter(created_at__date__gte=week)
                .extra(select={"d": "DATE(created_at)"})
                .values("d")
                .annotate(
                    sent=Count("id", filter=Q(status="SENT")),
                    failed=Count("id", filter=Q(status="FAILED")),
                )
                .order_by("d")
            )
        ]

        return Response({
            "total_sent":    total_sent,
            "total_failed":  total_failed,
            "today_sent":    sms_qs.filter(status="SENT",   created_at__date=today).count(),
            "today_failed":  sms_qs.filter(status="FAILED", created_at__date=today).count(),
            "success_rate":  success_rate,
            "by_type":       by_type,
            "by_category":   by_category,
            "daily_7days":   daily,
        })
