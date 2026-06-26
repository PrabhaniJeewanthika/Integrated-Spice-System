"""
Management command: import_sales_csv
-------------------------------------
Imports historical monthly sales data from a CSV file into the database
as Order records so the ML training pipeline can use them.

Supports two CSV formats — auto-detected from headers:

FORMAT A (simple):
    product_name, category, year, month, quantity

FORMAT B (transaction-level, e.g. real shop dataset):
    product_name, date, quantity_sold
    (plus any extra columns like shop_id, district, etc. — all ignored)

    date can be: YYYY-MM-DD  |  DD/MM/YYYY  |  MM/DD/YYYY  |  YYYY-MM
    quantity_sold rows are SUMMED per product per month before importing.

Usage:
    python manage.py import_sales_csv path/to/your_data.csv
    python manage.py import_sales_csv path/to/your_data.csv --clear
    python manage.py import_sales_csv path/to/your_data.csv --dry-run
"""

import csv
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


VALID_CATEGORIES = {
    "curry_powder", "whole_spice", "chilli", "herb", "seed", "blend", "other"
}

# Format A: separate year/month/quantity columns
FORMAT_A_COLS = {"product_name", "year", "month", "quantity"}

# Format B: transaction-level with date + quantity_sold
FORMAT_B_COLS = {"product_name", "date", "quantity_sold"}

# Alternative quantity column names accepted in Format B
QTY_ALIASES = ["quantity_sold", "qty_sold", "sales", "quantity", "qty", "units_sold", "amount"]

# Alternative date column names
DATE_ALIASES = ["date", "order_date", "sale_date", "transaction_date", "month"]


def _parse_date(value: str):
    """Try multiple date formats, return (year, month) or raise ValueError."""
    value = value.strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%Y/%m/%d", "%Y-%m", "%d-%m-%Y"):
        try:
            dt = datetime.strptime(value, fmt)
            return dt.year, dt.month
        except ValueError:
            continue
    raise ValueError(f"Cannot parse date: '{value}'")


class Command(BaseCommand):
    help = "Import historical monthly sales CSV for ML training (auto-detects column format)."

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

        monthly = self._load_and_aggregate(csv_path)

        if not monthly:
            raise CommandError("No valid data rows found in CSV.")

        total_rows = sum(len(v) for v in monthly.values())
        self.stdout.write(
            f"{mode}Aggregated {total_rows} product-month combinations "
            f"across {len(monthly)} products.\n"
        )

        if options["clear"] and not dry_run:
            deleted, _ = Order.objects.filter(notes="[historical_import]").delete()
            self.stdout.write(self.style.WARNING(f"Cleared {deleted} existing import orders.\n"))

        products_created = 0
        orders_created   = 0
        orders_skipped   = 0

        with transaction.atomic():
            for product_name, months in monthly.items():
                category = months.get("_category", "other")

                product = None
                if not dry_run:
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

                for key, qty in months.items():
                    if not isinstance(key, tuple):
                        continue
                    year, month = key

                    if dry_run:
                        self.stdout.write(
                            f"  [preview] {product_name} | {year}-{month:02d} | qty={qty:.1f}"
                        )
                        orders_created += 1
                        continue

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
                        order_date=date(year, month, 15),
                        notes="[historical_import]",
                    )
                    orders_created += 1

        self.stdout.write(self.style.SUCCESS(
            f"\n{mode}Done.\n"
            f"  Products created : {products_created}\n"
            f"  Orders imported  : {orders_created}\n"
            f"  Orders skipped   : {orders_skipped} (already exist)\n"
        ))

        if not dry_run and orders_created > 0:
            self.stdout.write(
                "\nNext step — retrain the ML models with the new data:\n"
                "  python manage.py train_models\n"
            )

    # ------------------------------------------------------------------

    def _load_and_aggregate(self, csv_path: Path) -> dict:
        """
        Read CSV, detect format, aggregate quantity by (product, year, month).
        Returns: { product_name: { (year, month): total_qty, '_category': str } }
        """
        with open(csv_path, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)

            if reader.fieldnames is None:
                raise CommandError("CSV file has no header row.")

            headers = {h.strip().lower(): h for h in reader.fieldnames}
            header_set = set(headers.keys())

            # --- detect format ---
            if FORMAT_A_COLS.issubset(header_set):
                fmt = "A"
                self.stdout.write("Detected format: A (year / month / quantity columns)\n")
            elif "product_name" in header_set and any(a in header_set for a in DATE_ALIASES) \
                    and any(a in header_set for a in QTY_ALIASES):
                fmt = "B"
                date_col = next(a for a in DATE_ALIASES if a in header_set)
                qty_col  = next(a for a in QTY_ALIASES  if a in header_set)
                self.stdout.write(
                    f"Detected format: B (transaction-level)\n"
                    f"  date column     : '{date_col}'\n"
                    f"  quantity column : '{qty_col}'\n"
                )
            else:
                raise CommandError(
                    "Cannot determine CSV format.\n"
                    f"Found columns: {', '.join(sorted(header_set))}\n\n"
                    "Format A needs: product_name, year, month, quantity\n"
                    "Format B needs: product_name, date, quantity_sold  (or similar names)"
                )

            monthly = defaultdict(lambda: defaultdict(float))
            cat_map  = {}
            errors   = 0

            for i, row in enumerate(reader, start=2):
                cleaned = {k.strip().lower(): (v.strip() if v else "") for k, v in row.items() if k}
                product_name = cleaned.get("product_name", "").strip()
                if not product_name:
                    continue

                category = cleaned.get("category", "other").lower()
                if category not in VALID_CATEGORIES:
                    category = "other"
                cat_map[product_name] = category

                try:
                    if fmt == "A":
                        year  = int(cleaned["year"])
                        month = int(cleaned["month"])
                        qty   = float(cleaned["quantity"] or 0)
                    else:
                        raw_date = cleaned.get(date_col, "")
                        if not raw_date:
                            continue
                        year, month = _parse_date(raw_date)
                        qty = float(cleaned.get(qty_col, 0) or 0)

                    if not (2015 <= year <= 2100) or not (1 <= month <= 12):
                        errors += 1
                        continue

                    if qty > 0:
                        monthly[product_name][(year, month)] += qty

                except (ValueError, KeyError):
                    errors += 1
                    continue

            if errors:
                self.stdout.write(self.style.WARNING(f"  Skipped {errors} unparseable rows.\n"))

            # attach category to each product dict
            result = {}
            for product_name, month_data in monthly.items():
                result[product_name] = dict(month_data)
                result[product_name]["_category"] = cat_map.get(product_name, "other")

            return result
