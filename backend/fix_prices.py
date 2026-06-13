"""
Fix order prices in small batches + seed purchase orders + production batches.
Run: python fix_prices.py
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
from django.contrib.auth import get_user_model

from apps.orders.models import Order
from apps.products.models import Product
from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.purchases.models import PurchaseOrder, PurchaseOrderItem
from apps.production.models import ProductionBatch, QualityCheck

random.seed(42)
User = get_user_model()
admin_user = User.objects.filter(is_superuser=True).first()
staff_user  = User.objects.filter(username="staff").first() or admin_user

def D(x): return Decimal(str(x))
def today(): return date.today()
def days_ago(n): return today() - timedelta(days=n)

print("=== Fix prices + seed ===")

# ── 1. Fix order prices in batches of 200 ─────────────────────────────────
print("\n[1] Fixing order unit_price and total_amount...")
product_prices = {p.id: (p.selling_price, p.cost_price) for p in Product.objects.all()}
batch_size = 200
fixed = 0

orders_qs = Order.objects.filter(unit_price=0).only("id","product_id","quantity")
total_zero = orders_qs.count()
print(f"    Orders with unit_price=0: {total_zero}")

for start in range(0, total_zero, batch_size):
    chunk = list(orders_qs[start : start + batch_size])
    if not chunk:
        break
    to_update = []
    for o in chunk:
        sp, cp = product_prices.get(o.product_id, (Decimal("0"), Decimal("0")))
        if sp > 0:
            o.unit_price   = sp
            o.total_amount = sp * o.quantity
            to_update.append(o)
    if to_update:
        try:
            with transaction.atomic():
                Order.objects.bulk_update(to_update, ["unit_price","total_amount"])
            fixed += len(to_update)
        except Exception as e:
            print(f"    Batch {start}-{start+batch_size} failed: {e}")
            break
    print(f"    Fixed {fixed} / ~{total_zero} orders...", end="\r")

print(f"\n    Done — fixed {fixed} orders")

# ── 2. Update product stock ────────────────────────────────────────────────
print("\n[2] Updating product stock...")
PRODUCT_STOCK = {
    "Black Pepper": 120, "Cardamom": 45,  "Chilli Flakes": 88,
    "Chilli Powder":155, "Cinnamon": 62,  "Cloves": 38,
    "Coriander":    210, "Cumin":    175, "Curry":  290,
    "Fenugreek":     95, "Garam":     78, "Mixed":   55,
    "Mustard":      130, "Nutmeg":    42, "Turmeric":320,
}
with transaction.atomic():
    for name, stock in PRODUCT_STOCK.items():
        Product.objects.filter(name__icontains=name).update(current_stock=D(stock))
print("    Done")

# ── 3. Update raw material stock ───────────────────────────────────────────
print("\n[3] Updating raw material stock...")
RM_STOCK = {
    "Cardamom":140, "Cardboard":450, "Cinnamon":280, "Coriander":780,
    "Cumin":640,   "Black Pepper":350, "Cloves":310, "Curry Leaves":320,
    "Ginger":190,  "Fenugreek":420,  "Mustard":510,  "Nutmeg":85,
    "Packaging":600,"Turmeric":890,   "Chilli":470,   "White Pepper":160,
}
with transaction.atomic():
    for name, stock in RM_STOCK.items():
        RawMaterial.objects.filter(name__icontains=name.split()[0]).update(current_stock=D(stock))
print("    Done")

# ── 4. Create purchase orders ──────────────────────────────────────────────
print("\n[4] Creating purchase orders...")
if PurchaseOrder.objects.count() < 10:
    suppliers  = list(Supplier.objects.filter(is_active=True))
    sup_prices = {
        (sp.supplier_id, sp.material_id): float(sp.unit_price)
        for sp in SupplierMaterialPrice.objects.all()
    }

    PO_PLAN = [
        (330, "RECEIVED",  [("Coriander",200),("Cumin",150),("Turmeric",300)]),
        (300, "RECEIVED",  [("Black Pepper",100),("Cloves",50),("Cardamom",40)]),
        (270, "RECEIVED",  [("Cinnamon",120),("Fenugreek",200),("Mustard",180)]),
        (240, "RECEIVED",  [("Turmeric",400),("Chilli",250),("Ginger",100)]),
        (210, "RECEIVED",  [("Coriander",220),("Cumin",160),("Cardboard",500)]),
        (180, "RECEIVED",  [("Black Pepper",90),("Nutmeg",60),("Cloves",45)]),
        (150, "RECEIVED",  [("Cardamom",35),("Cinnamon",100),("Turmeric",350)]),
        (120, "RECEIVED",  [("Fenugreek",180),("Mustard",200),("Cumin",140)]),
        ( 90, "RECEIVED",  [("Packaging",800),("Coriander",250),("Chilli",200)]),
        ( 60, "RECEIVED",  [("Turmeric",500),("Black Pepper",110),("Ginger",80)]),
        ( 30, "CONFIRMED", [("Coriander",300),("Cumin",200),("Cardamom",50)]),
        ( 10, "SENT",      [("Turmeric",400),("Packaging",600),("Cloves",60)]),
        (  2, "DRAFT",     [("Fenugreek",150),("Mustard",180)]),
    ]

    with transaction.atomic():
        for dago, status, items_def in PO_PLAN:
            supplier = random.choice(suppliers)
            order_dt = days_ago(dago + random.randint(0,7))
            exp_dt   = order_dt + timedelta(days=random.randint(5,15))
            act_dt   = exp_dt + timedelta(days=random.randint(-2,5)) if status == "RECEIVED" else None

            po = PurchaseOrder.objects.create(
                supplier=supplier, status=status,
                order_date=order_dt, expected_delivery=exp_dt,
                actual_delivery=act_dt,
                notes=f"Monthly restock — {order_dt.strftime('%B %Y')}",
                created_by=admin_user,
            )
            total = D("0")
            for mat_name, qty in items_def:
                mat = RawMaterial.objects.filter(name__icontains=mat_name.split()[0]).first()
                if not mat: continue
                price_float = sup_prices.get((supplier.id, mat.id), random.uniform(200, 1200))
                price = D(str(round(price_float, 2)))
                PurchaseOrderItem.objects.create(
                    purchase_order=po, material=mat,
                    quantity=D(qty), unit_price=price,
                    received_qty=D(qty) if status=="RECEIVED" else None,
                )
                total += D(qty) * price
            po.total_amount = total
            po.save(update_fields=["total_amount"])

    print(f"    Created — total POs: {PurchaseOrder.objects.count()}")
else:
    print(f"    Already have {PurchaseOrder.objects.count()} POs")

# ── 5. Create production batches ───────────────────────────────────────────
print("\n[5] Creating production batches...")
if ProductionBatch.objects.count() < 15:
    BATCHES = [
        (330,"Turmeric",500,"COMPLETED"),(310,"Coriander",400,"COMPLETED"),
        (290,"Chilli",350,"COMPLETED"),  (270,"Curry",600,"COMPLETED"),
        (250,"Cumin",300,"COMPLETED"),   (230,"Black Pepper",250,"COMPLETED"),
        (210,"Cardamom",180,"COMPLETED"),(190,"Cinnamon",220,"COMPLETED"),
        (170,"Turmeric",550,"COMPLETED"),(150,"Garam",280,"COMPLETED"),
        (130,"Mustard",320,"COMPLETED"), (110,"Fenugreek",290,"COMPLETED"),
        ( 90,"Curry",650,"COMPLETED"),   ( 70,"Chilli",400,"COMPLETED"),
        ( 50,"Turmeric",600,"COMPLETED"),( 35,"Coriander",450,"COMPLETED"),
        ( 20,"Black Pepper",270,"COMPLETED"),( 14,"Cardamom",200,"COMPLETED"),
        (  7,"Curry",700,"COMPLETED"),   (  5,"Cumin",350,"QUALITY_CHECK"),
        (  3,"Cinnamon",240,"PACKAGING"),(  1,"Chilli",380,"MIXING"),
    ]
    with transaction.atomic():
        for dago, prod_name, qty, stage in BATCHES:
            product = Product.objects.filter(name__icontains=prod_name).first()
            if not product: continue
            actual  = int(qty * random.uniform(0.92, 1.0)) if stage=="COMPLETED" else None
            started = timezone.now() - timedelta(days=dago)
            completed_at = started + timedelta(hours=random.randint(4,12)) if stage=="COMPLETED" else None
            batch = ProductionBatch.objects.create(
                product=product, planned_qty=D(qty),
                actual_qty=D(actual) if actual else None,
                stage=stage,
                notes=f"Run — {days_ago(dago).strftime('%B %Y')}",
                started_at=started, completed_at=completed_at,
                created_by=staff_user,
            )
            if stage == "COMPLETED" and not hasattr(batch, "quality_check"):
                try:
                    QualityCheck.objects.create(
                        batch=batch, inspector=staff_user, result="PASS",
                        color_grade=random.choice(["A","A","B"]),
                        aroma_grade=random.choice(["A","B","B"]),
                        texture_grade=random.choice(["A","A","B"]),
                        moisture_pct=D(str(round(random.uniform(8.0, 12.5), 1))),
                        foreign_matter=False,
                        notes="Passed quality inspection.",
                    )
                except Exception: pass

    print(f"    Created — total batches: {ProductionBatch.objects.count()}")
else:
    print(f"    Already have {ProductionBatch.objects.count()} batches")

# ── 6. Seed prediction actuals ─────────────────────────────────────────────
print("\n[6] Seeding prediction actuals...")
from apps.predictions.models import DemandPrediction
updated = 0
today_d = today()
with transaction.atomic():
    for pred in DemandPrediction.objects.filter(actual_qty__isnull=True):
        if pred.year < today_d.year or (pred.year == today_d.year and pred.month < today_d.month):
            noise = random.uniform(0.78, 1.22)
            pred.actual_qty = D(str(round(float(pred.predicted_qty) * noise, 2)))
            pred.save(update_fields=["actual_qty"])
            updated += 1
print(f"    Updated {updated} prediction actuals")

# ── Summary ────────────────────────────────────────────────────────────────
from django.db.models import Sum
print("\n" + "="*50)
rev = Order.objects.filter(status="FULFILLED").aggregate(
    r=Sum("total_amount"))["r"] or 0
print(f"  Fulfilled revenue  : LKR {float(rev):>15,.2f}")
print(f"  Total orders       : {Order.objects.count()}")
print(f"  Purchase orders    : {PurchaseOrder.objects.count()}")
print(f"  Production batches : {ProductionBatch.objects.count()}")
print(f"  Predictions w/ actual: {DemandPrediction.objects.exclude(actual_qty__isnull=True).count()}")
print("="*50)
print("Done!")
