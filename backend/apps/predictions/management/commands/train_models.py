"""
Management command: train_models

Trains 3 ML models (Random Forest, XGBoost, Prophet) using an 80/20 temporal
split, evaluates on 4 metrics (MAPE, MAE, RMSE, R²), and saves the best model.

Usage:
    python manage.py train_models
    python manage.py train_models --months 36
"""

import sys
import os
from django.core.management.base import BaseCommand  # type: ignore


class Command(BaseCommand):
    help = "Train 3 ML models (Random Forest, XGBoost, Prophet) and save the best one for demand prediction"

    def add_arguments(self, parser):
        parser.add_argument(
            "--months", type=int, default=36,
            help="Months of history to train on (default: 36)"
        )

    def handle(self, *args, **options):
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)

        self.stdout.write("\n=======================================================")
        self.stdout.write("  Paradise Spices -- ML Model Training Pipeline")
        self.stdout.write("  Models: Random Forest | XGBoost | Prophet")
        self.stdout.write("=======================================================\n")

        from ml.core.trainer import ModelTrainer

        trainer = ModelTrainer(n_months=options["months"])
        results = trainer.run()

        if not results:
            self.stdout.write(self.style.ERROR("No models were trained successfully."))  # type: ignore
            return

        # ── Results table (MAPE · MAE · RMSE · R²) ─────────────────────
        self.stdout.write("\n" + "=" * 72)
        self.stdout.write(
            f"  {'Model':<22} {'MAPE':>7}  {'MAE':>8}  {'RMSE':>8}  {'R²':>6}  {'Rank'}"
        )
        self.stdout.write("=" * 72)

        medals = ["[1st]", "[2nd]", "[3rd]"]
        for i, r in enumerate(results):
            rank   = medals[i] if i < 3 else f"  [{i+1}]"
            status = " <<< BEST" if i == 0 else ""
            r2_val = r.get("r2", 0)
            self.stdout.write(
                f"  {r['name']:<22} {r['mape']:>6.1f}%"
                f"  {r['mae']:>7.1f}u"
                f"  {r.get('rmse', 0):>7.1f}u"
                f"  {r2_val:>5.3f}"
                f"  {rank}{status}"
            )

        self.stdout.write("=" * 72)

        best = results[0]
        self.stdout.write(self.style.SUCCESS(  # type: ignore
            f"\nBest model : {best['name']}"
            f"\nMAPE       : {best['mape']:.1f}%"
            f"\nMAE        : {best.get('mae', 0):.1f} units"
            f"\nRMSE       : {best.get('rmse', 0):.1f} units"
            f"\nR² Score   : {best.get('r2', 0):.4f}"
            f"\nModel type : {best['type']}"
            f"\nTrain split: 80% train / 20% test"
            f"\n\nSaved to   : ml_models/best_model.pkl"
        ))

        mape_val = best["mape"]
        if mape_val < 10:
            grade = "Excellent (< 10% error)"
        elif mape_val < 20:
            grade = "Good (10-20% error)"
        elif mape_val < 35:
            grade = "Acceptable (20-35% error)"
        else:
            grade = "Needs more data (> 35% error)"

        self.stdout.write(f"Accuracy   : {grade}\n")
        self.stdout.write(
            "The trained model is now active for demand predictions.\n"
            "Run 'python manage.py train_models' again after adding more order data.\n"
        )

        try:
            from ml.core.predictor import invalidate_cache
            invalidate_cache()
        except Exception:
            pass
