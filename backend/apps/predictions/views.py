from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction

from .models import DemandPrediction, SupplyPrediction
from .serializers import DemandPredictionSerializer, RunPredictionSerializer
from .services import predict_demand, compute_supply_needs
from apps.products.models import Product


class DemandPredictionViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only list/retrieve for predictions.
    Use the `run` action to generate a new prediction.
    """

    queryset = DemandPrediction.objects.prefetch_related(
        "supply_items__material",
        "supply_items__recommended_supplier",
    ).select_related("product").all()
    serializer_class = DemandPredictionSerializer

    @action(detail=False, methods=["post"], url_path="run")
    def run(self, request):
        """
        Run (or re-run) EWMA demand prediction for a product and month,
        then compute supply needs and auto-rank the best supplier per shortfall.
        """
        ser = RunPredictionSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        try:
            product = Product.objects.get(pk=data["product"])
        except Product.DoesNotExist:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

        year, month = data["year"], data["month"]
        predicted_qty, confidence, history, model_label = predict_demand(product, year, month)

        with transaction.atomic():
            pred, _ = DemandPrediction.objects.update_or_create(
                product=product,
                year=year,
                month=month,
                defaults={
                    "predicted_qty": predicted_qty,
                    "confidence": confidence,
                    "history_used": history,
                    "model_used": model_label,
                },
            )
            # Recompute supply needs
            pred.supply_items.all().delete()
            supply_rows = compute_supply_needs(pred)
            for row in supply_rows:
                SupplyPrediction.objects.create(
                    demand_prediction=pred,
                    material=row["material"],
                    required_qty=row["required_qty"],
                    current_stock=row["current_stock"],
                    shortfall=row["shortfall"],
                    recommended_supplier=row["recommended_supplier"],
                )

        # Reload with prefetch
        pred.refresh_from_db()
        pred = (
            DemandPrediction.objects.prefetch_related(
                "supply_items__material",
                "supply_items__recommended_supplier",
            )
            .get(pk=pred.pk)
        )
        return Response(DemandPredictionSerializer(pred).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], url_path="model-status")
    def model_status(self, request):
        """Return active ML model info: name, MAPE, training date."""
        import sys, os
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.abspath(__file__))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)
        try:
            from ml.predictor import model_info
            info = model_info()
            if info:
                return Response({"status": "trained", **info})
        except Exception:
            pass
        return Response({"status": "not_trained", "best_model": "EWMA+Seasonal (fallback)"})

    @action(detail=True, methods=["patch"], url_path="actual")
    def record_actual(self, request, pk=None):
        """Record the real demand once the month has passed (for accuracy tracking)."""
        pred = self.get_object()
        actual = request.data.get("actual_qty")
        if actual is None:
            return Response(
                {"detail": "actual_qty is required."}, status=status.HTTP_400_BAD_REQUEST
            )
        pred.actual_qty = actual
        pred.save()
        return Response(DemandPredictionSerializer(pred).data)
