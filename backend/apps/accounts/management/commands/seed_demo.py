"""
Management command: seed_demo

Safe one-shot seeder for trial/demo deployments on Render free tier.
Runs only when the database is empty (no products exist).

Uses 6 months of order history instead of 24 so the startup seed
completes well within Render's 3-minute health-check window.

Call order:
  1. seed_inventory   (raw materials + products + BOM)
  2. seed_suppliers   (5 suppliers + pricing matrix)
  3. seed_orders      (6-month order history — ~2,500 records, fast)
  4. seed_users       (admin / staff / order accounts)
  5. seed_full.py     (purchase orders + batches + movements + price fix)

Usage:
    python manage.py seed_demo
"""

import os
import subprocess
import sys

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Seed demo data for trial deployment (skipped if database already populated)."

    def handle(self, *args, **options):
        from apps.products.models import Product

        if Product.objects.exists():
            self.stdout.write("Database already contains data — skipping demo seed.")
            return

        self.stdout.write(self.style.MIGRATE_HEADING(
            "\n============================================================"
            "\n  Paradise Spices — Trial Demo Seed"
            "\n============================================================"
        ))

        # 1. Raw materials + products + Bill of Materials
        self.stdout.write(self.style.MIGRATE_HEADING("\n[1/5] Seeding inventory (raw materials + products)..."))
        call_command("seed_inventory", verbosity=1)

        # 2. Suppliers + material pricing matrix
        self.stdout.write(self.style.MIGRATE_HEADING("\n[2/5] Seeding suppliers..."))
        call_command("seed_suppliers", verbosity=1)

        # 3. Order history — 6 months only (fast; 24 months times out on free tier)
        self.stdout.write(self.style.MIGRATE_HEADING("\n[3/5] Seeding 6 months of order history..."))
        call_command("seed_orders", months=6, verbosity=1)

        # 4. Demo user accounts
        self.stdout.write(self.style.MIGRATE_HEADING("\n[4/5] Creating demo user accounts..."))
        call_command("seed_users", verbosity=1)

        # 5. Purchase orders, production batches, stock movements and price fix
        self.stdout.write(self.style.MIGRATE_HEADING("\n[5/5] Seeding purchase orders and production batches..."))
        seed_script = os.path.join(settings.BASE_DIR, "seed_full.py")
        result = subprocess.run(
            [sys.executable, seed_script],
            cwd=str(settings.BASE_DIR),
        )
        if result.returncode != 0:
            self.stderr.write(self.style.WARNING(
                "seed_full.py returned a non-zero exit code — some data may be incomplete."
            ))

        self.stdout.write(self.style.SUCCESS(
            "\n============================================================"
            "\n  Demo seed complete!"
            "\n"
            "\n  Login accounts:"
            "\n    admin / admin123    (Admin — full access)"
            "\n    staff / staff123    (Production Staff)"
            "\n    order / order123    (Order Manager)"
            "\n============================================================\n"
        ))
