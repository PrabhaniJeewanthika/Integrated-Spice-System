"""
Management command: seed_demo

Safe one-shot seeder for trial/demo deployments.
Runs only when the database is empty (no products exist).
Call order:
  1. seed_all --skip-predictions  (inventory + suppliers + 24-month orders)
  2. seed_users                   (admin / staff / order accounts)
  3. seed_full.py                 (purchase orders + batches + movements + price fix)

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
    help = "Seed demo data for trial deployment (skipped if database is already populated)."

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

        # 1. Full data seed: inventory + suppliers + 24-month orders
        self.stdout.write(self.style.MIGRATE_HEADING("\n[1/3] Seeding inventory, suppliers and orders..."))
        call_command("seed_all", skip_predictions=True, verbosity=1)

        # 2. Demo user accounts
        self.stdout.write(self.style.MIGRATE_HEADING("\n[2/3] Creating demo user accounts..."))
        call_command("seed_users", verbosity=1)

        # 3. Purchase orders, production batches, stock movements and price fix
        self.stdout.write(self.style.MIGRATE_HEADING("\n[3/3] Seeding purchase orders and production batches..."))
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
