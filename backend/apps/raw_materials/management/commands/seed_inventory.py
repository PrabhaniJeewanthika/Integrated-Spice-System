"""
Management command: seed_inventory

Seeds the real Paradise Spices & Herbs product catalog (P001–P017)
and corresponding raw materials from the official product image and price list.

Products (17):
  P001 Chilli Powder       P007 Turmeric Powder    P013 Cloves
  P002 Roasted Chilli Pwd  P008 Black Pepper Pwd   P014 Cardamom
  P003 Chilli Flakes       P009 Coriander          P015 Mustard Seeds
  P004 Curry Powder        P010 Cumin              P016 Tamarind Mix
  P005 Roasted Curry Pwd   P011 Fennel             P017 Curry Leaves Powder
  P006 Meat Curry Powder   P012 Cinnamon

Usage:
    python manage.py seed_inventory
    python manage.py seed_inventory --clear
"""

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from apps.products.models import Product, Recipe
from apps.production.models import ProductionBatch


# ── Real raw materials from product catalog ──────────────────────────────────

RAW_MATERIALS = [
    # Primary spice inputs
    {"name": "Dried Red Chillies",  "unit": "kg",    "current_stock": 920,  "reorder_level": 180},
    {"name": "Coriander Seeds",     "unit": "kg",    "current_stock": 780,  "reorder_level": 150},
    {"name": "Cumin Seeds",         "unit": "kg",    "current_stock": 640,  "reorder_level": 120},
    {"name": "Fennel Seeds",        "unit": "kg",    "current_stock": 510,  "reorder_level": 100},
    {"name": "Mustard Seeds",       "unit": "kg",    "current_stock": 420,  "reorder_level": 80},
    {"name": "Dried Turmeric",      "unit": "kg",    "current_stock": 680,  "reorder_level": 130},
    {"name": "Dried Black Pepper",  "unit": "kg",    "current_stock": 350,  "reorder_level": 70},
    {"name": "Cinnamon",            "unit": "kg",    "current_stock": 280,  "reorder_level": 60},
    {"name": "Dried Cloves",        "unit": "kg",    "current_stock": 190,  "reorder_level": 40},
    {"name": "Cardamom Pods",       "unit": "kg",    "current_stock": 140,  "reorder_level": 30},
    {"name": "Dried Curry Leaves",  "unit": "kg",    "current_stock": 320,  "reorder_level": 60},
    {"name": "Tamarind",            "unit": "kg",    "current_stock": 220,  "reorder_level": 50},
    # Supporting materials
    {"name": "Salt",                "unit": "kg",    "current_stock": 2500, "reorder_level": 500},
    {"name": "Packaging Bags",      "unit": "units", "current_stock": 25000,"reorder_level": 5000},
    {"name": "Glass Bottles",       "unit": "units", "current_stock": 800,  "reorder_level": 200},
    # Low-stock demo items
    {"name": "Labels",              "unit": "units", "current_stock": 980,  "reorder_level": 2000},  # LOW
    {"name": "Cardboard Boxes",     "unit": "units", "current_stock": 150,  "reorder_level": 300},   # LOW
]

# ── Real products P001–P017 ──────────────────────────────────────────────────

PRODUCTS = [
    {"name": "Chilli Powder",         "unit": "packets", "barcode": "P001"},
    {"name": "Roasted Chilli Powder", "unit": "packets", "barcode": "P002"},
    {"name": "Chilli Flakes",         "unit": "packets", "barcode": "P003"},
    {"name": "Curry Powder",          "unit": "packets", "barcode": "P004"},
    {"name": "Roasted Curry Powder",  "unit": "packets", "barcode": "P005"},
    {"name": "Meat Curry Powder",     "unit": "packets", "barcode": "P006"},
    {"name": "Turmeric Powder",       "unit": "packets", "barcode": "P007"},
    {"name": "Black Pepper Powder",   "unit": "packets", "barcode": "P008"},
    {"name": "Coriander",             "unit": "packets", "barcode": "P009"},
    {"name": "Cumin",                 "unit": "packets", "barcode": "P010"},
    {"name": "Fennel",                "unit": "packets", "barcode": "P011"},
    {"name": "Cinnamon",              "unit": "packets", "barcode": "P012"},
    {"name": "Cloves",                "unit": "packets", "barcode": "P013"},
    {"name": "Cardamom",              "unit": "packets", "barcode": "P014"},
    {"name": "Mustard Seeds",         "unit": "packets", "barcode": "P015"},
    {"name": "Tamarind Mix",          "unit": "packets", "barcode": "P016"},
    {"name": "Curry Leaves Powder",   "unit": "packets", "barcode": "P017"},
]

# ── BOM — kg of raw material per 1 unit (100g packet) of finished product ───
# Quantities represent real processing ratios including ~8-12% loss factor.

