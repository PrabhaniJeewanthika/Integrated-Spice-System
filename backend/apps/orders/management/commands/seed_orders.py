"""
Management command: seed_orders

Loads 24 months of realistic order history for all 17 Paradise Spices
products (P001–P017). Seasonal patterns reflect the Sri Lankan retail market.

Total records: ~10,000+ orders across 17 products x 24 months.
"""

import random
from datetime import date

from django.core.management.base import BaseCommand  # type: ignore

from apps.orders.models import Order
from apps.products.models import Product


CUSTOMERS = [
    ("Nalaka Supermart Colombo",    "+94112345678"),
    ("Ravi Groceries Kandy",        "+94773456789"),
    ("Saman Stores Galle",          "+94724567890"),
    ("Priya Retail Negombo",        "+94715678901"),
    ("Suresh Trading Co.",          "+94706789012"),
    ("Amali Wholesalers Matara",    "+94767890123"),
    ("Gayan Distributors Kurunegala","94758901234"),
    ("Dilshan Mart Colombo 07",     "+94749012345"),
    ("Nirosha Grocery Jaffna",      "+94730123456"),
    ("Chaminda Bulk Traders",       "+94721234567"),
    ("Thisari Food Supplies",       "+94712345678"),
    ("Kasun Supermart Badulla",     "+94703456789"),
    ("Anoma Retail Ratnapura",      "+94694567890"),
    ("Buddhika Stores Polonnaruwa", "+94685678901"),
    ("Sanduni Wholesale Anuradhapura","+94676789012"),
    ("Lasith Trading Trincomalee",  "+94667890123"),
    ("Hiruni Exports Colombo",      "+94658901234"),
    ("Roshan Dist. Nuwara Eliya",   "+94649012345"),
    ("Malsha Supercentre Hambantota","+94630123456"),
    ("Isuri Food Mart Kalutara",    "+94621234567"),
    ("Dhammika Stores Kegalle",     "+94612345678"),
    ("Samanthi Retail Puttalam",    "+94603456789"),
    ("Ruwan Wholesale Ampara",      "+94594567890"),
    ("Kumari Grocery Vavuniya",     "+94585678901"),
]

# Monthly seasonal multipliers (index 0 = January)
SEASON = [
    1.15,  # Jan  — post-New Year stock-up
    0.80,  # Feb  — slowest month
    0.90,  # Mar
    1.45,  # Apr  — Sinhala/Tamil New Year PEAK
    1.10,  # May
    0.95,  # Jun
    1.00,  # Jul
    1.15,  # Aug  — Esala Perahera
    0.92,  # Sep
    1.05,  # Oct
    1.25,  # Nov  — Deepavali
    1.40,  # Dec  — Christmas / New Year PEAK
]

# Product-specific seasonal adjustments (multiplied on top of SEASON)
# Based on Sri Lankan cooking culture patterns
PRODUCT_SEASON = {
    "Chilli Powder":         [1.0, 1.0, 1.0, 1.5, 1.1, 1.0, 1.0, 1.1, 0.95, 1.0, 1.3, 1.4],
    "Roasted Chilli Powder": [1.0, 1.0, 1.0, 1.5, 1.1, 1.0, 1.0, 1.1, 0.95, 1.0, 1.3, 1.4],
    "Chilli Flakes":         [1.0, 0.9, 0.95, 1.35, 1.05, 0.95, 1.0, 1.05, 0.9, 1.0, 1.2, 1.3],
    "Curry Powder":          [1.1, 0.85, 0.9, 1.45, 1.1, 0.95, 1.0, 1.15, 0.9, 1.05, 1.25, 1.4],
    "Roasted Curry Powder":  [1.1, 0.85, 0.9, 1.45, 1.1, 0.95, 1.0, 1.15, 0.9, 1.05, 1.25, 1.4],
    "Meat Curry Powder":     [1.0, 0.85, 0.9, 1.4, 1.05, 0.95, 1.05, 1.1, 0.9, 1.05, 1.2, 1.35],
    "Turmeric Powder":       [1.2, 0.8, 0.95, 1.5, 1.05, 0.9, 1.0, 1.1, 0.9, 1.0, 1.25, 1.3],
    "Black Pepper Powder":   [1.0, 0.82, 0.92, 1.35, 1.05, 0.95, 1.0, 1.15, 0.92, 1.1, 1.2, 1.45],
    "Coriander":             [1.05, 0.85, 0.92, 1.4, 1.05, 0.95, 1.0, 1.1, 0.9, 1.0, 1.2, 1.35],
    "Cumin":                 [1.05, 0.85, 0.92, 1.4, 1.05, 0.95, 1.0, 1.1, 0.9, 1.0, 1.2, 1.35],
    "Fennel":                [1.0, 0.85, 0.9, 1.3, 1.0, 0.92, 0.98, 1.05, 0.88, 1.0, 1.15, 1.3],
    "Cinnamon":              [1.0, 0.8, 0.9, 1.3, 1.0, 0.9, 0.95, 1.0, 0.88, 1.0, 1.2, 1.5],
    "Cloves":                [1.0, 0.8, 0.9, 1.35, 1.0, 0.9, 0.95, 1.0, 0.88, 1.0, 1.25, 1.5],
    "Cardamom":              [1.05, 0.78, 0.88, 1.3, 1.0, 0.9, 0.98, 1.05, 0.88, 1.0, 1.3, 1.55],
    "Mustard Seeds":         [1.0, 0.85, 0.9, 1.3, 1.05, 0.95, 1.0, 1.05, 0.9, 1.0, 1.15, 1.3],
    "Tamarind Mix":          [1.0, 0.85, 0.92, 1.35, 1.1, 1.0, 1.0, 1.1, 0.95, 1.0, 1.2, 1.35],
    "Curry Leaves Powder":   [1.1, 0.82, 0.9, 1.4, 1.05, 0.95, 1.0, 1.1, 0.9, 1.0, 1.2, 1.3],
}

