FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1

WORKDIR /app

# System deps for psycopg2, Pillow, Prophet, LightGBM
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev libffi-dev build-essential libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install --no-cache-dir -r requirements.txt

COPY . .

RUN mkdir -p media staticfiles ml_models

# Dummy SECRET_KEY so collectstatic works at build time without a real .env
ENV SECRET_KEY=build-time-placeholder
RUN python manage.py collectstatic --noinput

EXPOSE 8000

CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000"]
