# Integrated Spice Operations System (ISOS)

**Paradise Spices & Herbs (Pvt) Ltd** · IIT Group Project 21 · Sprint 5 (Final)

A full-stack enterprise operations platform covering raw material inventory, production scheduling, supplier management, order processing, ML-based demand forecasting, barcode scanning, automated reporting, SMS notifications, and system backup — built for a Sri Lankan spice manufacturer.

---

## Live Trial

| Service | URL |
|---------|-----|
| Frontend | https://isos-frontend.onrender.com |
| Backend API | https://isos-backend.onrender.com/api |

**Demo accounts**

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Admin — full access |
| `staff` | `staff123` | Production Staff |
| `order` | `order123` | Order Manager |

> The free tier sleeps after 15 min of inactivity. First request after sleep takes ~30 seconds — wait and refresh.

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|-----------|---------|---------|
| React | 18.3.1 | UI framework |
| Chakra UI | v2.8.2 | Component library |
| React Router | v6 | SPA routing + role guards |
| Recharts | v3 | Charts and data visualisations |
| Axios | v1 | HTTP client with JWT interceptors |
| JsBarcode | v3 | Barcode generation (Code128/EAN-13) |
| html5-qrcode | v2 | Live camera barcode scanner |
| qrcode.react | v4 | QR code rendering |
| jsPDF + autotable | v4 | PDF report exports |
| XLSX | v0.18 | Excel report exports |

### Backend
| Technology | Version | Purpose |
|-----------|---------|---------|
| Django | 5.0.6 | Web framework |
| Django REST Framework | 3.15 | REST API |
| SimpleJWT | 5.3 | JWT auth + token blacklist |
| PostgreSQL | 18 | Primary database |
| Gunicorn | 22 | Production WSGI server |
| WhiteNoise | 6.7 | Static file serving |
| pyotp | 2.9 | TOTP multi-factor authentication |
| bcrypt | 5.0 | Password hashing |
| Celery + Redis | 5.4 | Background tasks |
| Pillow | 10+ | Image uploads |
| Twilio | 9+ | SMS notifications |

### ML / AI
| Technology | Purpose |
|-----------|---------|
| LightGBM ≥ 4.3 | Primary demand prediction model |
| XGBoost ≥ 2.0 | Secondary ML model |
| Prophet ≥ 1.1 | Time-series forecasting |
| scikit-learn ≥ 1.4 | Model evaluation |
| EWMA + Seasonal | Statistical fallback (Sri Lankan festival calendar) |
| Google Gemini 1.5 Flash | AI-enhanced forecast fine-tuning (free tier) |

### Infrastructure
| Technology | Purpose |
|-----------|---------|
| Render | Production hosting (PaaS) |
| Docker (multi-stage) | Backend + frontend containers |
| Nginx Alpine | Frontend static file server |
| AWS S3 (optional) | Cloud backup storage |

---

## Modules

| # | Module | Roles | Key Features |
|---|--------|-------|-------------|
| 1 | **Dashboard** | All | KPI cards, revenue chart, order status, production overview, low-stock alerts |
| 2 | **Raw Materials** | Admin, Staff | CRUD, image upload, barcode, stock levels, expiry dates, movement ledger, manual adjustment |
| 3 | **Suppliers** | Admin, Staff | CRUD, material price matrix, availability, reliability score, supplier ranking, SMS |
| 4 | **Products** | Admin, Staff | CRUD, image upload, barcode, Bill of Materials (recipe editor), performance metrics |
| 5 | **Production** | Admin, Staff | Batch scheduling, stage tracking (Mixing→QC→Done), quality check grading |
| 6 | **Orders** | Admin, Order Mgr | CRUD, customer details, workflow, payment tracking, Kanban view, analytics |
| 7 | **Purchases** | Admin | Purchase orders, line items, received qty tracking, supplier linking |
| 8 | **Predictions** | Admin, Staff | 3-layer ML pipeline (LightGBM + EWMA + Gemini), confidence score, accuracy tracking |
| 9 | **Supply Plan** | Admin, Staff | Material requirements from BOM × forecast, shortfall alerts, supplier recommendations |
| 10 | **Notifications** | Admin, Staff | Unified notification center, mark read, SMS/email delivery status |
| 11 | **SMS** | Admin, Staff | Twilio SMS — purchase request, delivery reminder, low stock alert, order update |
| 12 | **Reports** | Admin | 17 report types, PDF + Excel export — inventory, production, supplier, sales, predictions |
| 13 | **Analytics** | Admin | KPI dashboard, revenue trends, demand heatmap, distribution charts |
| 14 | **Barcodes** | Admin, Staff | Live camera scanner, barcode generator, scan-to-stock, scan audit log |
| 15 | **Backup** | Admin | Manual + scheduled backup (ZIP + JSON fixture), optional S3 cloud upload, restore |
| 16 | **Users** | Admin | User directory, role management, activity log, account lock status |
| 17 | **Settings** | All | Company profile, MFA setup, password policy, SMS/email config, session policy |

