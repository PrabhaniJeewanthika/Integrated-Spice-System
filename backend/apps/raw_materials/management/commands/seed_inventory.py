"""
Management command: seed_inventory

Creates sample raw materials, finished products, recipes (BOM), and one
demo production batch so the Sprint 3 UI has realistic data to display.

Usage:
    python manage.py seed_inventory
    python manage.py seed_inventory --clear   # wipe existing data first
"""

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from apps.products.models import Product, Recipe
from apps.production.models import ProductionBatch


RAW_MATERIALS = [
    {"name": "Chilli Powder",    "unit": "kg",   "current_stock": 250, "reorder_level": 50},
    {"name": "Turmeric Powder",  "unit": "kg",   "current_stock": 180, "reorder_level": 40},
    {"name": "Coriander Seeds",  "unit": "kg",   "current_stock": 120, "reorder_level": 30},
    {"name": "Cumin Seeds",      "unit": "kg",   "current_stock": 90,  "reorder_level": 25},
    {"name": "Black Pepper",     "unit": "kg",   "current_stock": 15,  "reorder_level": 20},  # low stock
    {"name": "Cardamom",         "unit": "kg",   "current_stock": 8,   "reorder_level": 10},  # low stock
    {"name": "Cinnamon Sticks",  "unit": "kg",   "current_stock": 45,  "reorder_level": 15},
    {"name": "Salt",             "unit": "kg",   "current_stock": 500, "reorder_level": 100},
    {"name": "Packaging Bags",   "unit": "units", "current_stock": 2000, "reorder_level": 500},
    {"name": "Glass Jars",       "unit": "units", "current_stock": 300, "reorder_level": 100},
]

PRODUCTS = [
    {"name": "Spice Mix — Curry Powder",   "unit": "packets", "barcode": "SP-001"},
    {"name": "Spice Mix — Chilli Blend",   "unit": "packets", "barcode": "SP-002"},
    {"name": "Whole Spice Pack",           "unit": "jars",    "barcode": "SP-003"},
    {"name": "Turmeric Powder (retail)",   "unit": "packets", "barcode": "SP-004"},
]

# BOM: product_name -> [(material_name, qty_per_unit)]
RECIPES = {
    "Spice Mix — Curry Powder": [
        ("Chilli Powder",   0.1),
        ("Turmeric Powder", 0.1),
        ("Coriander Seeds", 0.15),
        ("Cumin Seeds",     0.1),
        ("Salt",            0.05),
        ("Packaging Bags",  1),
    ],
    "Spice Mix — Chilli Blend": [
        ("Chilli Powder",   0.25),
        ("Black Pepper",    0.05),
        ("Cumin Seeds",     0.05),
        ("Salt",            0.03),
        ("Packaging Bags",  1),
    ],
    "Whole Spice Pack": [
        ("Cinnamon Sticks", 0.05),
        ("Cardamom",        0.03),
        ("Black Pepper",    0.03),
        ("Glass Jars",      1),
    ],
    "Turmeric Powder (retail)": [
        ("Turmeric Powder", 0.1),
        ("Packaging Bags",  1),
    ],
}


class Command(BaseCommand):
    help = "Seed demo inventory data (raw materials, products, recipes, a sample batch)"

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete existing inventory data before seeding",
        )

    def handle(self, *args, **options):
        if options["clear"]:
            ProductionBatch.objects.all().delete()
            Recipe.objects.all().delete()
            Product.objects.all().delete()
            RawMaterialMovement.objects.all().delete()
            RawMaterial.objects.all().delete()
            self.stdout.write("Cleared existing inventory data.")

        # Raw materials
        materials = {}
        for data in RAW_MATERIALS:
            stock = data.pop("current_stock")
            reorder = data.pop("reorder_level")
            mat, created = RawMaterial.objects.get_or_create(
                name=data["name"],
                defaults={**data, "current_stock": stock, "reorder_level": reorder},
            )
            if created:
                # Record an initial stock-in movement
                RawMaterialMovement.objects.create(
                    material=mat,
                    movement_type=RawMaterialMovement.IN,
                    quantity=stock,
                    date=timezone.now().date(),
                    reason="Initial stock (seed)",
                )
                self.stdout.write(f"  Created raw material: {mat.name}")
            materials[mat.name] = mat

        # Products + recipes
        for pdata in PRODUCTS:
            prod, created = Product.objects.get_or_create(
                name=pdata["name"],
                defaults={"unit": pdata["unit"], "barcode": pdata["barcode"]},
            )
            if created:
                self.stdout.write(f"  Created product: {prod.name}")

            for mat_name, qty in RECIPES.get(prod.name, []):
                mat = materials.get(mat_name)
                if mat:
                    Recipe.objects.get_or_create(
                        product=prod, material=mat,
                        defaults={"quantity_per_unit": qty},
                    )

        # One demo production batch (in Packaging stage)
        curry = Product.objects.filter(name="Spice Mix — Curry Powder").first()
        if curry and not ProductionBatch.objects.filter(product=curry).exists():
            ProductionBatch.objects.create(
                product=curry,
                planned_qty=100,
                stage=ProductionBatch.Stage.PACKAGING,
                notes="Demo batch seeded for Sprint 3 testing",
            )
            self.stdout.write("  Created demo production batch (Packaging stage).")

        self.stdout.write(self.style.SUCCESS("Inventory seed complete."))
