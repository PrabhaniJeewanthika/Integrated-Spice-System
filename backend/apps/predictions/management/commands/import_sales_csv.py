"""
Management command: import_sales_csv
-------------------------------------
Imports historical monthly sales data from a CSV file into the database
as Order records so the ML training pipeline can use them.

Also writes ml_models/monthly_features.json with aggregated weather,
festival, holiday, competitor-price and promotion signals per
(product, year, month) so the ML trainer can use them as features.

Supports two CSV formats — auto-detected from headers:

FORMAT A (simple):
    product_name, category, year, month, quantity

FORMAT B (transaction-level, e.g. real shop dataset):
    product_name, date, quantity_sold
    Optional rich columns (all aggregated monthly):
        temperature, rainfall, competitor_price, discount,
        promotion, holiday, festival

Usage:
    python manage.py import_sales_csv path/to/your_data.csv
    python manage.py import_sales_csv path/to/your_data.csv --clear
    python manage.py import_sales_csv path/to/your_data.csv --dry-run
"""

import csv
import json
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


VALID_CATEGORIES = {
    "curry_powder", "whole_spice", "chilli", "herb", "seed", "blend", "other"
}

FORMAT_A_COLS = {"product_name", "year", "month", "quantity"}

QTY_ALIASES   = ["quantity_sold", "qty_sold", "sales", "quantity", "qty", "units_sold"]
DATE_ALIASES  = ["date", "order_date", "sale_date", "transaction_date"]

# Rich feature columns to aggregate from Format B datasets
RICH_COLS = {
    "temperature":       ("avg_temperature",       "mean"),
    "rainfall":          ("avg_rainfall",           "mean"),
    "competitor_price":  ("avg_competitor_price",   "mean"),
    "discount":          ("avg_discount",           "mean"),
    "promotion":         ("has_promotion",          "bool_max"),
    "holiday":           ("has_holiday",            "bool_max"),
    "festival":          ("has_festival",           "bool_max"),
}

FEATURES_PATH = (
    Path(__file__).resolve().parent.parent.parent.parent.parent
    / "ml_models" / "monthly_features.json"
)


def _parse_date(value: str):
    value = value.strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%Y/%m/%d", "%Y-%m", "%d-%m-%Y"):
        try:
            dt = datetime.strptime(value, fmt)
            return dt.year, dt.month
        except ValueError:
            continue
    raise ValueError(f"Cannot parse date: '{value}'")


def _to_bool(val) -> int:
    if isinstance(val, (int, float)):
        return int(bool(val))
    if isinstance(val, str):
        return 1 if val.strip().lower() in ("yes", "true", "1", "y") else 0
    return 0


def _to_float(val) -> float | None:
    try:
        return float(val)
    except (ValueError, TypeError):
        return None


