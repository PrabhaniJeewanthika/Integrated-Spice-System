import os
import django  # type: ignore
import random
from decimal import Decimal

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from apps.products.models import Product  # noqa: E402
from apps.raw_materials.models import RawMaterial  # noqa: E402
from apps.suppliers.models import Supplier  # noqa: E402
from apps.predictions.models import DemandPrediction, SupplyPrediction  # noqa: E402
from django.db.utils import IntegrityError  # noqa: E402  # type: ignore

print("Seeding Predictions Data...")

# Clear existing predictions
DemandPrediction.objects.all().delete()  # type: ignore
SupplyPrediction.objects.all().delete()  # type: ignore

products = list(Product.objects.all())  # type: ignore
materials = list(RawMaterial.objects.all())  # type: ignore
suppliers = list(Supplier.objects.all())  # type: ignore

if not products or not materials:
    print("Error: No products or materials found. Run seed_spices.py first.")
    exit()

# Months to generate: Past (April, May) and Future (June, July, August)
months = [
    (2026, 4, True),
    (2026, 5, True),
    (2026, 6, False),
    (2026, 7, False),
    (2026, 8, False),
]

demand_preds = []

# Generate demand predictions for each product
for product in products:
    base_demand = random.randint(100, 1000)
    for year, month, has_actual in months:
        predicted = base_demand + random.randint(-50, 150)
        
        history = [float(max(10, predicted + random.randint(-100, 100))) for _ in range(6)]
        
        actual = None
        if has_actual:
            actual = max(10, predicted + random.randint(-50, 50))
            
        try:
            dp = DemandPrediction.objects.create(  # type: ignore
                product=product,
                year=year,
                month=month,
                predicted_qty=Decimal(str(predicted)),
                actual_qty=Decimal(str(actual)) if actual is not None else None,
                confidence=random.randint(70, 95),
                model_used="EWMA+Seasonal",
                history_used=history
            )
            demand_preds.append(dp)
            
            # For future months (e.g. current month June and beyond), generate Supply Predictions
            if not has_actual:
                num_materials = random.randint(1, 3)
                needed_mats = random.sample(materials, num_materials)
                
                for mat in needed_mats:
                    # Required = ~10% to 50% of the product quantity 
                    required_qty = Decimal(str(predicted * random.uniform(0.1, 0.5)))
                    current_stock = mat.current_stock or Decimal('0.0')
                    
                    shortfall = max(Decimal('0.0'), required_qty - current_stock)
                    
                    # Force some shortfalls for realistic testing
                    if random.random() < 0.3 and shortfall == 0:
                        shortfall = required_qty * Decimal('0.8')
                    
                    rec_supplier = random.choice(suppliers) if suppliers else None
                    
                    SupplyPrediction.objects.create(  # type: ignore
                        demand_prediction=dp,
                        material=mat,
                        required_qty=required_qty,
                        current_stock=current_stock,
                        shortfall=shortfall,
                        recommended_supplier=rec_supplier
                    )
        except IntegrityError:
            pass

print(f"Created {len(demand_preds)} Demand Predictions and related Supply Predictions!")
