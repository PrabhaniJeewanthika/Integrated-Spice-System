from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from .models import PurchaseOrder, PurchaseOrderItem
from .serializers import PurchaseOrderSerializer, PurchaseOrderItemSerializer


class PurchaseOrderViewSet(viewsets.ModelViewSet):
    queryset = PurchaseOrder.objects.select_related(
        "supplier", "created_by"
    ).prefetch_related("items__material").all()
    serializer_class = PurchaseOrderSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"], url_path="add-item")
    def add_item(self, request, pk=None):
        po = self.get_object()
        if po.status not in (PurchaseOrder.Status.DRAFT, PurchaseOrder.Status.SENT):
            return Response(
                {"detail": "Items can only be added to DRAFT or SENT orders."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ser = PurchaseOrderItemSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        item = ser.save(purchase_order=po)
        po.recalculate_total()
        return Response(PurchaseOrderItemSerializer(item).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"remove-item/(?P<item_id>\d+)")
    def remove_item(self, request, pk=None, item_id=None):
        po = self.get_object()
        try:
            item = po.items.get(pk=item_id)
        except PurchaseOrderItem.DoesNotExist:
            return Response({"detail": "Item not found."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        po.recalculate_total()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="mark-sent")
    def mark_sent(self, request, pk=None):
        po = self.get_object()
        if po.status != PurchaseOrder.Status.DRAFT:
            return Response({"detail": "Only DRAFT orders can be sent."}, status=400)
        if not po.items.exists():
            return Response({"detail": "Add at least one item before sending."}, status=400)
        po.status = PurchaseOrder.Status.SENT
        po.save(update_fields=["status"])
        return Response(PurchaseOrderSerializer(po).data)

    @action(detail=True, methods=["post"], url_path="mark-received")
    def mark_received(self, request, pk=None):
        po = self.get_object()
        if po.status not in (PurchaseOrder.Status.SENT, PurchaseOrder.Status.CONFIRMED):
            return Response(
                {"detail": "Only SENT or CONFIRMED orders can be received."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        qty_overrides = {
            i["id"]: Decimal(str(i["received_qty"]))
            for i in request.data.get("items", [])
            if "id" in i and "received_qty" in i
        }
        with transaction.atomic():
            for item in po.items.select_related("material").all():
                recv = qty_overrides.get(item.pk, item.quantity)
                item.received_qty = recv
                item.save(update_fields=["received_qty"])
                if recv > 0:
                    mat = item.material
                    mat.current_stock += recv
                    mat.save(update_fields=["current_stock"])
                    RawMaterialMovement.objects.create(
                        material=mat,
                        movement_type=RawMaterialMovement.IN,
                        quantity=recv,
                        date=timezone.now().date(),
                        reason=f"Purchase Order #{po.pk} — {po.supplier.name}",
                        recorded_by=request.user,
                    )
            po.status = PurchaseOrder.Status.RECEIVED
            po.actual_delivery = timezone.now().date()
            po.save(update_fields=["status", "actual_delivery"])
        return Response(PurchaseOrderSerializer(po).data)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        po = self.get_object()
        if po.status == PurchaseOrder.Status.RECEIVED:
            return Response({"detail": "Received orders cannot be cancelled."}, status=400)
        po.status = PurchaseOrder.Status.CANCELLED
        po.save(update_fields=["status"])
        return Response(PurchaseOrderSerializer(po).data)
