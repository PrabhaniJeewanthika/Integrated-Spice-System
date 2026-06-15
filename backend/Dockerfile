FROM python:3.11-slim

WORKDIR /app

# System deps for Pillow, psycopg2, Prophet
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev libffi-dev build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Create media and static directories
RUN mkdir -p media staticfiles ml_models

EXPOSE 8000
