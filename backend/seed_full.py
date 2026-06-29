"""
Full seed & fix script for Paradise Spices & Herbs.
Run from the backend directory:  python seed_full.py
"""
import os, sys, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from datetime import date, timedelta
from decimal import Decimal
import random
from django.db import transaction
from django.utils import timezone
from django.db.models import Sum, Subquery, OuterRef, F
from django.contrib.auth import get_user_model

from apps.orders.models import Order
from apps.products.models import Product, Recipe
from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.purchases.models import PurchaseOrder, PurchaseOrderItem
from apps.production.models import ProductionBatch, QualityCheck

User = get_user_model()

random.seed(42)

# ── Helpers ────────────────────────────────────────────────────────────────────
def D(x): return Decimal(str(x))
def today(): return date.today()
def days_ago(n): return today() - timedelta(days=n)

admin_user = User.objects.filter(is_superuser=True).first()
staff_user  = User.objects.filter(username="staff").first() or admin_user

print("=" * 60)
print("  Paradise Spices — Full DB Seed & Fix")
print("=" * 60)

# ══════════════════════════════════════════════════════════════════════════════
# 1. FIX ORDERS — set unit_price from product selling_price, recalculate total
# ══════════════════════════════════════════════════════════════════════════════
print("\n[1] Fixing order prices...")

with transaction.atomic():
    # Set unit_price from product selling_price for orders that have none
    Order.objects.filter(unit_price=0).update(
        unit_price=Subquery(
            Product.objects.filter(id=OuterRef("product_id")).values("selling_price")[:1]
        )
    )
    # Recalculate total_amount for all orders
    Order.objects.all().update(total_amount=F("unit_price") * F("quantity"))

fixed = Order.objects.exclude(total_amount=0).count()
rev = Order.objects.filter(status="FULFILLED").aggregate(r=Sum("total_amount"))["r"] or 0
print(f"   Orders fixed: {Order.objects.count()} — Fulfilled revenue: LKR {float(rev):,.0f}")

# ══════════════════════════════════════════════════════════════════════════════
# 2. UPDATE PRODUCT STOCK to realistic levels
# ══════════════════════════════════════════════════════════════════════════════
print("\n[2] Setting realistic product stock levels...")

PRODUCT_STOCK = {
    "Black Pepper Powder":  120,
    "Cardamom":              45,
    "Chilli Flakes":         88,
    "Chilli Powder":        155,
    "Cinnamon":              62,
    "Cloves":                38,
    "Coriander":            210,
    "Cumin":                175,
    "Curry Powder":         290,
    "Fenugreek":             95,
    "Garam Masala":          78,
    "Mixed Spice Blend":     55,
    "Mustard Seeds":        130,
    "Nutmeg Powder":         42,
    "Turmeric":             320,
}

with transaction.atomic():
    for name, stock in PRODUCT_STOCK.items():
        Product.objects.filter(name__icontains=name.split()[0]).update(
            current_stock=D(stock)
        )

# ══════════════════════════════════════════════════════════════════════════════
# 3. UPDATE RAW MATERIAL STOCK
# ══════════════════════════════════════════════════════════════════════════════
print("\n[3] Setting raw material stock levels...")

RM_STOCK = {
    "Cardamom Pods":      140,
    "Cardboard Boxes":    450,
    "Cinnamon":           280,
    "Coriander Seeds":    780,
    "Cumin Seeds":        640,
    "Dried Black Pepper": 350,
    "Dried Cloves":       310,
    "Dried Curry Leaves": 320,
    "Dried Ginger":       190,
    "Fenugreek Seeds":    420,
    "Mustard Seeds":      510,
    "Nutmeg":              85,
    "Packaging Film":     600,
    "Turmeric Root":      890,
    "Red Chillies":       470,
    "White Pepper":       160,
    "Cumin Powder":       240,
}

with transaction.atomic():
    for name, stock in RM_STOCK.items():
        RawMaterial.objects.filter(name__icontains=name.split()[0]).update(
            current_stock=D(stock)
        )

rm_count = RawMaterial.objects.count()
print(f"   Updated {rm_count} raw materials")

# ══════════════════════════════════════════════════════════════════════════════
# 4. CREATE PURCHASE ORDERS (realistic 12-month history)
# ══════════════════════════════════════════════════════════════════════════════
print("\n[4] Creating purchase orders...")