---

## Repository Layout

```
integrated-spice-system/
├── frontend/
│   ├── src/
│   │   ├── api/                   # Axios API clients (one per module)
│   │   ├── components/            # Shared: ConfirmDialog, PageHeader, SectionCard, BarcodeScanner
│   │   ├── context/               # AuthContext (JWT state)
│   │   ├── features/              # Page components (one folder per module)
│   │   │   ├── analytics/
│   │   │   ├── backup/
│   │   │   ├── barcodes/
│   │   │   ├── notifications/     # NotificationsPage + SMSPage
│   │   │   ├── orders/
│   │   │   ├── predictions/
│   │   │   ├── production/
│   │   │   ├── products/
│   │   │   ├── rawMaterials/
│   │   │   ├── reports/
│   │   │   ├── settings/
│   │   │   ├── suppliers/
│   │   │   ├── supply/
│   │   │   └── users/
│   │   ├── layouts/               # DashboardLayout (sidebar + topbar)
│   │   ├── pages/                 # Dashboard, SignIn, Register, ForgotPassword, ResetPassword
│   │   ├── routes/                # ProtectedRoute (role guard)
│   │   └── theme/                 # ISOS Chakra theme (Spice Green / Turmeric Gold / Cinnamon Brown)
│   └── package.json
│
├── backend/
│   ├── apps/
│   │   ├── accounts/              # User, ActivityLog, SystemConfig — JWT auth, MFA, RBAC
│   │   ├── raw_materials/         # RawMaterial, RawMaterialMovement
│   │   ├── suppliers/             # Supplier, SupplierMaterialPrice, SMSLog
│   │   ├── products/              # Product, Recipe (BOM)
│   │   ├── production/            # ProductionBatch, QualityCheck
│   │   ├── orders/                # Order
│   │   ├── purchases/             # PurchaseOrder, PurchaseOrderItem
│   │   ├── predictions/           # DemandPrediction, SupplyPrediction — ML pipeline + Gemini AI
│   │   ├── reports/               # Query-only views — 17 report + 4 analytics endpoints
│   │   ├── notifications/         # Notification center + Twilio SMS service
│   │   ├── barcodes/              # BarcodeLog — scan audit trail
│   │   └── backup/                # BackupSchedule, BackupRecord — ZIP backup service
│   ├── config/                    # settings.py, urls.py, celery.py
│   ├── ml/                        # ML predictor (loads best_model.pkl)
│   ├── ml_models/                 # Trained model artifacts
│   ├── seed_full.py               # Full demo data seeder (POs, batches, movements)
│   ├── requirements.txt
│   └── manage.py
│
├── database/
│   ├── schema/postgresql.sql      # Raw DDL
│   └── seed/sample_data.sql       # Sample data SQL
│
├── render.yaml                    # Render deployment blueprint
└── CLAUDE.md                      # Engineering standards for this project
```

---

## Getting Started (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 14+ (or use SQLite fallback)

### 1 — Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
copy .env.example .env         # then edit .env with your DB credentials
```

Minimum `.env` for local dev:
```
DEBUG=True
SECRET_KEY=any-local-secret-key
DB_NAME=spice_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
REACT_APP_API_URL=http://localhost:8000/api
```

```bash
# Apply migrations
python manage.py migrate

# Seed demo data (creates accounts + full 24-month dataset)
python manage.py seed_demo

# Start server
python manage.py runserver
```

API available at: http://localhost:8000/api

### 2 — Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure API URL
# Create frontend/.env:
echo REACT_APP_API_URL=http://localhost:8000/api > .env
echo GENERATE_SOURCEMAP=false >> .env

# Start dev server
npm start
```

App runs at: http://localhost:3000

### Demo credentials (after seed_demo)

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Admin |
| `staff` | `staff123` | Production Staff |
| `order` | `order123` | Order Manager |

---

## Deploy to Render

The repo includes `render.yaml` — a Render Blueprint that creates all services automatically.

1. Push code to GitHub
2. Log in to **render.com**
3. Click **New → Blueprint** → connect your repo
4. Render detects `render.yaml` and creates:
   - `isos-backend` — Python web service (Django)
   - `isos-frontend` — React static site
   - `isos-db` — PostgreSQL (free tier, 90-day trial)
