from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from django.db.models import Count
from django.db.models.functions import TruncDate
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import BarcodeLog
from .serializers import BarcodeLogSerializer


def _entity_dict(product=None, raw_material=None):
    if product:
        return {
            "id":            product.id,
            "name":          product.name,
            "barcode":       product.barcode or "",
            "category":      product.category,
            "unit":          product.unit,
            "current_stock": float(product.current_stock),
            "selling_price": float(product.selling_price),
            "type":          "PRODUCT",
        }
    if raw_material:
        return {
            "id":            raw_material.id,
            "name":          raw_material.name,
            "barcode":       raw_material.barcode or "",
            "category":      raw_material.category,
            "unit":          raw_material.unit,
            "current_stock": float(raw_material.current_stock),
            "type":          "RAW_MATERIAL",
        }
    return None


class BarcodeViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only log listing + custom scan / validate / stats actions.
    DELETE /api/barcodes/<id>/ removes a scan log entry.
    """

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    queryset         = BarcodeLog.objects.select_related("product", "raw_material", "scanned_by").all()
    serializer_class = BarcodeLogSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        action_filter = self.request.query_params.get("action")
        type_filter   = self.request.query_params.get("scan_type")
        status_filter = self.request.query_params.get("status")
        days          = self.request.query_params.get("days")

        if action_filter:
            qs = qs.filter(action=action_filter)
        if type_filter:
            qs = qs.filter(scan_type=type_filter)
        if status_filter:
            qs = qs.filter(status=status_filter)
        if days:
            try:
                since = date.today() - timedelta(days=int(days))
                qs = qs.filter(scanned_at__date__gte=since)
            except ValueError:
                pass
        return qs

    # ── POST /api/barcodes/scan/ ─────────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="scan")
    def scan(self, request):
        from apps.products.models import Product
        from apps.raw_materials.models import RawMaterial, RawMaterialMovement

        barcode_value = (request.data.get("barcode_value") or "").strip()
        scan_action   = request.data.get("action", "LOOKUP")
        quantity_raw  = request.data.get("quantity")
        device_info   = request.data.get("device_info", "")[:500]
        notes         = request.data.get("notes", "")

        if not barcode_value:
            return Response({"detail": "barcode_value is required."}, status=status.HTTP_400_BAD_REQUEST)

        # Resolve barcode → product or raw material
        product      = Product.objects.filter(barcode=barcode_value).first()
        raw_material = None if product else RawMaterial.objects.filter(barcode=barcode_value).first()

        if product:
            entity_type  = "PRODUCT"
            scan_status  = "SUCCESS"
        elif raw_material:
            entity_type  = "RAW_MATERIAL"
            scan_status  = "SUCCESS"
        else:
            entity_type  = "UNKNOWN"
            scan_status  = "NOT_FOUND"

        # Optionally update stock
        if scan_status == "SUCCESS" and scan_action in ("STOCK_IN", "STOCK_OUT") and quantity_raw is not None:
            try:
                qty = Decimal(str(quantity_raw))
                if qty <= 0:
                    return Response({"detail": "Quantity must be greater than zero."}, status=status.HTTP_400_BAD_REQUEST)

                change = qty if scan_action == "STOCK_IN" else -qty

                if product:
                    new_stock = product.current_stock + change
                    if new_stock < 0:
                        return Response(
                            {"detail": f"Cannot reduce stock below zero. Current: {float(product.current_stock):.2f} {product.unit}."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    product.current_stock = new_stock
                    product.save(update_fields=["current_stock"])

                elif raw_material:
                    new_stock = raw_material.current_stock + change
                    if new_stock < 0:
                        return Response(
                            {"detail": f"Cannot reduce stock below zero. Current: {float(raw_material.current_stock):.2f} {raw_material.unit}."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    raw_material.current_stock = new_stock
                    raw_material.save(update_fields=["current_stock"])
                    RawMaterialMovement.objects.create(
                        material=raw_material,
                        movement_type="IN" if scan_action == "STOCK_IN" else "OUT",
                        quantity=qty,
                        date=date.today(),
                        reason=f"Barcode scan{(': ' + notes) if notes else ''}",
                        recorded_by=request.user if request.user.is_authenticated else None,
                    )

            except (InvalidOperation, TypeError, ValueError) as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        log = BarcodeLog.objects.create(
            barcode_value=barcode_value,
            scan_type=entity_type,
            action=scan_action,
            status=scan_status,
            product=product,
            raw_material=raw_material,
            quantity=quantity_raw if quantity_raw is not None else None,
            notes=notes,
            device_info=device_info,
            scanned_by=request.user if request.user.is_authenticated else None,
        )

        entity = _entity_dict(product=product, raw_material=raw_material)
        if entity and product:
            entity["current_stock"] = float(product.current_stock)
        elif entity and raw_material:
            entity["current_stock"] = float(raw_material.current_stock)

        return Response({
            "log_id":       log.id,
            "barcode_value": barcode_value,
            "status":       scan_status,
            "scan_type":    entity_type,
            "action":       scan_action,
            "entity":       entity,
        })

    # ── POST /api/barcodes/validate/ ─────────────────────────────────────────
    @action(detail=False, methods=["post"], url_path="validate")
    def validate_barcode(self, request):
        from apps.products.models import Product
        from apps.raw_materials.models import RawMaterial

        barcode_value = (request.data.get("barcode_value") or "").strip()
        if not barcode_value:
            return Response({"valid": False, "detail": "No barcode provided."})

        product = Product.objects.filter(barcode=barcode_value).first()
        if product:
            return Response({"valid": True, "type": "PRODUCT", "entity": _entity_dict(product=product)})

        rm = RawMaterial.objects.filter(barcode=barcode_value).first()
        if rm:
            return Response({"valid": True, "type": "RAW_MATERIAL", "entity": _entity_dict(raw_material=rm)})

        return Response({"valid": False, "type": "UNKNOWN", "detail": "Barcode not registered in the system."})

    # ── GET /api/barcodes/stats/ ─────────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        today    = date.today()
        week_ago = today - timedelta(days=6)

        total_scans = BarcodeLog.objects.count()
        today_scans = BarcodeLog.objects.filter(scanned_at__date=today).count()
        today_stock_in  = BarcodeLog.objects.filter(scanned_at__date=today, action="STOCK_IN",  status="SUCCESS").count()
        today_stock_out = BarcodeLog.objects.filter(scanned_at__date=today, action="STOCK_OUT", status="SUCCESS").count()

        action_breakdown = {
            r["action"]: r["cnt"]
            for r in BarcodeLog.objects.values("action").annotate(cnt=Count("id"))
        }
        type_breakdown = {
            r["scan_type"]: r["cnt"]
            for r in BarcodeLog.objects.values("scan_type").annotate(cnt=Count("id"))
        }
        status_breakdown = {
            r["status"]: r["cnt"]
            for r in BarcodeLog.objects.values("status").annotate(cnt=Count("id"))
        }

        daily = [
            {"date": str(r["d"]), "count": r["cnt"]}
            for r in (
                BarcodeLog.objects
                .filter(scanned_at__date__gte=week_ago)
                .annotate(d=TruncDate("scanned_at"))
                .values("d")
                .annotate(cnt=Count("id"))
                .order_by("d")
            )
        ]

        top_barcodes = list(
            BarcodeLog.objects
            .exclude(scan_type="UNKNOWN")
            .values("barcode_value", "scan_type")
            .annotate(cnt=Count("id"))
            .order_by("-cnt")[:10]
        )

        recent = BarcodeLogSerializer(
            BarcodeLog.objects.select_related("product", "raw_material", "scanned_by")[:10],
            many=True,
        ).data

        return Response({
            "total_scans":      total_scans,
            "today_scans":      today_scans,
            "today_stock_in":   today_stock_in,
            "today_stock_out":  today_stock_out,
            "action_breakdown": action_breakdown,
            "type_breakdown":   type_breakdown,
            "status_breakdown": status_breakdown,
            "daily_activity":   daily,
            "top_barcodes":     top_barcodes,
            "recent_logs":      recent,
        })

    # ── GET /api/barcodes/catalog/ ────────────────────────────────────────────
    @action(detail=False, methods=["get"], url_path="catalog")
    def catalog(self, request):
        """Return all products and raw materials with their barcodes for the generator."""
        from apps.products.models import Product
        from apps.raw_materials.models import RawMaterial

        products = [
            {
                "id":       p.id,
                "name":     p.name,
                "barcode":  p.barcode or "",
                "category": p.category,
                "unit":     p.unit,
                "type":     "PRODUCT",
            }
            for p in Product.objects.all().order_by("name")
            if p.barcode
        ]
        materials = [
            {
                "id":       m.id,
                "name":     m.name,
                "barcode":  m.barcode or "",
                "category": m.category,
                "unit":     m.unit,
                "type":     "RAW_MATERIAL",
            }
            for m in RawMaterial.objects.all().order_by("name")
            if m.barcode
        ]
        all_items = [
            {
                "id":       p.id,
                "name":     p.name,
                "barcode":  p.barcode or "",
                "category": p.category,
                "unit":     p.unit,
                "type":     "PRODUCT",
                "has_barcode": bool(p.barcode),
            }
            for p in Product.objects.all().order_by("name")
        ] + [
            {
                "id":       m.id,
                "name":     m.name,
                "barcode":  m.barcode or "",
                "category": m.category,
                "unit":     m.unit,
                "type":     "RAW_MATERIAL",
                "has_barcode": bool(m.barcode),
            }
            for m in RawMaterial.objects.all().order_by("name")
        ]
        return Response({
            "products":   products,
            "materials":  materials,
            "all":        all_items,
        })


