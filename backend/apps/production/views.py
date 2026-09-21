import calendar
from collections import defaultdict
from datetime import date, timedelta

from django.utils import timezone
from django.db import transaction
from django.db.models import Count
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from .models import ProductionBatch, QualityCheck
from .serializers import ProductionBatchSerializer, QualityCheckSerializer
from apps.raw_materials.models import RawMaterialMovement


class ProductionBatchViewSet(viewsets.ModelViewSet):
    queryset = (
        ProductionBatch.objects
        .select_related("product", "created_by")
        .prefetch_related("quality_check")
        .all()
    )
    serializer_class = ProductionBatchSerializer

    def perform_create(self, serializer):
        from decimal import Decimal
        planned_qty = serializer.validated_data.get('planned_qty', 0)
        product = serializer.validated_data.get('product')

        if product and planned_qty > 0:
            for item in product.recipe.select_related("material").all():
                material = item.material
                needed = item.quantity_per_unit * Decimal(str(planned_qty))
                if material.current_stock < needed:
                    raise ValidationError(
                        {"detail": (
                            f"Insufficient raw materials. Need {float(needed):.3g} {material.unit} "
                            f"of '{material.name}', but only have {float(material.current_stock):.3g} {material.unit}."
                        )}
                    )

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

        if next_stage == ProductionBatch.Stage.COMPLETED:
            if not hasattr(request.user, 'role') or request.user.role != "Admin":
                return Response(
                    {"detail": "Only Admin can mark a production batch as completed."},
                    status=status.HTTP_403_FORBIDDEN,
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

    @action(detail=True, methods=["post"], url_path="quality-check")
    def quality_check_action(self, request, pk=None):
        batch = self.get_object()

        if batch.stage != ProductionBatch.Stage.QUALITY_CHECK:
            return Response(
                {"detail": "Quality check requires the batch to be at QUALITY_CHECK stage."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qc, _ = QualityCheck.objects.get_or_create(batch=batch)
        serializer = QualityCheckSerializer(qc, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(inspector=request.user)

        batch.refresh_from_db()
        return Response(ProductionBatchSerializer(batch).data)

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        today = timezone.now().date()

        active_qs = ProductionBatch.objects.filter(
            stage__in=[
                ProductionBatch.Stage.MIXING,
                ProductionBatch.Stage.PACKAGING,
                ProductionBatch.Stage.QUALITY_CHECK,
            ]
        )
        by_stage = {
            "MIXING":        active_qs.filter(stage=ProductionBatch.Stage.MIXING).count(),
            "PACKAGING":     active_qs.filter(stage=ProductionBatch.Stage.PACKAGING).count(),
            "QUALITY_CHECK": active_qs.filter(stage=ProductionBatch.Stage.QUALITY_CHECK).count(),
        }

        completed_today = ProductionBatch.objects.filter(
            stage=ProductionBatch.Stage.COMPLETED,
            completed_at__date=today,
        ).count()

        completed_qs = ProductionBatch.objects.filter(
            stage=ProductionBatch.Stage.COMPLETED,
            actual_qty__isnull=False,
            planned_qty__gt=0,
        )

        yields = [
            float((b.actual_qty or 0) / b.planned_qty * 100)
            for b in completed_qs
            if b.planned_qty
        ]
        avg_yield = round(sum(yields) / len(yields), 1) if yields else 0

        total_qc = QualityCheck.objects.count()
        passed_qc = QualityCheck.objects.filter(result=QualityCheck.Result.PASS).count()
        qc_pass_rate = round(passed_qc / total_qc * 100, 1) if total_qc else 0

        trend = []
        for i in range(29, -1, -1):
            d = today - timedelta(days=i)
            day_batches = completed_qs.filter(completed_at__date=d)
            day_yields = [
                float((b.actual_qty or 0) / b.planned_qty * 100)
                for b in day_batches
                if b.planned_qty
            ]
            trend.append({
                "date": d.isoformat(),
                "batches": day_batches.count(),
                "avg_yield": round(sum(day_yields) / len(day_yields), 1) if day_yields else None,
            })

        top_products = list(
            ProductionBatch.objects.filter(stage=ProductionBatch.Stage.COMPLETED)
            .values("product__name")
            .annotate(count=Count("id"))
            .order_by("-count")[:5]
        )

        return Response({
            "active_count":    active_qs.count(),
            "completed_today": completed_today,
            "total_completed": completed_qs.count(),
            "avg_yield_pct":   avg_yield,
            "qc_pass_rate":    qc_pass_rate,
            "by_stage":        by_stage,
            "efficiency_trend": trend,
            "top_products":    top_products,
        })

    @action(detail=False, methods=["get"], url_path="schedule")
    def schedule(self, request):
        today = date.today()
        year  = int(request.query_params.get("year",  today.year))
        month = int(request.query_params.get("month", today.month))

        _, last_day = calendar.monthrange(year, month)
        start = date(year, month, 1)
        end   = date(year, month, last_day)

        scheduled = (
            ProductionBatch.objects
            .filter(schedule_date__range=[start, end])
            .select_related("product", "created_by")
            .prefetch_related("quality_check")
        )

        unscheduled = (
            ProductionBatch.objects
            .filter(
                schedule_date__isnull=True,
                stage__in=[
                    ProductionBatch.Stage.MIXING,
                    ProductionBatch.Stage.PACKAGING,
                    ProductionBatch.Stage.QUALITY_CHECK,
                ],
            )
            .select_related("product", "created_by")
            .prefetch_related("quality_check")
        )

        by_date = defaultdict(list)
        for b in scheduled:
            by_date[str(b.schedule_date)].append(ProductionBatchSerializer(b).data)

        return Response({
            "year":        year,
            "month":       month,
            "schedule":    dict(by_date),
            "unscheduled": ProductionBatchSerializer(unscheduled, many=True).data,
        })

    @action(detail=False, methods=["get"], url_path="consumption")
    def consumption(self, request):
        days  = int(request.query_params.get("days", 30))
        since = date.today() - timedelta(days=days - 1)

        movements = (
            RawMaterialMovement.objects
            .filter(
                movement_type=RawMaterialMovement.OUT,
                reason__startswith="Production Batch",
                date__gte=since,
            )
            .select_related("material")
            .order_by("date")
        )

        mat_data = defaultdict(lambda: {
            "material_id": 0, "material_name": "", "unit": "",
            "total": 0.0, "daily": defaultdict(float),
        })

        for m in movements:
            d = mat_data[m.material_id]
            d["material_id"]   = m.material_id
            d["material_name"] = m.material.name
            d["unit"]          = m.material.unit
            d["total"]         += float(m.quantity)
            d["daily"][str(m.date)] += float(m.quantity)

        result = []
        for entry in sorted(mat_data.values(), key=lambda x: -x["total"]):
            result.append({
                "material_id":   entry["material_id"],
                "material_name": entry["material_name"],
                "unit":          entry["unit"],
                "total_used":    round(entry["total"], 3),
                "daily": [
                    {"date": dt, "qty": round(q, 3)}
                    for dt, q in sorted(entry["daily"].items())
                ],
            })

        return Response({"days": days, "since": str(since), "materials": result})
