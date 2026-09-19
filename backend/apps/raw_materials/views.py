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
        if self.action == "destroy":
            return [IsAdmin()]
        return super().get_permissions()

    @action(detail=False, methods=["get"], url_path="low-stock")
    def low_stock(self, request):
        materials = RawMaterial.objects.filter(current_stock__lte=F("reorder_level"))
        serializer = RawMaterialSerializer(materials, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="movements")
    def movements(self, request, pk=None):
        material = self.get_object()
        serializer = RawMaterialMovementSerializer(material.movements.all(), many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="add-movement")
    def add_movement(self, request, pk=None):
        material = self.get_object()
        serializer = AddMovementSerializer(
            data=request.data, context={"material": material}
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        qty = data["quantity"]
        if data["movement_type"] == RawMaterialMovement.IN:
            material.current_stock += qty
        else:
            material.current_stock -= qty
        material.save()

        movement = RawMaterialMovement.objects.create(
            material=material,
            movement_type=data["movement_type"],
            quantity=qty,
            date=data["date"],
            reason=data.get("reason", ""),
            recorded_by=request.user,
        )
        return Response(
            RawMaterialMovementSerializer(movement).data,
            status=status.HTTP_201_CREATED,
        )