if PurchaseOrder.objects.count() < 10:
    suppliers  = list(Supplier.objects.filter(is_active=True))
    materials  = list(RawMaterial.objects.all())
    sup_prices = {
        (sp.supplier_id, sp.material_id): sp.unit_price
        for sp in SupplierMaterialPrice.objects.all()
    }

    PO_TEMPLATES = [
        # (months_ago, status, items: [(mat_partial_name, qty)])
        (11, "RECEIVED", [("Coriander", 200), ("Cumin", 150), ("Turmeric", 300)]),
        (10, "RECEIVED", [("Black Pepper", 100), ("Cloves", 50), ("Cardamom", 40)]),
        (9,  "RECEIVED", [("Cinnamon", 120), ("Fenugreek", 200), ("Mustard", 180)]),
        (8,  "RECEIVED", [("Turmeric", 400), ("Chilli", 250), ("Ginger", 100)]),
        (7,  "RECEIVED", [("Coriander", 220), ("Cumin", 160), ("Packaging", 500)]),
        (6,  "RECEIVED", [("Black Pepper", 90), ("Nutmeg", 60), ("Cloves", 45)]),
        (5,  "RECEIVED", [("Cardamom", 35), ("Cinnamon", 100), ("Turmeric", 350)]),
        (4,  "RECEIVED", [("Fenugreek", 180), ("Mustard", 200), ("Cumin", 140)]),
        (3,  "RECEIVED", [("Packaging", 800), ("Coriander", 250), ("Chilli", 200)]),
        (2,  "RECEIVED", [("Turmeric", 500), ("Black Pepper", 110), ("Ginger", 80)]),
        (1,  "CONFIRMED",[("Coriander", 300), ("Cumin", 200), ("Cardamom", 50)]),
        (0,  "SENT",     [("Turmeric", 400), ("Packaging", 600), ("Cloves", 60)]),
        (0,  "DRAFT",    [("Fenugreek", 150), ("Mustard", 180)]),
    ]

    with transaction.atomic():
        for months_ago, status, items_def in PO_TEMPLATES:
            supplier = random.choice(suppliers)
            order_dt = days_ago(months_ago * 30 + random.randint(0, 10))
            exp_dt   = order_dt + timedelta(days=random.randint(5, 15))

            po = PurchaseOrder.objects.create(
                supplier=supplier,
                status=status,
                order_date=order_dt,
                expected_delivery=exp_dt,
                actual_delivery=exp_dt + timedelta(days=random.randint(-2, 5)) if status == "RECEIVED" else None,
                notes=f"Monthly restock — {order_dt.strftime('%B %Y')}",
                created_by=admin_user,
            )

            total = D("0")
            for mat_name, qty in items_def:
                mat = RawMaterial.objects.filter(name__icontains=mat_name.split()[0]).first()
                if not mat:
                    continue
                # Try to get price from supplier prices, fallback to random
                price = sup_prices.get((supplier.id, mat.id), D(str(random.randint(200, 1500))))
                item = PurchaseOrderItem.objects.create(
                    purchase_order=po,
                    material=mat,
                    quantity=D(qty),
                    unit_price=price,
                    received_qty=D(qty) if status == "RECEIVED" else None,
                )
                total += D(qty) * price

            po.total_amount = total
            po.save(update_fields=["total_amount"])

    po_count = PurchaseOrder.objects.count()
    print(f"   Created purchase orders — total: {po_count}")
else:
    print(f"   Already have {PurchaseOrder.objects.count()} POs — skipping")

# ══════════════════════════════════════════════════════════════════════════════
# 5. CREATE PRODUCTION BATCHES (12-month history)
# ══════════════════════════════════════════════════════════════════════════════
print("\n[5] Creating production batches...")

