"""
Management command: seed_suppliers

Creates 5 real Sri Lankan spice suppliers with pricing for all 12
raw materials used in the Paradise Spices P001-P017 product catalog.
Prices are in LKR per kg (market rates 2025/26).
"""

from django.core.management.base import BaseCommand
from apps.suppliers.models import Supplier, SupplierMaterialPrice
from apps.raw_materials.models import RawMaterial


SUPPLIERS = [
    {
        "name": "Lanka Spice Exports",
        "phone": "+94711234567",
        "email": "orders@lankaspiceexports.lk",
        "address": "No. 45, Galle Road, Colombo 06",
        "reliability_score": "9.1",
        "notes": "Primary supplier — ISO certified, grade-A quality, 2-day SLA",
    },
    {
        "name": "Ceylon Agro Solutions",
        "phone": "+94722345678",
        "email": "sales@ceylonagro.lk",
        "address": "12 Temple Street, Kandy",
        "reliability_score": "8.6",
        "notes": "Strong on coriander, cumin, fennel; bulk discounts available",
    },
    {
        "name": "Matale Spice Hub",
        "phone": "+94733456789",
        "email": "hub@matalespice.lk",
        "address": "Naula Road, Matale",
        "reliability_score": "8.0",
        "notes": "Farm-direct sourcing; best price on fennel and mustard",
    },
    {
        "name": "Southern Spice Traders",
        "phone": "+94744567890",
        "email": "trade@southernspice.lk",
        "address": "Main Street, Galle",
        "reliability_score": "7.8",
        "notes": "Good volume capability; specialises in cloves, cardamom, cinnamon",
    },
    {
        "name": "Kandy Agro Suppliers",
        "phone": "+94755678901",
        "email": "info@kandyagro.lk",
        "address": "Peradeniya Road, Kandy",
        "reliability_score": "7.2",
        "notes": "Under evaluation — competitive pricing on chillies and turmeric",
    },
]