# Base monthly volumes per product (units of 100g packets, approximate retail demand)
BASE_VOLUMES = {
    "Curry Powder":          520,   # most popular Sri Lankan blend
    "Chilli Powder":         480,
    "Turmeric Powder":       420,
    "Roasted Curry Powder":  380,
    "Meat Curry Powder":     320,
    "Black Pepper Powder":   280,
    "Roasted Chilli Powder": 260,
    "Chilli Flakes":         200,
    "Coriander":             180,
    "Cumin":                 160,
    "Mustard Seeds":         150,
    "Fennel":                130,
    "Curry Leaves Powder":   120,
    "Tamarind Mix":          110,
    "Cardamom":               80,   # expensive — lower volume
    "Cinnamon":               75,
    "Cloves":                 70,
}


def subtract_months(year, month, n):
    total = year * 12 + month - 1 - n
    return total // 12, total % 12 + 1


class Command(BaseCommand):
    help = "Seed 24 months of order history for all 17 Paradise Spices products"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true")
        parser.add_argument("--months", type=int, default=24)

    def handle(self, *args, **options):
        if options["clear"]:
            Order.objects.all().delete()  # type: ignore
            self.stdout.write("  Cleared existing orders.")

        months_back = options["months"]
        today = date.today()
        products = {p.name: p for p in Product.objects.all()}  # type: ignore

        missing = [n for n in BASE_VOLUMES if n not in products]
        if missing:
            self.stdout.write(self.style.WARNING(  # type: ignore
                f"  Missing products (run seed_inventory first): {missing}"
            ))

        random.seed(42)
        created = 0

        for prod_name, base_vol in BASE_VOLUMES.items():
            prod = products.get(prod_name)
            if not prod:
                continue

            boost = PRODUCT_SEASON.get(prod_name, [1.0] * 12)

            for months_ago in range(months_back, -1, -1):
                y, m = subtract_months(today.year, today.month, months_ago)
                seasonal = SEASON[m - 1] * boost[m - 1]
                vol = base_vol * seasonal

                # 20–35 orders per month per product → ~10,000+ total records
                num_orders = random.randint(20, 35)
                share = vol / num_orders

                for _ in range(num_orders):
                    customer, phone = random.choice(CUSTOMERS)
                    qty = round(random.uniform(share * 0.55, share * 1.45), 2)
                    qty = max(qty, 1.0)
                    day = random.randint(1, 28)

                    if months_ago > 3:
                        status = random.choice(
                            ["FULFILLED", "FULFILLED", "FULFILLED", "CONFIRMED"]
                        )
                    else:
                        status = random.choice(["FULFILLED", "CONFIRMED", "PENDING"])

                    unit_price = prod.selling_price if prod.selling_price else random.randint(450, 1500)

                    Order.objects.create(  # type: ignore
                        customer_name=customer,
                        customer_phone=phone,
                        product=prod,
                        quantity=qty,
                        unit_price=unit_price,
                        status=status,
                        order_date=date(y, m, day),
                    )
                    created += 1

        self.stdout.write(self.style.SUCCESS(  # type: ignore
            f"Order seed complete: {created:,} orders created "
            f"({len(BASE_VOLUMES)} products x {months_back} months)."
        ))
