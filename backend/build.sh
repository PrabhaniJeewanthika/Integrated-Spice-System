#!/usr/bin/env bash
# exit on error
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate
python seed_full.py
python -c "from django.contrib.auth import get_user_model; User = get_user_model(); User.objects.filter(username='admin').exists() or User.objects.create_superuser('admin', 'admin@example.com', 'admin123')"

# Import historical CSV sales data into DB (skips already-imported rows)
echo "Importing historical sales CSV..."
python manage.py import_sales_csv ml/dataset/kuliyapitiya_client_sales_data.csv || echo "CSV import failed or already imported — continuing."

# Train ML models on the imported data
echo "Training ML models..."
python manage.py train_models || echo "ML training failed — predictions will fall back to EWMA."
