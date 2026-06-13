from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Notification
from .serializers import NotificationSerializer
from .services import scan_low_stock, send_supply_sms


class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        status_f = self.request.query_params.get("status")
        if status_f:
            qs = qs.filter(status=status_f)
        return qs

    @action(detail=False, methods=["post"], url_path="scan-low-stock")
    def scan_low_stock(self, request):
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

    @action(detail=False, methods=["post"], url_path="send-sms")
    def send_sms(self, request):
        material_id   = request.data.get("material_id")
        required_qty  = float(request.data.get("required_qty", 0))
        phone_override = request.data.get("phone_override", "").strip() or None
        if not material_id:
            return Response({"error": "material_id required"}, status=status.HTTP_400_BAD_REQUEST)
        result = send_supply_sms(int(material_id), required_qty, phone_override)
        return Response(result, status=status.HTTP_200_OK)
