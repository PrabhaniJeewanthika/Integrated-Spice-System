from decimal import Decimal
from django.db.models import F
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import RawMaterial, RawMaterialMovement
from .serializers import (
    RawMaterialSerializer,
    RawMaterialMovementSerializer,
    AddMovementSerializer,
)
from apps.accounts.permissions import IsAdmin


class RawMaterialViewSet(viewsets.ModelViewSet):
    queryset = RawMaterial.objects.all()
    serializer_class = RawMaterialSerializer

    def get_permissions(self):
        if self.action in ("destroy", "all_movements"):
            return [IsAdmin()]
        return super().get_permissions()

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["request"] = self.request
        return ctx

    @action(detail=False, methods=["get"], url_path="low-stock")
    def low_stock(self, request):
        materials = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
        return Response(RawMaterialSerializer(materials, many=True, context={"request": request}).data)

    @action(detail=False, methods=["get"], url_path="all-movements")
    def all_movements(self, request):
        """Return every movement across all materials — Admin only."""
        qs = (
            RawMaterialMovement.objects
            .select_related("material", "recorded_by")
            .all()
        )
        return Response(RawMaterialMovementSerializer(qs, many=True).data)

    @action(detail=True, methods=["get"], url_path="movements")
    def movements(self, request, pk=None):
        material = self.get_object()
        qs = material.movements.select_related("recorded_by").all()
        return Response(RawMaterialMovementSerializer(qs, many=True).data)

    @action(detail=True, methods=["post"], url_path="add-movement")
    def add_movement(self, request, pk=None):
        material = self.get_object()
        serializer = AddMovementSerializer(
            data=request.data, context={"material": material}
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        mtype = data["movement_type"]
        qty = data["quantity"]
        reason = data.get("reason", "")

        if mtype == RawMaterialMovement.IN:
            material.current_stock += qty
            material.save()
        elif mtype == RawMaterialMovement.OUT:
            material.current_stock -= qty
            material.save()
        elif mtype == RawMaterialMovement.ADJUSTMENT:
            # qty = new actual stock level (physical count)
            old_stock = material.current_stock
            delta = qty - old_stock
            note = f"Physical count: {float(old_stock):.3f} → {float(qty):.3f} {material.unit}."
            reason = f"{note} {reason}".strip()
            qty = abs(delta)          # store magnitude of change
            material.current_stock = data["quantity"]
            material.save()
        elif mtype == RawMaterialMovement.TRANSFER:
            # Transfer OUT of this material's stock (destination noted in reason)
            material.current_stock -= qty
            material.save()

        movement = RawMaterialMovement.objects.create(
            material=material,
            movement_type=mtype,
            quantity=qty if qty > Decimal("0") else Decimal("0"),
            date=data["date"],
            reason=reason,
            recorded_by=request.user,
        )
        return Response(
            RawMaterialMovementSerializer(movement).data,
            status=status.HTTP_201_CREATED,
        )
