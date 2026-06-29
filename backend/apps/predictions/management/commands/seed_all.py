"""
Management command: seed_all

Master seed command — wipes the database and re-seeds everything in order:
  1. Inventory   (raw materials, products, BOM from Recipe_BOM dataset)
  2. Suppliers   (5 Sri Lankan suppliers + pricing from Suppliers_5000 dataset)
  3. Orders      (24 months × 5 products ≈ 10,000 records from Sales_10000 dataset)
  4. Pre-runs    demand prediction for each product for the next 3 months

Usage:
    python manage.py seed_all
    python manage.py seed_all --skip-predictions   # skip auto-prediction run
"""

from django.core.management.base import BaseCommand
from django.core.management import call_command
from datetime import date


def _add_months(year, month, n):
    total = year * 12 + month - 1 + n
    return total // 12, total % 12 + 1


class Command(BaseCommand):
    help = "Full database seed: inventory → suppliers → orders → predictions"

    def add_arguments(self, parser):
        parser.add_argument(
            "--skip-predictions",
            action="store_true",
            help="Skip auto-running demand predictions after seed",
        )

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING(
            "\n================================================"
            "\n  Paradise Spices -- Full Data Seed"
            "\n================================================"
        ))

        # ── Clear in FK-safe order (children before parents) ────────────
        self.stdout.write("\nClearing existing data...")
        from apps.predictions.models import SupplyPrediction, DemandPrediction
        from apps.orders.models import Order
        from apps.production.models import ProductionBatch
        from apps.products.models import Recipe, Product
        from apps.raw_materials.models import RawMaterialMovement, RawMaterial
        from apps.suppliers.models import SupplierMaterialPrice, Supplier

        SupplyPrediction.objects.all().delete()
        DemandPrediction.objects.all().delete()
        Order.objects.all().delete()
        ProductionBatch.objects.all().delete()
        Recipe.objects.all().delete()
        Product.objects.all().delete()
        RawMaterialMovement.objects.all().delete()
        RawMaterial.objects.all().delete()
        SupplierMaterialPrice.objects.all().delete()
        Supplier.objects.all().delete()
        self.stdout.write("  All tables cleared.")

        # ── Step 1: Inventory (raw materials + products + BOM) ──────────
        self.stdout.write(self.style.MIGRATE_HEADING("\n[1/3] Seeding inventory (Recipe_BOM dataset)..."))
        call_command("seed_inventory", verbosity=1)

        # ── Step 2: Suppliers ────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING("\n[2/3] Seeding suppliers (Suppliers_5000 dataset)..."))
        call_command("seed_suppliers", verbosity=1)

        # ── Step 3: Orders ───────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING("\n[3/3] Seeding orders (Sales_10000 dataset -- 24 months)..."))
        call_command("seed_orders", months=24, verbosity=1)

        # ── Step 4 (optional): Auto-run predictions ──────────────────────
        if not options["skip_predictions"]:
            self.stdout.write(self.style.MIGRATE_HEADING("\n[4/4] Pre-running demand predictions..."))
            self._seed_predictions()

        self.stdout.write(self.style.SUCCESS(
            "\nAll seed data loaded successfully.\n"
            "  Run the Django dev server and React frontend to see the results.\n"
        ))

    def _seed_predictions(self):
        from apps.products.models import Product
        from apps.predictions.services import predict_demand, compute_supply_needs
        from apps.predictions.models import DemandPrediction, SupplyPrediction
        from django.db import transaction

        today = date.today()
        products = list(Product.objects.all())
        count = 0

        # Run predictions for the next 3 months
        for offset in range(1, 4):
            y, m = _add_months(today.year, today.month, offset)
            for product in products:
                try:
                    predicted_qty, confidence, history, ai_used = predict_demand(product, y, m)
                    model_label = "EWMA+Seasonal+AI" if ai_used else "EWMA+Seasonal"

                    with transaction.atomic():
                        pred, _ = DemandPrediction.objects.update_or_create(
                            product=product, year=y, month=m,
                            defaults={
                                "predicted_qty": predicted_qty,
                                "confidence": confidence,
                                "history_used": history,
                                "model_used": model_label,
                            },
                        )
                        pred.supply_items.all().delete()
                        for row in compute_supply_needs(pred):
                            SupplyPrediction.objects.create(
                                demand_prediction=pred,
                                material=row["material"],
                                required_qty=row["required_qty"],
                                current_stock=row["current_stock"],
                                shortfall=row["shortfall"],
                                recommended_supplier=row["recommended_supplier"],
                            )
                    ai_tag = " [AI]" if ai_used else ""
                    self.stdout.write(
                        f"  Predicted {product.name} {m}/{y}: "
                        f"{predicted_qty} units (confidence {confidence}%){ai_tag}"
                    )
                    count += 1
                except Exception as exc:
                    self.stdout.write(self.style.WARNING(
                        f"  Warning: prediction failed for {product.name}: {exc}"
                    ))

        self.stdout.write(f"  {count} predictions generated.")
