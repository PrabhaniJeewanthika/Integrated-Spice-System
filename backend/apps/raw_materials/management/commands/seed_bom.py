"""
Management command: seed_bom

Updates the Bill of Materials (Recipe) for all 17 Paradise Spices products
to match the official spec (quantities per 1 kg finished output, stored as
per 100g packet = official_qty / 10).

Safe to run on an existing database — deletes and recreates all Recipe rows.
Also adds Garlic Powder as a raw material if not present.

Usage:
    python manage.py seed_bom
"""

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.raw_materials.models import RawMaterial, RawMaterialMovement
from apps.products.models import Product, Recipe

# Official BOM — per 1 kg finished product (Paradise Spices & Herbs spec).
# Stored as per 100g packet (÷10). Includes all processing/grinding losses.
OFFICIAL_BOM = {
    "Chilli Powder": [
        ("Dried Red Chillies", 0.112),
        ("Packaging Bags",     1),
    ],
    "Roasted Chilli Powder": [
        ("Dried Red Chillies", 0.118),
        ("Packaging Bags",     1),
    ],
    "Chilli Flakes": [
        ("Dried Red Chillies", 0.110),
        ("Packaging Bags",     1),
    ],
    "Curry Powder": [
        ("Coriander Seeds",    0.039),
        ("Cumin Seeds",        0.017),
        ("Fennel Seeds",       0.011),
        ("Mustard Seeds",      0.006),
        ("Cinnamon",           0.009),
        ("Dried Cloves",       0.005),
        ("Cardamom Pods",      0.004),
        ("Dried Curry Leaves", 0.011),
        ("Dried Turmeric",     0.009),
        ("Packaging Bags",     1),
    ],
    "Roasted Curry Powder": [
        ("Coriander Seeds",    0.041),
        ("Cumin Seeds",        0.018),
        ("Fennel Seeds",       0.012),
        ("Mustard Seeds",      0.006),
        ("Cinnamon",           0.009),
        ("Dried Cloves",       0.005),
        ("Cardamom Pods",      0.004),
        ("Dried Curry Leaves", 0.012),
        ("Dried Turmeric",     0.011),
        ("Packaging Bags",     1),
    ],
    "Meat Curry Powder": [
        ("Coriander Seeds",    0.029),
        ("Cumin Seeds",        0.014),
        ("Fennel Seeds",       0.009),
        ("Dried Black Pepper", 0.017),
        ("Cinnamon",           0.008),
        ("Dried Cloves",       0.006),
        ("Cardamom Pods",      0.004),
        ("Dried Curry Leaves", 0.009),
        ("Dried Red Chillies", 0.018),
        ("Dried Turmeric",     0.011),
        ("Packaging Bags",     1),
    ],
    "Turmeric Powder": [
        ("Dried Turmeric",     0.115),
        ("Packaging Bags",     1),
    ],
    "Black Pepper Powder": [
        ("Dried Black Pepper", 0.105),
        ("Packaging Bags",     1),
    ],
    "Coriander": [
        ("Coriander Seeds",    0.106),
        ("Packaging Bags",     1),
    ],
    "Cumin": [
        ("Cumin Seeds",        0.107),
        ("Packaging Bags",     1),
    ],
    "Fennel": [
        ("Fennel Seeds",       0.108),
        ("Packaging Bags",     1),
    ],
    "Cinnamon": [
        ("Cinnamon",           0.112),
        ("Packaging Bags",     1),
    ],
    "Cloves": [
        ("Dried Cloves",       0.109),
        ("Packaging Bags",     1),
    ],
    "Cardamom": [
        ("Cardamom Pods",      0.125),
        ("Packaging Bags",     1),
    ],
    "Mustard Seeds": [
        ("Mustard Seeds",      0.106),
        ("Packaging Bags",     1),
    ],
    "Tamarind Mix": [
        ("Tamarind",           0.060),
        ("Dried Red Chillies", 0.022),
        ("Salt",               0.017),
        ("Cumin Seeds",        0.006),
        ("Coriander Seeds",    0.006),
        ("Dried Black Pepper", 0.003),
        ("Garlic Powder",      0.002),
        ("Packaging Bags",     1),
    ],
    "Curry Leaves Powder": [
        ("Dried Curry Leaves", 0.105),
        ("Cumin Seeds",        0.006),
        ("Dried Black Pepper", 0.004),
        ("Glass Bottles",      1),
    ],
}


class Command(BaseCommand):
    help = "Update BOM to official Paradise Spices spec for all 17 products."

    def handle(self, *args, **options):
        # Ensure Garlic Powder raw material exists
        garlic, created = RawMaterial.objects.get_or_create(
            name="Garlic Powder",
            defaults={"unit": "kg", "current_stock": 80, "reorder_level": 20},
        )
        if created:
            RawMaterialMovement.objects.create(
                material=garlic,
                movement_type=RawMaterialMovement.IN,
                quantity=80,
                date=timezone.now().date(),
                reason="Opening stock — BOM seed",
            )
            self.stdout.write(f"  + Added raw material: Garlic Powder")

        # Build material lookup
        materials = {m.name: m for m in RawMaterial.objects.all()}

        updated = 0
        skipped = 0

        for prod_name, bom_lines in OFFICIAL_BOM.items():
            try:
                product = Product.objects.get(name=prod_name)
            except Product.DoesNotExist:
                self.stdout.write(self.style.WARNING(f"  ! Product not found: {prod_name}"))
                skipped += 1
                continue

            # Replace all existing BOM entries for this product
            Recipe.objects.filter(product=product).delete()

            for mat_name, qty in bom_lines:
                mat = materials.get(mat_name)
                if mat is None:
                    self.stdout.write(self.style.WARNING(
                        f"  ! Material not found: {mat_name} (skipping for {prod_name})"
                    ))
                    continue
                Recipe.objects.create(product=product, material=mat, quantity_per_unit=qty)

            self.stdout.write(f"  OK {prod_name}: {len(bom_lines)} BOM lines updated")
            updated += 1

        self.stdout.write(self.style.SUCCESS(
            f"\nBOM seed complete: {updated} products updated, {skipped} skipped."
        ))
