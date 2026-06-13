"""
Management command: train_models

Trains 6 ML models on the historical order data, compares accuracy (MAPE),
and saves the best model to ml_models/best_model.pkl for use in predictions.

Usage:
    python manage.py train_models
    python manage.py train_models --months 36
"""

import sys
import os
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Train all ML models and save the best one for demand prediction"

    def add_arguments(self, parser):
        parser.add_argument(
            "--months", type=int, default=36,
            help="Months of history to train on (default: 36)"
        )

    def handle(self, *args, **options):
        # Add backend root to sys.path so `ml` package is importable
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)

        self.stdout.write("\n================================================")
        self.stdout.write("  Paradise Spices -- ML Model Training Pipeline")
        self.stdout.write("================================================\n")

        from ml.trainer import ModelTrainer

        trainer = ModelTrainer(n_months=options["months"])
        results = trainer.run()

        if not results:
            self.stdout.write(self.style.ERROR("No models were trained successfully."))
            return

        # ── Results table ───────────────────────────────────────────────
        self.stdout.write("\n" + "=" * 60)
        self.stdout.write(f"  {'Model':<22} {'MAPE':>8}  {'MAE':>10}  {'Rank'}")
        self.stdout.write("=" * 60)

        medals = ["[1st]", "[2nd]", "[3rd]"]
        for i, r in enumerate(results):
            rank = medals[i] if i < 3 else f"  [{i+1}]"
            status = " <<< BEST" if i == 0 else ""
            self.stdout.write(
                f"  {r['name']:<22} {r['mape']:>6.1f}%  {r['mae']:>8.1f}u  {rank}{status}"
            )

        self.stdout.write("=" * 60)

        best = results[0]
        self.stdout.write(self.style.SUCCESS(
            f"\nBest model : {best['name']}"
            f"\nMAPE       : {best['mape']:.1f}%"
            f"\nMAE        : {best['mae']:.1f} units"
            f"\nModel type : {best['type']}"
            f"\n\nSaved to   : ml_models/best_model.pkl"
        ))

        # ── Accuracy grade ──────────────────────────────────────────────
        mape_val = best["mape"]
        if mape_val < 10:
            grade = "Excellent (< 10% error)"
        elif mape_val < 20:
            grade = "Good (10-20% error)"
        elif mape_val < 35:
            grade = "Acceptable (20-35% error)"
        else:
            grade = "Needs more data (> 35% error)"

        self.stdout.write(f"Accuracy   : {grade}")
        self.stdout.write(
            "\nThe trained model is now active for demand predictions."
            "\nRun 'python manage.py train_models' again after adding more order data.\n"
        )

        # Invalidate in-process cache so next prediction uses new model
        try:
            from ml.predictor import invalidate_cache
            invalidate_cache()
        except Exception:
            pass
