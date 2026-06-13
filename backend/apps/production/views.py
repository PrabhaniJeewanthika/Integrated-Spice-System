from django.utils import timezone
from django.db import transaction
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from .models import ProductionBatch
from .serializers import ProductionBatchSerializer
from apps.raw_materials.models import RawMaterialMovement


class ProductionBatchViewSet(viewsets.ModelViewSet):
    queryset = ProductionBatch.objects.select_related("product", "created_by").all()
    serializer_class = ProductionBatchSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"], url_path="advance-stage")
    def advance_stage(self, request, pk=None):
        batch = self.get_object()

        if not batch.is_active:
            return Response(
                {"detail": "Batch is already completed or cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        next_stage = batch.next_stage()
        if next_stage is None:
            return Response(
                {"detail": "No further stage available."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            if next_stage == ProductionBatch.Stage.COMPLETED:
                from decimal import Decimal, InvalidOperation
                raw = request.data.get("actual_qty", batch.planned_qty)
                try:
                    actual_qty = Decimal(str(raw))
                except (InvalidOperation, TypeError, ValueError):
                    return Response(
                        {"detail": "actual_qty must be a number."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                self._deduct_materials(batch, actual_qty, request.user)

                batch.actual_qty = actual_qty
                batch.completed_at = timezone.now()

                # Add finished goods to product stock (both Decimal — safe)
                batch.product.current_stock += actual_qty
                batch.product.save(update_fields=["current_stock"])

            batch.stage = next_stage
            batch.save()

        return Response(ProductionBatchSerializer(batch).data)

    def _deduct_materials(self, batch, actual_qty, user):
        from decimal import Decimal
        qty = Decimal(str(actual_qty))

        for item in batch.product.recipe.select_related("material").all():
            material = item.material
            needed = item.quantity_per_unit * qty

            if material.current_stock < needed:
                raise ValidationError(
                    {"detail": (
                        f"Insufficient stock of '{material.name}'. "
                        f"Need {float(needed):.3g} {material.unit}, "
                        f"have {float(material.current_stock):.3g} {material.unit}."
                    )}
                )

            material.current_stock -= needed
            material.save()

            RawMaterialMovement.objects.create(
                material=material,
                movement_type=RawMaterialMovement.OUT,
                quantity=needed,
                date=timezone.now().date(),
                reason=f"Production Batch #{batch.pk} — {batch.product.name}",
                recorded_by=user,
            )

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        batch = self.get_object()

        if not batch.is_active:
            return Response(
                {"detail": "Batch is already completed or cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        batch.stage = ProductionBatch.Stage.CANCELLED
        batch.save()
        return Response(ProductionBatchSerializer(batch).data)
