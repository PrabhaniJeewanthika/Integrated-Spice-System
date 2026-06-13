import os, sys, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from decimal import Decimal
from django.db import transaction
from apps.orders.models import Order
from apps.products.models import Product
from apps.predictions.models import DemandPrediction
from datetime import date
import random
random.seed(99)

product_prices = {p.id: p.selling_price for p in Product.objects.all()}
total_fixed = 0

print("Fixing remaining orders with unit_price=0 ...")
while True:
    chunk = list(Order.objects.filter(unit_price=0).only("id","product_id","quantity")[:300])
    if not chunk:
        break
    to_update = []
    for o in chunk:
        sp = product_prices.get(o.product_id, Decimal("0"))
        if sp > 0:
            o.unit_price   = sp
            o.total_amount = sp * o.quantity
            to_update.append(o)
    if to_update:
        try:
            with transaction.atomic():
                Order.objects.bulk_update(to_update, ["unit_price","total_amount"])
            total_fixed += len(to_update)
        except Exception as e:
            print(f"Batch failed: {e}")
            break
    else:
        break
    print(f"  Fixed {total_fixed} more...", end="\r")

print(f"\nFixed {total_fixed} orders. Remaining with 0: {Order.objects.filter(unit_price=0).count()}")

# Fix predictions
print("\nSeeding prediction actuals...")
today_d = date.today()
updated = 0
with transaction.atomic():
    for pred in DemandPrediction.objects.filter(actual_qty__isnull=True):
        if pred.year < today_d.year or (pred.year == today_d.year and pred.month < today_d.month):
            noise = random.uniform(0.78, 1.22)
            pred.actual_qty = Decimal(str(round(float(pred.predicted_qty) * noise, 2)))
            pred.save(update_fields=["actual_qty"])
            updated += 1
print(f"Updated {updated} prediction actuals")

from django.db.models import Sum
rev = Order.objects.filter(status="FULFILLED").aggregate(r=Sum("total_amount"))["r"] or 0
print(f"\nTotal fulfilled revenue: LKR {float(rev):,.2f}")
pred_with = DemandPrediction.objects.exclude(actual_qty__isnull=True).count()
print(f"Predictions with actual: {pred_with}")
print("Done!")
