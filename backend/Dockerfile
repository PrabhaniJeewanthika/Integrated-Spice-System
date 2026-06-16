FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1

WORKDIR /app

# System deps for Pillow, psycopg2, Prophet
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev libffi-dev build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .

# Create media and static directories
RUN mkdir -p media staticfiles ml_models

# Collect static files at build time (uses default SECRET_KEY fallback)
RUN python manage.py collectstatic --noinput

EXPOSE 8000
