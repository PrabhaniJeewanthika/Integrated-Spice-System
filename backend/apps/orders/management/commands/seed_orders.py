"""
Management command: seed_orders

Creates 12 months of realistic order history (June 2025 – May 2026)
for all 4 products so the demand prediction algorithm has enough data.
Quantities follow a seasonal pattern (higher Oct–Dec festive season).
"""

import random
from datetime import date
from django.core.management.base import BaseCommand
from apps.orders.models import Order
from apps.products.models import Product

CUSTOMERS = [
    ("Nalaka Supermart", "+94112345678"),
    ("Ravi Groceries", "+94123456789"),
    ("Saman Stores", "+94134567890"),
    ("Priya Retail", "+94145678901"),
    ("Suresh Trading", "+94156789012"),
    ("Amali Wholesalers", "+94167890123"),
    ("Gayan Distributors", "+94178901234"),
    ("Dilshan Mart", "+94189012345"),
]

# Monthly demand multipliers (index 0 = January)
SEASON = [0.85, 0.80, 0.90, 0.95, 1.00, 1.05, 1.10, 1.05, 1.00, 1.15, 1.25, 1.20]

# Base monthly order volumes per product (units)
BASE_VOLUMES = {
    "Spice Mix — Curry Powder": 180,
    "Spice Mix — Chilli Blend": 140,
    "Whole Spice Pack": 65,
    "Turmeric Powder (retail)": 110,
}


def subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


class Command(BaseCommand):
    help = "Seed 12 months of historical order data for demand prediction"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true")

    def handle(self, *args, **options):
        if options["clear"]:
            Order.objects.all().delete()
            self.stdout.write("Cleared existing orders.")

        today = date.today()
        products = {p.name: p for p in Product.objects.all()}

        random.seed(42)
        created = 0

        for prod_name, base_vol in BASE_VOLUMES.items():
            prod = products.get(prod_name)
            if not prod:
                self.stdout.write(f"  Warning: product '{prod_name}' not found, skipping.")
                continue

            for months_ago in range(12, 0, -1):
                y, m = subtract_months(today.year, today.month, months_ago)
                vol = base_vol * SEASON[m - 1]

                # Generate 5–12 individual orders that month summing to ~vol
                num_orders = random.randint(5, 12)
                for _ in range(num_orders):
                    cust_name, cust_phone = random.choice(CUSTOMERS)
                    qty = round(random.uniform(vol / num_orders * 0.6, vol / num_orders * 1.4), 2)
                    day = random.randint(1, 28)
                    Order.objects.create(
                        customer_name=cust_name,
                        customer_phone=cust_phone,
                        product=prod,
                        quantity=qty,
                        status=random.choice(["CONFIRMED", "FULFILLED", "FULFILLED"]),
                        order_date=date(y, m, day),
                    )
                    created += 1

        self.stdout.write(self.style.SUCCESS(f"Order seed complete: {created} orders created."))
