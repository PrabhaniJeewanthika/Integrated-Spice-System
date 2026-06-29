# Database — Paradise Spices & Herbs

## Folder Structure

```
database/
├── schema/
│   ├── postgresql.sql   PostgreSQL schema (production / Railway)
│   └── mysql.sql        MySQL / MariaDB schema (XAMPP local development)
├── seed/
│   └── sample_data.sql  Sample spice data (raw materials, products, orders, POs)
├── erd/
│   └── entities.md      Entity Relationship Diagram (all tables + relationships)
└── README.md            This file — setup instructions
```

---

## Option A — PostgreSQL (Production / Railway)

The backend is configured for PostgreSQL by default (`.env` has `DB_NAME`, `DB_USER`, etc.).

### 1. Create the database

```bash
psql -U postgres
CREATE DATABASE spice_db;
\q
```

### 2. Run Django migrations (creates all tables automatically)

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
```

### 3. Create admin user

```bash
python manage.py createsuperuser
```

### 4. Load sample data (optional)

```bash
psql -U postgres -d spice_db -f database/seed/sample_data.sql
```

### 5. Run seed script (comprehensive data)

```bash
python seed_full.py
```

---

## Option B — MySQL / XAMPP (Local Development)

### 1. Start XAMPP
Open XAMPP Control Panel → Start **Apache** and **MySQL**.

### 2. Create the database in phpMyAdmin
- Go to `http://localhost/phpmyadmin`
- Click **New** → name it `spice_db` → Collation: `utf8mb4_unicode_ci` → **Create**
- Click the `spice_db` database → **Import** → choose `database/schema/mysql.sql` → **Go**

Or via command line:
```bash
mysql -u root -p < database/schema/mysql.sql
```

### 3. Configure Django to use MySQL

Install the MySQL driver:
```bash
pip install mysqlclient
```

Update `backend/.env`:
```env
# Comment out the PostgreSQL block and add:
DB_ENGINE=django.db.backends.mysql
DB_NAME=spice_db
DB_USER=root
DB_PASSWORD=          # blank for XAMPP default
DB_HOST=localhost
DB_PORT=3306
```

Update `backend/config/settings.py` database block to read `DB_ENGINE`:
```python
DATABASES = {
    "default": {
        "ENGINE": os.getenv("DB_ENGINE", "django.db.backends.sqlite3"),
        "NAME": os.getenv("DB_NAME", BASE_DIR / "db.sqlite3"),
        "USER": os.getenv("DB_USER", ""),
        "PASSWORD": os.getenv("DB_PASSWORD", ""),
        "HOST": os.getenv("DB_HOST", "localhost"),
        "PORT": os.getenv("DB_PORT", "3306"),
    }
}
```

### 4. Run Django migrations

```bash
cd backend
python manage.py migrate
```

### 5. Load sample data

```bash
mysql -u root spice_db < database/seed/sample_data.sql
```

---

## Option C — SQLite (Zero-config, development only)

Remove the `DB_NAME` line from `backend/.env`. Django falls back to `backend/db.sqlite3` automatically.

```bash
cd backend
python manage.py migrate
python manage.py createsuperuser
python seed_full.py      # loads full sample data
```

---

## Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DB_NAME` | Database name | `spice_db` |
| `DB_USER` | Database user | `postgres` or `root` |
| `DB_PASSWORD` | Database password | `yourpassword` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` (PG) or `3306` (MySQL) |
| `SECRET_KEY` | Django secret key | long random string |
| `DEBUG` | Debug mode | `True` (dev) / `False` (prod) |
| `ALLOWED_HOSTS` | Comma-separated allowed hosts | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Frontend URL | `http://localhost:3000` |
| `REACT_APP_API_URL` | Backend API URL (frontend) | `http://localhost:8000/api` |

---

## API ↔ Database Mapping

| Frontend Page | API File | Backend App | Database Tables |
|--------------|----------|-------------|-----------------|
| Raw Materials | `api/rawMaterials.js` | `apps.raw_materials` | `raw_materials_rawmaterial`, `raw_materials_rawmaterialmovement` |
| Products | `api/products.js` | `apps.products` | `products_product`, `products_recipe` |
| Production | `api/production.js` | `apps.production` | `production_productionbatch`, `production_qualitycheck` |
| Orders | `api/orders.js` | `apps.orders` | `orders_order` |
| Suppliers | `api/suppliers.js` | `apps.suppliers` | `suppliers_supplier`, `suppliers_suppliermaterialprice`, `suppliers_smslog` |
| Purchase Orders | `api/purchases.js` | `apps.purchases` | `purchases_purchaseorder`, `purchases_purchaseorderitem` |
| Predictions | `api/predictions.js` | `apps.predictions` | `predictions_demandprediction`, `predictions_supplyprediction` |
| Notifications | `api/notifications.js` | `apps.notifications` | `notifications_notification` |
| Barcodes | `api/barcodes.js` | `apps.barcodes` | `barcodes_barcodelog` |
| Reports/Analytics | `api/reports.js` | `apps.reports` | (reads all tables — no own tables) |
| Backup | `api/backup.js` | `apps.backup` | `backup_backuprecord`, `backup_backupschedule` |

---

## Quick Start (Full Stack)

```bash
# 1. Backend
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python seed_full.py          # optional — loads sample data
python manage.py runserver   # runs on http://localhost:8000

# 2. Frontend (new terminal)
cd frontend
npm install
npm start                    # runs on http://localhost:3000
```

Login at `http://localhost:3000` with the superuser credentials you created.