RECIPES = {
    # P001: Chilli Powder — pure dried chillies ground
    "Chilli Powder": [
        ("Dried Red Chillies", 0.110),
        ("Salt",               0.005),
        ("Packaging Bags",     1),
    ],
    # P002: Roasted Chilli Powder — dry-roasted before grinding
    "Roasted Chilli Powder": [
        ("Dried Red Chillies", 0.115),   # slightly more (roasting reduces weight)
        ("Salt",               0.005),
        ("Packaging Bags",     1),
    ],
    # P003: Chilli Flakes — coarse-cut, unground
    "Chilli Flakes": [
        ("Dried Red Chillies", 0.108),
        ("Packaging Bags",     1),
    ],
    # P004: Curry Powder — signature blend
    "Curry Powder": [
        ("Coriander Seeds",    0.032),
        ("Cumin Seeds",        0.016),
        ("Fennel Seeds",       0.011),
        ("Mustard Seeds",      0.009),
        ("Cinnamon",           0.006),
        ("Dried Cloves",       0.004),
        ("Cardamom Pods",      0.005),
        ("Dried Curry Leaves", 0.006),
        ("Salt",               0.003),
        ("Packaging Bags",     1),
    ],
    # P005: Roasted Curry Powder — same blend, roasted
    "Roasted Curry Powder": [
        ("Coriander Seeds",    0.034),
        ("Cumin Seeds",        0.017),
        ("Fennel Seeds",       0.012),
        ("Mustard Seeds",      0.009),
        ("Cinnamon",           0.006),
        ("Dried Cloves",       0.004),
        ("Cardamom Pods",      0.005),
        ("Dried Curry Leaves", 0.006),
        ("Salt",               0.003),
        ("Packaging Bags",     1),
    ],
    # P006: Meat Curry Powder — adds black pepper and chilli
    "Meat Curry Powder": [
        ("Coriander Seeds",    0.028),
        ("Cumin Seeds",        0.013),
        ("Fennel Seeds",       0.009),
        ("Dried Black Pepper", 0.007),
        ("Cinnamon",           0.004),
        ("Dried Cloves",       0.003),
        ("Cardamom Pods",      0.004),
        ("Dried Curry Leaves", 0.005),
        ("Dried Red Chillies", 0.012),
        ("Salt",               0.003),
        ("Packaging Bags",     1),
    ],
    # P007: Turmeric Powder — pure dried turmeric
    "Turmeric Powder": [
        ("Dried Turmeric",     0.112),
        ("Packaging Bags",     1),
    ],
    # P008: Black Pepper Powder
    "Black Pepper Powder": [
        ("Dried Black Pepper", 0.110),
        ("Packaging Bags",     1),
    ],
    # P009–P015: Whole / minimally processed spices
    "Coriander": [
        ("Coriander Seeds",    0.108),
        ("Packaging Bags",     1),
    ],
    "Cumin": [
        ("Cumin Seeds",        0.108),
        ("Packaging Bags",     1),
    ],
    "Fennel": [
        ("Fennel Seeds",       0.108),
        ("Packaging Bags",     1),
    ],
    "Cinnamon": [
        ("Cinnamon",           0.110),
        ("Packaging Bags",     1),
    ],
    "Cloves": [
        ("Dried Cloves",       0.110),
        ("Packaging Bags",     1),
    ],
    "Cardamom": [
        ("Cardamom Pods",      0.110),
        ("Packaging Bags",     1),
    ],
    "Mustard Seeds": [
        ("Mustard Seeds",      0.108),
        ("Packaging Bags",     1),
    ],
    # P016: Tamarind Mix
    "Tamarind Mix": [
        ("Tamarind",           0.080),
        ("Salt",               0.015),
        ("Dried Red Chillies", 0.008),
        ("Packaging Bags",     1),
    ],
    # P017: Curry Leaves Powder (bottle)
    "Curry Leaves Powder": [
        ("Dried Curry Leaves", 0.090),
        ("Glass Bottles",      1),
    ],
}


class Command(BaseCommand):
    help = "Seed real Paradise Spices product catalog (P001-P017) with raw materials and BOM"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true",
                            help="Delete existing data before seeding")

    def handle(self, *args, **options):
        if options["clear"]:
            ProductionBatch.objects.all().delete()
            Recipe.objects.all().delete()
            Product.objects.all().delete()
            RawMaterialMovement.objects.all().delete()
            RawMaterial.objects.all().delete()
            self.stdout.write("  Cleared existing inventory data.")

        # ── Raw materials ───────────────────────────────────────────────
        materials = {}
        for data in RAW_MATERIALS:
            stock = data.pop("current_stock")
            reorder = data.pop("reorder_level")
            mat, created = RawMaterial.objects.get_or_create(
                name=data["name"],
                defaults={**data, "current_stock": stock, "reorder_level": reorder},
            )
            if created:
                RawMaterialMovement.objects.create(
                    material=mat,
                    movement_type=RawMaterialMovement.IN,
                    quantity=stock,
                    date=timezone.now().date(),
                    reason="Opening stock — Paradise Spices catalog seed",
                )
                self.stdout.write(f"  + Material: {mat.name} ({stock} {mat.unit})")
            materials[mat.name] = mat

        # ── Products + BOM ──────────────────────────────────────────────
        for pdata in PRODUCTS:
            prod, created = Product.objects.get_or_create(
                name=pdata["name"],
                defaults={"unit": pdata["unit"], "barcode": pdata["barcode"]},
            )
            if created:
                self.stdout.write(f"  + Product [{pdata['barcode']}]: {prod.name}")

            for mat_name, qty in RECIPES.get(prod.name, []):
                mat = materials.get(mat_name)
                if mat:
                    Recipe.objects.get_or_create(
                        product=prod, material=mat,
                        defaults={"quantity_per_unit": qty},
                    )

        # ── Demo production batches ─────────────────────────────────────
        demo_batches = [
            ("Curry Powder",   500, "PACKAGING"),
            ("Chilli Powder",  300, "MIXING"),
            ("Turmeric Powder",200, "QUALITY_CHECK"),
        ]
        for prod_name, qty, stage in demo_batches:
            prod = Product.objects.filter(name=prod_name).first()
            if prod and not ProductionBatch.objects.filter(product=prod).exists():
                ProductionBatch.objects.create(
                    product=prod, planned_qty=qty,
                    stage=getattr(ProductionBatch.Stage, stage),
                    notes=f"Demo batch — {prod_name}",
                )
                self.stdout.write(f"  + Batch: {prod_name} ({stage})")

        self.stdout.write(self.style.SUCCESS(
            f"Inventory seed complete: "
            f"{len(RAW_MATERIALS)} materials, {len(PRODUCTS)} products."
        ))
