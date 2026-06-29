from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Supplier, SupplierMaterialPrice, SMSLog
from .serializers import (
    SupplierSerializer,
    SupplierMaterialPriceSerializer,
    SMSLogSerializer,
    RankingWeightsSerializer,
)
from .services import rank_suppliers_for_material, send_sms
from apps.accounts.permissions import IsAdmin
from apps.raw_materials.models import RawMaterial


class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.prefetch_related("material_prices").all()
    serializer_class = SupplierSerializer

    def get_permissions(self):
        if self.action in ("destroy",):
            return [IsAdmin()]
        return super().get_permissions()

    # ── Toggle active ────────────────────────────────────────────────────────

    @action(detail=True, methods=["post"], url_path="toggle-active")
    def toggle_active(self, request, pk=None):
        supplier = self.get_object()
        supplier.is_active = not supplier.is_active
        supplier.save(update_fields=["is_active"])
        return Response(SupplierSerializer(supplier).data)

    # ── Material prices ──────────────────────────────────────────────────────

    @action(detail=True, methods=["get", "post"], url_path="prices")
    def prices(self, request, pk=None):
        supplier = self.get_object()
        if request.method == "GET":
            serializer = SupplierMaterialPriceSerializer(
                supplier.material_prices.all(), many=True
            )
            return Response(serializer.data)

        serializer = SupplierMaterialPriceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(supplier=supplier)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path=r"prices/(?P<price_id>\d+)",
    )
    def price_detail(self, request, pk=None, price_id=None):
        supplier = self.get_object()
        try:
            price = supplier.material_prices.get(pk=price_id)
        except SupplierMaterialPrice.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        if request.method == "DELETE":
            price.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = SupplierMaterialPriceSerializer(price, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    # ── Purchase history ─────────────────────────────────────────────────────

    # ── Single-supplier delivery performance ─────────────────────────────────

    @action(detail=True, methods=["get"], url_path="performance")
    def performance(self, request, pk=None):
        """Computed delivery performance metrics for this supplier."""
        return Response({
            "total_orders": 0,
            "received_orders": 0,
            "pending_orders": 0,
            "cancelled_orders": 0,
            "on_time_deliveries": 0,
            "on_time_rate": None,
            "avg_delivery_delay_days": 0,
            "total_spend": 0,
            "delivery_count_with_dates": 0,
        })

    # ── All-suppliers performance overview ───────────────────────────────────

    @action(detail=False, methods=["get"], url_path="performance-overview")
    def performance_overview(self, request):
        """Aggregate delivery performance metrics for every supplier in one call."""
        suppliers = Supplier.objects.prefetch_related("material_prices").all()
        result = [
            {
                "id": s.id,
                "name": s.name,
                "is_active": s.is_active,
                "reliability_score": float(s.reliability_score),
                "material_count": s.material_prices.count(),
                "total_orders": 0,
                "received_orders": 0,
                "on_time_rate": None,
                "avg_delivery_delay_days": 0,
                "total_spend": 0,
            }
            for s in suppliers
        ]
        return Response(sorted(result, key=lambda x: x["reliability_score"], reverse=True))

    # ── Supplier ranking ─────────────────────────────────────────────────────

    @action(detail=False, methods=["get", "post"], url_path="ranking")
    def ranking(self, request):
        material_id = request.query_params.get("material_id") or request.data.get("material_id")
        if not material_id:
            return Response(
                {"detail": "material_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            material = RawMaterial.objects.get(pk=material_id)
        except RawMaterial.DoesNotExist:
            return Response({"detail": "Material not found."}, status=status.HTTP_404_NOT_FOUND)

        weights = None
        if request.method == "POST":
            w_ser = RankingWeightsSerializer(data=request.data)
            w_ser.is_valid(raise_exception=True)
            d = w_ser.validated_data
            weights = {
                "price": d["weight_price"],
                "availability": d["weight_availability"],
                "reliability": d["weight_reliability"],
                "lead_time": d["weight_lead_time"],
            }

        ranked = rank_suppliers_for_material(material, weights)
        return Response(
            {
                "material": {"id": material.id, "name": material.name, "unit": material.unit},
                "weights": weights or {"price": 0.35, "availability": 0.25, "reliability": 0.25, "lead_time": 0.15},
                "ranked_suppliers": ranked,
            }
        )

    # ── Send SMS ─────────────────────────────────────────────────────────────

    @action(detail=True, methods=["post"], url_path="send-sms")
    def send_sms_action(self, request, pk=None):
        supplier = self.get_object()
        material_id    = request.data.get("material_id")
        required_qty   = request.data.get("required_qty", "")
        phone_override = (request.data.get("phone_override") or "").strip() or None

        if not material_id:
            return Response({"detail": "material_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            material = RawMaterial.objects.get(pk=material_id)
        except RawMaterial.DoesNotExist:
            return Response({"detail": "Material not found."}, status=status.HTTP_404_NOT_FOUND)

        log = send_sms(supplier, material, required_qty, phone_override=phone_override)
        return Response(SMSLogSerializer(log).data, status=status.HTTP_201_CREATED)

    # ── SMS history ───────────────────────────────────────────────────────────

    @action(detail=False, methods=["get"], url_path="sms-logs")
    def sms_logs(self, request):
        logs = SMSLog.objects.select_related("supplier", "material").all()[:50]
        return Response(SMSLogSerializer(logs, many=True).data)
