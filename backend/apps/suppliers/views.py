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

    @action(detail=True, methods=["get"], url_path="purchase-history")
    def purchase_history(self, request, pk=None):
        """All purchase orders placed with this supplier."""
        supplier = self.get_object()
        from apps.purchases.models import PurchaseOrder
        from apps.purchases.serializers import PurchaseOrderSerializer
        orders = (
            PurchaseOrder.objects
            .filter(supplier=supplier)
            .prefetch_related("items__material")
            .order_by("-order_date", "-created_at")
        )
        return Response(PurchaseOrderSerializer(orders, many=True).data)

    # ── Single-supplier delivery performance ─────────────────────────────────

    @action(detail=True, methods=["get"], url_path="performance")
    def performance(self, request, pk=None):
        """Computed delivery performance metrics for this supplier."""
        supplier = self.get_object()
        from apps.purchases.models import PurchaseOrder
        orders = supplier.purchase_orders.all()
        total = orders.count()
        received = list(orders.filter(status=PurchaseOrder.Status.RECEIVED))

        delays = []
        on_time = 0
        for po in received:
            if po.expected_delivery and po.actual_delivery:
                delta = (po.actual_delivery - po.expected_delivery).days
                delays.append(delta)
                if delta <= 0:
                    on_time += 1

        on_time_rate = round(on_time / len(delays) * 100, 1) if delays else None
        avg_delay = round(sum(delays) / len(delays), 1) if delays else 0
        total_spend = round(sum(float(o.total_amount) for o in received), 2)

        return Response({
            "total_orders": total,
            "received_orders": len(received),
            "pending_orders": orders.filter(status__in=["DRAFT", "SENT", "CONFIRMED"]).count(),
            "cancelled_orders": orders.filter(status="CANCELLED").count(),
            "on_time_deliveries": on_time,
            "on_time_rate": on_time_rate,
            "avg_delivery_delay_days": avg_delay,
            "total_spend": total_spend,
            "delivery_count_with_dates": len(delays),
        })

    # ── All-suppliers performance overview ───────────────────────────────────

    @action(detail=False, methods=["get"], url_path="performance-overview")
    def performance_overview(self, request):
        """Aggregate delivery performance metrics for every supplier in one call."""
        from apps.purchases.models import PurchaseOrder
        suppliers = (
            Supplier.objects
            .prefetch_related("material_prices", "purchase_orders")
            .all()
        )
        result = []
        for supplier in suppliers:
            orders = supplier.purchase_orders.all()
            total = orders.count()
            received = [o for o in orders if o.status == PurchaseOrder.Status.RECEIVED]

            delays, on_time = [], 0
            for po in received:
                if po.expected_delivery and po.actual_delivery:
                    delta = (po.actual_delivery - po.expected_delivery).days
                    delays.append(delta)
                    if delta <= 0:
                        on_time += 1

            result.append({
                "id": supplier.id,
                "name": supplier.name,
                "is_active": supplier.is_active,
                "reliability_score": float(supplier.reliability_score),
                "material_count": supplier.material_prices.count(),
                "total_orders": total,
                "received_orders": len(received),
                "on_time_rate": round(on_time / len(delays) * 100, 1) if delays else None,
                "avg_delivery_delay_days": round(sum(delays) / len(delays), 1) if delays else 0,
                "total_spend": round(sum(float(o.total_amount) for o in received), 2),
            })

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
