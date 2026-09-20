import random
from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.products.models import Product
from apps.production.models import ProductionBatch

class Command(BaseCommand):
    help = "Seed mock production batches for analytics charts"

    def handle(self, *args, **kwargs):
        ProductionBatch.objects.all().delete()
        products = list(Product.objects.all())
        if not products:
            self.stdout.write("No products found.")
            return

        stages = ["MIXING", "PACKAGING", "QUALITY_CHECK", "COMPLETED", "CANCELLED"]
        now = timezone.now()
        
        batches = []
        # Generate 200 batches over the last 12 months
        for i in range(200):
            days_ago = random.randint(1, 360)
            started = now - timedelta(days=days_ago)
            
            # Most older ones are completed
            if days_ago > 30:
                stage = "COMPLETED" if random.random() < 0.9 else "CANCELLED"
            else:
                stage = random.choice(stages)
                
            completed = None
            if stage in ["COMPLETED", "CANCELLED"]:
                completed = started + timedelta(days=random.randint(1, 5))
                
            product = random.choice(products)
            
            batches.append(ProductionBatch(
                product=product,
                planned_qty=random.uniform(100, 1000),
                actual_qty=random.uniform(90, 1000) if stage == "COMPLETED" else None,
                stage=stage,
                schedule_date=started.date()
            ))
            
        # We need to bulk_create then update started_at and completed_at because auto_now_add overrides bulk_create sometimes
        ProductionBatch.objects.bulk_create(batches)
        
        # update dates manually
        for batch, obj in zip(batches, ProductionBatch.objects.all().order_by('id')):
            obj.started_at = batch.schedule_date # cheat
            obj.completed_at = batch.completed_at
            obj.save(update_fields=['started_at', 'completed_at'])
            
        self.stdout.write(f"Successfully seeded {len(batches)} production batches.")