if ProductionBatch.objects.count() < 15:
    products = list(Product.objects.all())

    BATCH_PLAN = [
        # (days_ago, product_partial, planned_qty, stage)
        (330, "Turmeric",    500, "COMPLETED"),
        (320, "Coriander",   400, "COMPLETED"),
        (310, "Chilli",      350, "COMPLETED"),
        (300, "Curry",       600, "COMPLETED"),
        (275, "Cumin",       300, "COMPLETED"),
        (260, "Black Pepper",250, "COMPLETED"),
        (245, "Cardamom",    180, "COMPLETED"),
        (230, "Cinnamon",    220, "COMPLETED"),
        (210, "Turmeric",    550, "COMPLETED"),
        (195, "Garam",       280, "COMPLETED"),
        (180, "Mustard",     320, "COMPLETED"),
        (165, "Fenugreek",   290, "COMPLETED"),
        (150, "Curry",       650, "COMPLETED"),
        (135, "Chilli",      400, "COMPLETED"),
        (120, "Turmeric",    600, "COMPLETED"),
        (105, "Coriander",   450, "COMPLETED"),
        ( 90, "Black Pepper",270, "COMPLETED"),
        ( 75, "Cardamom",    200, "COMPLETED"),
        ( 60, "Curry",       700, "COMPLETED"),
        ( 45, "Cumin",       350, "COMPLETED"),
        ( 30, "Turmeric",    580, "COMPLETED"),
        ( 20, "Garam",       310, "COMPLETED"),
        ( 14, "Cinnamon",    240, "QUALITY_CHECK"),
        (  7, "Chilli",      380, "PACKAGING"),
        (  2, "Curry",       500, "MIXING"),
    ]

    with transaction.atomic():
        for dago, prod_name, qty, stage in BATCH_PLAN:
            product = Product.objects.filter(name__icontains=prod_name).first()
            if not product:
                continue
            actual = int(qty * random.uniform(0.92, 1.0)) if stage == "COMPLETED" else None
            started = timezone.now() - timedelta(days=dago)
            completed = started + timedelta(hours=random.randint(4, 12)) if stage == "COMPLETED" else None

            batch = ProductionBatch.objects.create(
                product=product,
                planned_qty=D(qty),
                actual_qty=D(actual) if actual else None,
                stage=stage,
                notes=f"Production run — {(today() - timedelta(days=dago)).strftime('%B %Y')}",
                started_at=started,
                completed_at=completed,
                created_by=staff_user,
            )

            if stage == "COMPLETED":
                QualityCheck.objects.get_or_create(
                    batch=batch,
                    defaults=dict(
                        inspector=staff_user,
                        result="PASS",
                        color_grade=random.choice(["A","A","B"]),
                        aroma_grade=random.choice(["A","B","B"]),
                        texture_grade=random.choice(["A","A","B"]),
                        moisture_pct=D(str(round(random.uniform(8.0, 12.5), 1))),
                        foreign_matter=False,
                        notes="Passed standard quality inspection.",
                    )
                )

    print(f"   Created batches — total: {ProductionBatch.objects.count()}")
else:
    print(f"   Already have {ProductionBatch.objects.count()} batches — skipping")

# ══════════════════════════════════════════════════════════════════════════════
# 6. CREATE RAW MATERIAL MOVEMENTS (receipt history for received POs)
# ══════════════════════════════════════════════════════════════════════════════
print("\n[6] Creating material movements for received POs...")

existing_po_reasons = set(
    RawMaterialMovement.objects.filter(reason__startswith="Purchase Order")
    .values_list("reason", flat=True)
)

with transaction.atomic():
    created = 0
    for po in PurchaseOrder.objects.filter(status="RECEIVED").prefetch_related("items__material"):
        for item in po.items.all():
            if item.received_qty and item.received_qty > 0:
                reason = f"Purchase Order #{po.pk} — {po.supplier.name}"
                if reason not in existing_po_reasons:
                    RawMaterialMovement.objects.create(
                        material=item.material,
                        movement_type="IN",
                        quantity=item.received_qty,
                        date=po.actual_delivery or po.order_date,
                        reason=reason,
                        recorded_by=admin_user,
                    )
                    created += 1

print(f"   Created {created} material movement records")

# ══════════════════════════════════════════════════════════════════════════════
# 7. SEED PREDICTION ACTUALS (so accuracy tab has data)
# ══════════════════════════════════════════════════════════════════════════════
print("\n[7] Seeding prediction actuals...")

from apps.predictions.models import DemandPrediction

updated = 0
with transaction.atomic():
    for pred in DemandPrediction.objects.filter(actual_qty__isnull=True):
        if pred.year < today().year or (pred.year == today().year and pred.month < today().month):
            # Set actual = predicted × noise factor (simulates real outcome)
            noise = random.uniform(0.75, 1.25)
            pred.actual_qty = D(str(round(float(pred.predicted_qty) * noise, 2)))
            pred.save(update_fields=["actual_qty"])
            updated += 1

print(f"   Updated {updated} prediction actuals")

# ══════════════════════════════════════════════════════════════════════════════
# SUMMARY
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "=" * 60)
rev_total = Order.objects.filter(status="FULFILLED").aggregate(r=Sum("total_amount"))["r"] or 0
print(f"  Total fulfilled revenue : LKR {float(rev_total):>15,.2f}")
print(f"  Orders                  : {Order.objects.count():>6}")
print(f"  Products                : {Product.objects.count():>6}")
print(f"  Raw Materials           : {RawMaterial.objects.count():>6}")
print(f"  Suppliers               : {Supplier.objects.count():>6}")
print(f"  Purchase Orders         : {PurchaseOrder.objects.count():>6}")
print(f"  Production Batches      : {ProductionBatch.objects.count():>6}")
print(f"  Predictions with actual : {DemandPrediction.objects.exclude(actual_qty__isnull=True).count():>6}")
print("=" * 60)
print("\nDone!")
