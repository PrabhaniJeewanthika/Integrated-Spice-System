"""
Management command: seed_suppliers

Creates 5 realistic Sri Lankan spice suppliers with per-material pricing
so the Sprint 4 ranking algorithm has meaningful data to compare.
"""

from django.core.management.base import BaseCommand
from apps.suppliers.models import Supplier, SupplierMaterialPrice, Availability
from apps.raw_materials.models import RawMaterial

SUPPLIERS = [
    {
        "name": "Lanka Spice Traders",
        "phone": "+94711234567",
        "email": "orders@lankaspice.lk",
        "address": "Colombo 07, Sri Lanka",
        "reliability_score": 9.2,
        "notes": "Primary supplier — consistent quality, fast delivery",
    },
    {
        "name": "Ceylon Agro Exports",
        "phone": "+94722345678",
        "email": "sales@ceylonagro.lk",
        "address": "Kandy, Sri Lanka",
        "reliability_score": 8.5,
        "notes": "Competitive pricing, occasional 2-day delay",
    },
    {
        "name": "Spice Garden Direct",
        "phone": "+94733456789",
        "email": "info@spicegarden.lk",
        "address": "Galle, Sri Lanka",
        "reliability_score": 7.8,
        "notes": "Best prices; lead time slightly longer",
    },
    {
        "name": "Matale Spice Hub",
        "phone": "+94744567890",
        "email": "hub@matalespice.lk",
        "address": "Matale, Sri Lanka",
        "reliability_score": 6.5,
        "notes": "New supplier under evaluation",
    },
    {
        "name": "Southern Spice Co.",
        "phone": "+94755678901",
        "email": "contact@southernspice.lk",
        "address": "Galle, Sri Lanka",
        "reliability_score": 8.0,
        "notes": "Specialises in pepper, cardamom, and cinnamon",
    },
]

# (supplier_index, material_name, unit_price, availability, lead_time_days)
PRICES = [
    # Lanka Spice Traders — premium pricing, fast delivery, most materials
    (0, "Chilli Powder",   850, "IN_STOCK",  2),
    (0, "Turmeric Powder", 920, "IN_STOCK",  2),
    (0, "Coriander Seeds", 380, "IN_STOCK",  2),
    (0, "Cumin Seeds",     520, "IN_STOCK",  2),
    (0, "Black Pepper",   2800, "LIMITED",   3),
    (0, "Cardamom",       4200, "LIMITED",   3),
    (0, "Salt",             75, "IN_STOCK",  1),
    (0, "Packaging Bags",   12, "IN_STOCK",  1),
    # Ceylon Agro Exports — mid-range
    (1, "Chilli Powder",   790, "IN_STOCK",  4),
    (1, "Turmeric Powder", 860, "IN_STOCK",  4),
    (1, "Coriander Seeds", 355, "IN_STOCK",  4),
    (1, "Cumin Seeds",     490, "IN_STOCK",  4),
    (1, "Black Pepper",   2650, "IN_STOCK",  5),
    (1, "Cinnamon Sticks", 950, "IN_STOCK",  4),
    (1, "Salt",             70, "IN_STOCK",  2),
    (1, "Glass Jars",       45, "IN_STOCK",  3),
    # Spice Garden Direct — cheapest but slower
    (2, "Chilli Powder",   720, "IN_STOCK",  7),
    (2, "Turmeric Powder", 800, "IN_STOCK",  7),
    (2, "Coriander Seeds", 320, "IN_STOCK",  7),
    (2, "Cumin Seeds",     460, "IN_STOCK",  7),
    (2, "Salt",             65, "IN_STOCK",  5),
    (2, "Packaging Bags",   10, "IN_STOCK",  5),
    (2, "Glass Jars",       40, "IN_STOCK",  6),
    # Matale Spice Hub — limited stock, long lead
    (3, "Chilli Powder",   760, "LIMITED",  10),
    (3, "Turmeric Powder", 830, "LIMITED",  10),
    (3, "Coriander Seeds", 340, "OUT_OF_STOCK", 14),
    # Southern Spice Co — specialist in pepper/cardamom/cinnamon
    (4, "Black Pepper",   2500, "IN_STOCK",  4),
    (4, "Cardamom",       3900, "IN_STOCK",  4),
    (4, "Cinnamon Sticks", 890, "IN_STOCK",  3),
    (4, "Cumin Seeds",     480, "IN_STOCK",  4),
]


class Command(BaseCommand):
    help = "Seed demo supplier data with per-material pricing"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true")

    def handle(self, *args, **options):
        if options["clear"]:
            SupplierMaterialPrice.objects.all().delete()
            Supplier.objects.all().delete()
            self.stdout.write("Cleared existing supplier data.")

        suppliers = []
        for data in SUPPLIERS:
            sup, created = Supplier.objects.get_or_create(
                name=data["name"], defaults=data
            )
            if created:
                self.stdout.write(f"  Created supplier: {sup.name}")
            suppliers.append(sup)

        materials = {m.name: m for m in RawMaterial.objects.all()}
        for sup_idx, mat_name, price, avail, lead in PRICES:
            mat = materials.get(mat_name)
            if not mat:
                continue
            SupplierMaterialPrice.objects.get_or_create(
                supplier=suppliers[sup_idx],
                material=mat,
                defaults={
                    "unit_price": price,
                    "availability": avail,
                    "lead_time_days": lead,
                },
            )

        self.stdout.write(self.style.SUCCESS("Supplier seed complete."))