class Command(BaseCommand):
    help = "Import historical monthly sales CSV for ML training (auto-detects column format)."

    def add_arguments(self, parser):
        parser.add_argument("csv_file", type=str, help="Path to the CSV file")
        parser.add_argument("--clear",   action="store_true",
                            help="Delete all existing historical import orders before importing")
        parser.add_argument("--dry-run", action="store_true",
                            help="Validate and preview without saving")

    def handle(self, *args, **options):
        from apps.products.models import Product
        from apps.orders.models import Order

        csv_path = Path(options["csv_file"])
        if not csv_path.is_absolute():
            csv_path = Path.cwd() / csv_path
        if not csv_path.exists():
            raise CommandError(f"File not found: {csv_path}")

        dry_run = options["dry_run"]
        mode    = "[DRY RUN] " if dry_run else ""

        self.stdout.write(f"{mode}Reading: {csv_path}\n")

        monthly, rich_features, cat_map = self._load_and_aggregate(csv_path)

        if not monthly:
            raise CommandError("No valid data rows found in CSV.")

        total_rows = sum(len(v) for v in monthly.values())
        self.stdout.write(
            f"{mode}Aggregated {total_rows} product-month records "
            f"across {len(monthly)} products.\n"
        )

        rich_cols_found = list(rich_features.get(next(iter(rich_features), ""), {}).keys())
        if rich_cols_found:
            self.stdout.write(f"  Rich features found: {', '.join(rich_cols_found)}\n")

        if options["clear"] and not dry_run:
            deleted, _ = Order.objects.filter(notes="[historical_import]").delete()
            self.stdout.write(self.style.WARNING(f"Cleared {deleted} existing import orders.\n"))

        products_created = 0
        orders_created   = 0
        orders_skipped   = 0

        with transaction.atomic():
            for product_name, months in monthly.items():
                category = cat_map.get(product_name, "other")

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

                for (year, month), qty in months.items():
                    if dry_run:
                        feats = rich_features.get(f"{product_name}|{year}|{month}", {})
                        feat_str = "  ".join(f"{k}={v:.2f}" for k, v in feats.items()) if feats else ""
                        self.stdout.write(
                            f"  [preview] {product_name} | {year}-{month:02d} | "
                            f"qty={qty:.1f}  {feat_str}"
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

        # Save rich features JSON for ML trainer
        if rich_features and not dry_run:
            FEATURES_PATH.parent.mkdir(exist_ok=True)
            with open(FEATURES_PATH, "w", encoding="utf-8") as f:
                json.dump(rich_features, f, indent=2)
            self.stdout.write(f"  Rich features saved to: {FEATURES_PATH}\n")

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

    def _load_and_aggregate(self, csv_path: Path):
        """
        Read CSV, detect format, aggregate quantity + rich features
        by (product, year, month).

        Returns:
            monthly       : { product_name: { (year, month): qty } }
            rich_features : { "product|year|month": { col: value } }
            cat_map       : { product_name: category }
        """
        with open(csv_path, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)

            if reader.fieldnames is None:
                raise CommandError("CSV file has no header row.")

            headers    = {h.strip().lower(): h for h in reader.fieldnames}
            header_set = set(headers.keys())

            # Detect format
            if FORMAT_A_COLS.issubset(header_set):
                fmt = "A"
                date_col, qty_col = None, "quantity"
                self.stdout.write("Detected format: A (year / month / quantity columns)\n")
            elif "product_name" in header_set and \
                    any(a in header_set for a in DATE_ALIASES) and \
                    any(a in header_set for a in QTY_ALIASES):
                fmt      = "B"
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
                    f"Found: {', '.join(sorted(header_set))}\n"
                    "Format A needs: product_name, year, month, quantity\n"
                    "Format B needs: product_name, date, quantity_sold"
                )

            # Which rich columns are present?
            present_rich = {
                src: (dest, agg)
                for src, (dest, agg) in RICH_COLS.items()
                if src in header_set
            }
            if present_rich:
                self.stdout.write(
                    f"  Rich columns    : {', '.join(present_rich.keys())}\n"
                )

            # Accumulators
            monthly  = defaultdict(lambda: defaultdict(float))
            rich_acc = defaultdict(lambda: defaultdict(list))
            cat_map  = {}
            skipped  = 0

            for row in reader:
                cleaned = {
                    k.strip().lower(): (v.strip() if v else "")
                    for k, v in row.items() if k
                }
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
                        qty   = float(cleaned.get("quantity") or 0)
                    else:
                        raw_date = cleaned.get(date_col, "")
                        if not raw_date:
                            continue
                        year, month = _parse_date(raw_date)
                        qty = float(cleaned.get(qty_col) or 0)

                    if not (2015 <= year <= 2100) or not (1 <= month <= 12):
                        skipped += 1
                        continue

                    if qty > 0:
                        monthly[product_name][(year, month)] += qty

                    # Accumulate rich features
                    key = f"{product_name}|{year}|{month}"
                    for src, (dest, agg) in present_rich.items():
                        raw = cleaned.get(src, "")
                        if not raw:
                            continue
                        if agg == "bool_max":
                            rich_acc[key][dest].append(_to_bool(raw))
                        else:
                            v = _to_float(raw)
                            if v is not None:
                                rich_acc[key][dest].append(v)

                except (ValueError, KeyError):
                    skipped += 1
                    continue

            if skipped:
                self.stdout.write(self.style.WARNING(f"  Skipped {skipped} unparseable rows.\n"))

        # Collapse accumulators
        rich_features = {}
        for key, cols in rich_acc.items():
            rich_features[key] = {}
            for dest_col, values in cols.items():
                if not values:
                    continue
                if dest_col.startswith("has_"):
                    rich_features[key][dest_col] = int(max(values))
                else:
                    rich_features[key][dest_col] = round(sum(values) / len(values), 4)

        return dict(monthly), rich_features, cat_map