5. First deploy takes ~8 minutes. Demo data is seeded automatically on first boot.

See the full deployment guide in the project wiki or ask in the team channel.

---

## API Endpoints

| Prefix | Purpose |
|--------|---------|
| `/api/auth/` | Login, logout, register, MFA, password reset, user management |
| `/api/raw-materials/` | CRUD + stock adjustment + movement history |
| `/api/products/` | CRUD + recipe (BOM) management |
| `/api/production/` | Production batches + quality checks |
| `/api/suppliers/` | CRUD + material pricing + SMS |
| `/api/orders/` | CRUD + analytics |
| `/api/purchases/` | Purchase orders + line items |
| `/api/predictions/` | Demand forecasting + supply planning |
| `/api/reports/` | 17 report endpoints + 4 analytics endpoints |
| `/api/notifications/` | Notification center CRUD + mark-read |
| `/api/barcodes/` | Scan + generate + audit log |
| `/api/backup/` | Create + restore + schedule + history |

All endpoints require `Authorization: Bearer <access_token>` except `/api/auth/login/`, `/api/auth/register/`, and `/api/auth/health/`.

---

## Security

- JWT authentication — access token 60 min, refresh token 7 days (30 days with Remember Me)
- Token blacklist on every refresh rotation
- BCrypt password hashing (PBKDF2 auto-upgrade on next login)
- Account lockout after 5 failed attempts (15-minute cooldown)
- TOTP multi-factor authentication (pyotp)
- Role-based access control — Admin / Production Staff / Order Manager
- HTTPS enforced in production (HSTS 1 year, SSL redirect, secure cookies)
- API throttling — 60 req/min (anon), 300 req/min (authenticated), 5 req/min (auth burst)
- All secrets in `.env` (gitignored) — never in code or logs

---

## Database

**17 tables across 12 Django apps**

```
accounts_user                  suppliers_supplier
accounts_activitylog           suppliers_suppliermaterialprice
accounts_systemconfig          suppliers_smslog
raw_materials_rawmaterial      orders_order
raw_materials_rawmaterialmovement
products_product               purchases_purchaseorder
products_recipe                purchases_purchaseorderitem
production_productionbatch     predictions_demandprediction
production_qualitycheck        predictions_supplyprediction
                               notifications_notification
                               barcodes_barcodelog
                               backup_backupschedule
                               backup_backuprecord
```

Local: `DB_NAME=spice_db`, `DB_USER=postgres`

---

## ML Prediction Pipeline

Demand forecasting uses a 3-layer pipeline:

```
Layer 1 (Primary)   : Trained ML model (LightGBM / XGBoost / Prophet)
                      Loaded from ml_models/best_model.pkl
                      Train: python manage.py train_models

Layer 2 (Secondary) : EWMA + Seasonal blend (always runs)
                      α=0.30, Sri Lankan festival boosts
                      (April +35%, December +30%, November +18%)

Layer 3 (Optional)  : Google Gemini 1.5 Flash AI fine-tuning
                      Set GEMINI_API_KEY in .env to enable

Final blend : 70% ML + 30% EWMA  (when model trained)
              80% EWMA + 20% AI  (Gemini layer)
Accuracy    : 33.1% MAPE (disclosed to users)
```

---

## Key Commands

```bash
# Backend
python manage.py migrate
python manage.py seed_demo            # seed all demo data (runs once)
python manage.py seed_all             # re-seed everything (wipes data tables)
python manage.py seed_users           # create admin/staff/order accounts
python manage.py train_models         # train LightGBM/XGBoost/Prophet on order history
python manage.py createsuperuser
python manage.py runserver

# Frontend
npm start                             # dev server at localhost:3000
npm run build                         # production build

# Code quality (should show 0 warnings)
npx eslint src
python manage.py check
python manage.py check --deploy
```

---

## Sprint History

| Sprint | Deliverables |
|--------|-------------|
| Sprint 1 | React setup, Chakra UI, role-based navigation, dashboard shell, auth pages |
| Sprint 2 | Django + PostgreSQL, custom User model, JWT auth, MFA, RBAC, password reset |
| Sprint 3 | Raw Materials, Products (BOM), Production (batches + QC), Suppliers |
| Sprint 4 | Orders, Predictions (EWMA + ML), Supply Plan, Notifications, SMS (Twilio) |
| Sprint 5 | Barcodes, Reports (17 types), Analytics, Backup, User Management, Settings, Render deployment, 0-warning build |

---

## Team

**IIT Group Project 21 — Paradise Spices & Herbs (Pvt) Ltd**

---

## License

Private — IIT academic project. Not for redistribution.