# (supplier_idx, material_name, unit_price_LKR/kg, availability, lead_days)
PRICES = [
    # ── Lanka Spice Exports ── premium, fast
    (0, "Dried Red Chillies",  1450, "IN_STOCK",     2),
    (0, "Coriander Seeds",      480, "IN_STOCK",     2),
    (0, "Cumin Seeds",          620, "IN_STOCK",     2),
    (0, "Fennel Seeds",         810, "IN_STOCK",     2),
    (0, "Mustard Seeds",        390, "IN_STOCK",     2),
    (0, "Dried Turmeric",       720, "IN_STOCK",     2),
    (0, "Dried Black Pepper",  3200, "IN_STOCK",     2),
    (0, "Cinnamon",            2800, "IN_STOCK",     2),
    (0, "Dried Cloves",        4500, "LIMITED",      3),
    (0, "Cardamom Pods",       7200, "LIMITED",      3),
    (0, "Dried Curry Leaves",   580, "IN_STOCK",     2),
    (0, "Tamarind",             420, "IN_STOCK",     2),
    (0, "Salt",                  85, "IN_STOCK",     1),
    (0, "Packaging Bags",        15, "IN_STOCK",     1),

    # ── Ceylon Agro Solutions ── mid-range
    (1, "Dried Red Chillies",  1380, "IN_STOCK",     4),
    (1, "Coriander Seeds",      445, "IN_STOCK",     3),
    (1, "Cumin Seeds",          580, "IN_STOCK",     4),
    (1, "Fennel Seeds",         770, "IN_STOCK",     4),
    (1, "Mustard Seeds",        360, "IN_STOCK",     3),
    (1, "Dried Turmeric",       680, "IN_STOCK",     4),
    (1, "Dried Black Pepper",  3050, "IN_STOCK",     4),
    (1, "Cinnamon",            2650, "IN_STOCK",     4),
    (1, "Dried Cloves",        4300, "IN_STOCK",     5),
    (1, "Cardamom Pods",       6900, "IN_STOCK",     5),
    (1, "Dried Curry Leaves",   545, "IN_STOCK",     3),
    (1, "Tamarind",             395, "IN_STOCK",     3),
    (1, "Salt",                  78, "IN_STOCK",     2),
    (1, "Packaging Bags",        13, "IN_STOCK",     3),

    # ── Matale Spice Hub ── farm-direct, best on some items
    (2, "Dried Red Chillies",  1310, "IN_STOCK",     6),
    (2, "Coriander Seeds",      420, "IN_STOCK",     5),
    (2, "Cumin Seeds",          545, "IN_STOCK",     6),
    (2, "Fennel Seeds",         730, "IN_STOCK",     5),  # cheapest fennel
    (2, "Mustard Seeds",        335, "IN_STOCK",     5),  # cheapest mustard
    (2, "Dried Turmeric",       645, "IN_STOCK",     6),
    (2, "Dried Black Pepper",  2900, "LIMITED",      7),
    (2, "Cinnamon",            2500, "IN_STOCK",     6),
    (2, "Dried Curry Leaves",   510, "IN_STOCK",     5),
    (2, "Tamarind",             370, "IN_STOCK",     5),
    (2, "Salt",                  72, "IN_STOCK",     4),

    # ── Southern Spice Traders ── spice specialists
    (3, "Dried Red Chillies",  1420, "IN_STOCK",     7),
    (3, "Coriander Seeds",      455, "IN_STOCK",     6),
    (3, "Dried Black Pepper",  2980, "IN_STOCK",     5),
    (3, "Cinnamon",            2450, "IN_STOCK",     4),  # best cinnamon price
    (3, "Dried Cloves",        4150, "IN_STOCK",     4),  # best cloves price
    (3, "Cardamom Pods",       6750, "IN_STOCK",     4),  # best cardamom price
    (3, "Dried Curry Leaves",   525, "IN_STOCK",     6),
    (3, "Tamarind",             380, "IN_STOCK",     6),

    # ── Kandy Agro Suppliers ── cheapest but limited
    (4, "Dried Red Chillies",  1260, "LIMITED",     10),  # cheapest chillies
    (4, "Coriander Seeds",      405, "IN_STOCK",    10),
    (4, "Cumin Seeds",          520, "LIMITED",     12),
    (4, "Dried Turmeric",       615, "IN_STOCK",     9),  # cheapest turmeric
    (4, "Mustard Seeds",        320, "OUT_OF_STOCK", 14),
    (4, "Tamarind",             355, "IN_STOCK",    10),  # cheapest tamarind
]


class Command(BaseCommand):
    help = "Seed suppliers with pricing for all Paradise Spices raw materials"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true")

    def handle(self, *args, **options):
        if options["clear"]:
            SupplierMaterialPrice.objects.all().delete()
            Supplier.objects.all().delete()
            self.stdout.write("  Cleared existing supplier data.")

        suppliers = []
        for data in SUPPLIERS:
            sup, created = Supplier.objects.get_or_create(
                name=data["name"], defaults=data
            )
            if created:
                self.stdout.write(
                    f"  + Supplier: {sup.name} (reliability {sup.reliability_score})"
                )
            suppliers.append(sup)

        materials = {m.name: m for m in RawMaterial.objects.all()}
        price_count = 0
        skipped = []
        for sup_idx, mat_name, price, avail, lead in PRICES:
            mat = materials.get(mat_name)
            if not mat:
                skipped.append(mat_name)
                continue
            _, created = SupplierMaterialPrice.objects.get_or_create(
                supplier=suppliers[sup_idx],
                material=mat,
                defaults={"unit_price": price, "availability": avail, "lead_time_days": lead},
            )
            if created:
                price_count += 1

        if skipped:
            self.stdout.write(self.style.WARNING(
                f"  Skipped (run seed_inventory first): {set(skipped)}"
            ))

        self.stdout.write(self.style.SUCCESS(
            f"Supplier seed complete: {len(suppliers)} suppliers, {price_count} price entries."
        ))
