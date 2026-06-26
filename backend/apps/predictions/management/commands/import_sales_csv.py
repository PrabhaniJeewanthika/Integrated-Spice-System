"""
Management command: import_sales_csv
-------------------------------------
Imports historical monthly sales data from a CSV file into the database
as Order records so the ML training pipeline can use them.

CSV format (with header row):
    product_name, category, year, month, quantity

    product_name : Name of the product (string)
    category     : One of: curry_powder, whole_spice, chilli, herb, seed, blend, other
    year         : 4-digit year (e.g. 2023)
    month        : Month number 1–12
    quantity     : Total units sold that month (integer or decimal)

Usage:
    python manage.py import_sales_csv path/to/your_data.csv
    python manage.py import_sales_csv path/to/your_data.csv --clear
    python manage.py import_sales_csv path/to/your_data.csv --dry-run
"""

import csv
from datetime import date
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


VALID_CATEGORIES = {
    "curry_powder", "whole_spice", "chilli", "herb", "seed", "blend", "other"
}

REQUIRED_COLUMNS = {"product_name", "year", "month", "quantity"}


class Command(BaseCommand):
    help = "Import historical monthly sales data from a CSV file for ML training."

    def add_arguments(self, parser):
        parser.add_argument(
            "csv_file",
            type=str,
            help="Path to the CSV file (relative or absolute)",
        )
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete all existing historical import orders before importing",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Validate and preview the import without saving anything",
        )

    def handle(self, *args, **options):
        from apps.products.models import Product
        from apps.orders.models import Order

        csv_path = Path(options["csv_file"])
        if not csv_path.is_absolute():
            csv_path = Path.cwd() / csv_path

        if not csv_path.exists():
            raise CommandError(f"File not found: {csv_path}")

        dry_run = options["dry_run"]
        mode = "[DRY RUN] " if dry_run else ""

        self.stdout.write(f"{mode}Reading: {csv_path}\n")

        rows = self._parse_csv(csv_path)
        if not rows:
            raise CommandError("CSV file is empty or has no valid data rows.")

        self.stdout.write(f"{mode}Parsed {len(rows)} rows.\n")

        if options["clear"] and not dry_run:
            deleted, _ = Order.objects.filter(notes="[historical_import]").delete()
            self.stdout.write(self.style.WARNING(f"Cleared {deleted} existing import orders.\n"))

        products_created = 0
        orders_created   = 0
        orders_skipped   = 0
        errors           = []

        with transaction.atomic():
            for i, row in enumerate(rows, start=2):
                product_name = row["product_name"].strip()
                category     = row.get("category", "other").strip().lower()
                if category not in VALID_CATEGORIES:
                    category = "other"

                try:
                    year  = int(row["year"])
                    month = int(row["month"])
                    qty   = float(row["quantity"])
                except ValueError as exc:
                    errors.append(f"Row {i}: invalid number — {exc}")
                    continue

                if not (2015 <= year <= 2100):
                    errors.append(f"Row {i}: year {year} out of range (2015–2100)")
                    continue
                if not (1 <= month <= 12):
                    errors.append(f"Row {i}: month {month} must be 1–12")
                    continue
                if qty < 0:
                    errors.append(f"Row {i}: quantity cannot be negative")
                    continue

                order_date = date(year, month, 15)

                if dry_run:
                    self.stdout.write(
                        f"  [preview] {product_name} | {year}-{month:02d} | qty={qty}"
                    )
                    orders_created += 1
                    continue

                product, created = Product.objects.get_or_create(
                    name=product_name,
                    defaults={
                        "category": category,
                        "unit": "kg",
                        "selling_price": 0,
                        "cost_price": 0,
                    },
                )
                if created:
                    products_created += 1

                exists = Order.objects.filter(
                    product=product,
                    order_date__year=year,
                    order_date__month=month,
                    notes="[historical_import]",
                ).exists()

                if exists:
                    orders_skipped += 1
                    continue

                Order.objects.create(
                    customer_name="Historical Import",
                    product=product,
                    quantity=qty,
                    unit_price=0,
                    total_amount=0,
                    status="FULFILLED",
                    payment_status="PAID",
                    order_date=order_date,
                    notes="[historical_import]",
                )
                orders_created += 1

            if dry_run:
                transaction.set_rollback(True)

        if errors:
            self.stdout.write(self.style.ERROR(f"\n{len(errors)} row(s) had errors:"))
            for err in errors:
                self.stdout.write(self.style.ERROR(f"  {err}"))

        self.stdout.write(self.style.SUCCESS(
            f"\n{mode}Done.\n"
            f"  Products created : {products_created}\n"
            f"  Orders imported  : {orders_created}\n"
            f"  Orders skipped   : {orders_skipped} (already exist)\n"
            f"  Errors           : {len(errors)}\n"
        ))

        if not dry_run and orders_created > 0:
            self.stdout.write(
                "\nNext step — retrain the ML models with the new data:\n"
                "  python manage.py train_models\n"
            )

    def _parse_csv(self, csv_path: Path) -> list[dict]:
        rows = []
        with open(csv_path, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)

            if reader.fieldnames is None:
                raise CommandError("CSV file has no header row.")

            headers = {h.strip().lower() for h in reader.fieldnames}
            missing = REQUIRED_COLUMNS - headers
            if missing:
                raise CommandError(
                    f"CSV is missing required columns: {', '.join(sorted(missing))}\n"
                    f"Required: {', '.join(sorted(REQUIRED_COLUMNS))}\n"
                    f"Found:    {', '.join(sorted(headers))}"
                )

            for row in reader:
                cleaned = {k.strip().lower(): v.strip() for k, v in row.items() if k}
                if any(cleaned.values()):
                    rows.append(cleaned)

        return rows
