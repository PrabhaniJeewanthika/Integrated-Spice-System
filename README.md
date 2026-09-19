# Integrated Spice Operations System (ISOS)

Welcome to the **Integrated Spice Operations System (ISOS)**, a comprehensive enterprise resource planning (ERP) and operational management solution designed for **Paradise Spices & Herbs**.

This system streamlines the entire lifecycle of spice production, from raw material procurement and inventory management to AI-driven demand forecasting, production tracking, and order fulfillment.

---

## 👥 Team Members & Contributions

This project was developed by the following undergraduate team from Uva Wellassa University of Sri Lanka.

---

### K. N. P. J. Ananda — `UWU/IIT/22/049`
📧 iit22049@std.uwu.ac.lk

**Modules:** Dashboard · Demand & Supply Predictions · Notifications · Settings · JWT Auth · RBAC · ML Model Development · Celery Tasks · System Architecture · Deployment

**Backend Files:**
```
backend/apps/accounts/          → JWT Auth, RBAC, User Management
backend/apps/predictions/       → ML Demand/Supply Prediction APIs
backend/apps/notifications/     → Notification Center, Services
backend/apps/backup/            → System Backup Service
backend/config/                 → Django Settings & URL Configuration
backend/ml_models/              → Trained ML Model Files
backend/.env.example            → Environment Configuration Template
backend/Dockerfile              → Docker Container Setup
```

**Frontend Files:**
```
frontend/src/pages/Dashboard.js                        → Main Dashboard
frontend/src/pages/SignIn.js                           → Login Page
frontend/src/pages/ForgotPasswordPage.js               → Password Reset
frontend/src/pages/ResetPasswordPage.js                → Reset Flow
frontend/src/pages/RegisterPage.js                     → User Registration
frontend/src/features/predictions/PredictionsPage.js   → Demand Predictions UI
frontend/src/features/predictions/MLPlanningPage.js    → ML Planning UI
frontend/src/features/supply/SupplyPredictionPage.js   → Supply Prediction UI
frontend/src/features/notifications/NotificationsPage.js → Notifications UI
frontend/src/features/notifications/NotificationCenterPage.js → Notification Center
frontend/src/features/settings/SettingsPage.js         → System Settings
frontend/src/features/users/UserManagementPage.js      → User Management
frontend/src/features/analytics/AnalyticsPage.js       → Analytics Dashboard
frontend/src/features/backup/BackupPage.js             → Backup Management
frontend/src/context/AuthContext.js                    → Auth Context & JWT
frontend/src/routes/ProtectedRoute.js                  → Route Guard (RBAC)
frontend/src/layouts/DashboardLayout.js                → Main Layout
frontend/src/theme/index.js                            → Chakra UI Theme
frontend/src/api/client.js                             → Axios API Client
frontend/src/components/                               → Shared UI Components
```

**ML & AI Files:**
```
backend/ml/                     → ML Training Pipeline
backend/apps/predictions/services.py  → Prediction Service (LightGBM, EWMA)
backend/apps/predictions/ai_service.py → Gemini AI Integration
spice-ai-service/               → FastAPI AI Microservice
train_models.py                 → Model Training Script
generate_dataset.py             → Dataset Generation
```

---

### U. H. D. K. Amarasena — `UWU/IIT/22/068`
📧 iit22068@std.uwu.ac.lk

**Modules:** Raw Materials · Inventory · Production · Barcodes · Reports (PDF/CSV) · SMS Notifications

**Backend Files:**
```
backend/apps/raw_materials/     → Raw Material CRUD, Stock Control
backend/apps/production/        → Production Batches, Quality Checks
backend/apps/barcodes/          → Barcode Generation & Management
backend/apps/reports/           → Report Generation, Analytics Views
backend/apps/notifications/sms.py        → SMS Sending via Notify.lk
backend/apps/notifications/services.py  → Notification Services
backend/apps/raw_materials/management/commands/seed_inventory.py → Inventory Seed
backend/apps/raw_materials/management/commands/seed_bom.py       → BOM Seed
```

**Frontend Files:**
```
frontend/src/features/rawMaterials/RawMaterialsPage.js  → Raw Materials UI
frontend/src/features/production/ProductionPage.js      → Production Management UI
frontend/src/features/barcodes/BarcodesPage.js          → Barcode UI
frontend/src/features/reports/ReportsPage.js            → Reports UI (PDF/CSV)
frontend/src/features/notifications/SMSPage.js          → SMS Management UI
frontend/src/api/rawMaterials.js                        → Raw Materials API calls
frontend/src/api/production.js                          → Production API calls
frontend/src/api/reports.js                             → Reports API calls
frontend/src/api/barcodes.js                            → Barcodes API calls
```

---

### D. M. A. M. Senevirathne — `UWU/IIT/22/071`
📧 iit22071@std.uwu.ac.lk

**Modules:** Suppliers · Products · Orders · Purchases · Supplier Ranking · BOM/Recipe · Procurement

**Backend Files:**
```
backend/apps/suppliers/         → Supplier CRUD, Ranking, Evaluation
backend/apps/suppliers/services.py  → Supplier Scoring Logic
backend/apps/products/          → Product & Recipe (BOM) Management
backend/apps/orders/            → Order Management, Fulfillment
backend/apps/purchases/         → Purchase Orders, Procurement
backend/apps/suppliers/management/commands/seed_suppliers.py → Supplier Seed
backend/apps/orders/management/commands/seed_orders.py       → Order Seed
```

**Frontend Files:**
```
frontend/src/features/suppliers/SuppliersPage.js              → Suppliers UI
frontend/src/features/products/ProductsPage.js                → Products UI
frontend/src/features/orders/OrdersPage.js                    → Orders UI
frontend/src/features/supply/SupplierRecommendationPage.js    → Supplier Ranking UI
frontend/src/api/suppliers.js                                 → Suppliers API calls
frontend/src/api/products.js                                  → Products API calls
frontend/src/api/orders.js                                    → Orders API calls
frontend/src/api/purchases.js                                 → Purchases API calls
```

---

## 🚀 Key Features

*   **Advanced Dashboard:** Real-time analytics, critical alerts, and operational overviews.
*   **Role-Based Access Control (RBAC):** Secure access using JWT authentication with distinct roles (Admin, Manager, Staff).
*   **Inventory & Raw Materials:** Track stock levels, quality metrics, and automate reorder alerts.
*   **Production & BOM Management:** Manage product recipes (Bill of Materials), production batches, and track statuses.
*   **AI-Powered Predictions:** Machine Learning models (LightGBM/EWMA) forecasting future supply and demand trends.
*   **Supplier Management:** Evaluate, rank, and manage supplier relationships.
*   **Smart Barcoding:** Generate and scan barcodes for quick inventory tracking.
*   **SMS Notifications:** Automated SMS alerts via Notify.lk integration.
*   **Comprehensive Reporting:** Export operational reports as PDF and CSV.

---

## 🛠️ Technology Stack

*   **Frontend:** React.js, Chakra UI (Slate Dark Mode), React Router, Axios, Recharts
*   **Backend:** Python, Django, Django REST Framework, SimpleJWT
*   **AI & Prediction Service:** FastAPI, Pandas, LightGBM, Scikit-Learn
*   **Database:** MySQL / PostgreSQL
*   **Infrastructure:** Docker, Docker Compose, Celery, Redis (Background tasks)

---

## 💻 Getting Started (Local Development)

### Prerequisites
*   Node.js (v18+)
*   Python (3.10+)
*   PostgreSQL (v14+)
*   Git

---

### Step 1 — Clone the Repository

```bash
git clone https://github.com/PrabhaniJeewanthika/Integrated-Spice-System.git
cd Integrated-Spice-System
```

---

### Step 2 — Backend Setup (Django)

**Windows:**
```powershell
cd backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment
.venv\Scripts\activate

# Install all dependencies
pip install -r requirements.txt

# Setup environment variables
copy .env.example .env

# Run database migrations
python manage.py migrate

# (Optional) Create admin user
python manage.py createsuperuser

# Start backend server
python manage.py runserver
```

**Mac / Linux:**
```bash
cd backend

python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt

cp .env.example .env

python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

> Backend runs on `http://localhost:8000`

---

### Step 3 — Frontend Setup (React)

Open a **new terminal**:

```bash
cd frontend

# Install all dependencies
npm install

# Start frontend dev server
npm start
```

> Frontend runs on `http://localhost:3000`

---

### Step 4 — (Optional) Seed Sample Data

```bash
# Inside backend/ with venv activated:
python manage.py seed_suppliers
python manage.py seed_orders
```

---

### Full Dependencies List

**Backend (Python packages):**
```
Django==5.0.6
djangorestframework==3.15.1
djangorestframework-simplejwt==5.3.1
django-cors-headers==4.3.1
python-dotenv==1.0.1
psycopg2-binary==2.9.9
bcrypt==5.0.0
pyotp==2.9.0
gunicorn==22.0.0
whitenoise==6.7.0
dj-database-url==2.2.0
celery==5.4.0
redis==5.0.4
scikit-learn>=1.4.2
xgboost>=2.0.3
lightgbm>=4.3.0
prophet>=1.1.5
pandas>=2.2.2
numpy>=1.26.4
joblib>=1.4.2
statsmodels>=0.14.2
plotly>=5.0.0
google-generativeai==0.7.2
Pillow>=10.3.0
requests>=2.31.0
```

**Frontend (npm packages):**
```
react@18.3.1
react-dom@18.3.1
react-router-dom@6.26.0
react-scripts@5.0.1
@chakra-ui/react@2.8.2
@emotion/react@11.11.4
@emotion/styled@11.11.5
framer-motion@11.3.0
axios@1.17.0
recharts@3.8.1
react-icons@5.2.1
react-hotkeys-hook@5.3.3
html5-qrcode@2.3.8
jsbarcode@3.12.3
qrcode.react@4.2.0
jspdf@4.2.1
jspdf-autotable@5.0.8
html2canvas@1.4.1
file-saver@2.0.5
xlsx@0.18.5
```

---

## 📂 Project Structure

```text
integrated-spice-system/
│
├── backend/                  # Django REST Framework Backend
│   ├── apps/                 # Django Applications (accounts, production, etc.)
│   ├── config/               # Project Configurations
│   └── manage.py             
│
├── frontend/                 # React.js Frontend
│   ├── src/
│   │   ├── api/              # Axios Interceptors & Endpoints
│   │   ├── components/       # Reusable UI Components
│   │   ├── features/         # Feature-based Modules (orders, suppliers, etc.)
│   │   ├── layouts/          # Dashboard & Auth Layouts
│   │   └── theme/            # Chakra UI Custom Theme
│   └── package.json          
│
├── spice-ai-service/         # FastAPI Microservice for ML Predictions
│   ├── ml/                   # Model Training & Inference Logic
│   └── main.py               
│
└── docker-compose.yml        # Docker configuration for production
```

---

## ⚙️ Environment Variables

> Copy `backend/.env.example` to `backend/.env` and fill in your values. Never commit `.env` files.

### Backend (`backend/.env`)

```env
# ─────────────────────────────────────────────────────────────────────────────
# ISOS Backend — Environment Variables
# Copy this file to .env and fill in your local values.
#   Windows : copy .env.example .env
#   Mac/Linux: cp .env.example .env
# .env is git-ignored — secrets are NEVER committed.
# ─────────────────────────────────────────────────────────────────────────────

# Django core
DEBUG=True
SECRET_KEY=change-me-to-any-long-random-string-for-local-dev
ALLOWED_HOSTS=localhost,127.0.0.1

# ── Database (PostgreSQL) ──────────────────────────────────────────────────────
# If DB_NAME is left blank the project falls back to SQLite automatically.
DB_NAME=spice_db
DB_USER=postgres
DB_PASSWORD=Pja@049
DB_HOST=localhost
DB_PORT=5432

# ── CORS ──────────────────────────────────────────────────────────────────────
CORS_ALLOWED_ORIGINS=http://localhost:3000

# ── Frontend URL (used in password-reset emails) ──────────────────────────────
FRONTEND_URL=http://localhost:3000

# ── Email ─────────────────────────────────────────────────────────────────────
# In dev, leave EMAIL_BACKEND as console — reset emails print to terminal.
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=iitprojects028@gmail.com
EMAIL_HOST_PASSWORD=bpot qfzg ubry txne
DEFAULT_FROM_EMAIL=Paradise Spices <iitprojects028@gmail.com>

# ── SMS — Notify.lk ─────────────────────────────────────────────────────────────
# Leave blank in dev — SMS will be printed to terminal (not actually sent).
NOTIFY_USER_ID=32190
NOTIFY_API_KEY=Hc3zILbsxwoze2d0onBi
NOTIFY_SENDER_ID=NotifyDEMO
NOTIFY_SERVER_URL=https://app.notify.lk/api/v1/send

# ── AI Demand Forecasting — Google Gemini ─────────────────────────────────────
# Leave blank to use EWMA-only predictions. Free key: https://aistudio.google.com
GEMINI_API_KEY=

# ── Weather — OpenWeatherMap ───────────────────────────────────────────────────
# Free tier: 1,000 API calls/day  |  https://openweathermap.org/api
# Used for live temperature & rainfall in demand predictions.
WEATHER_API_KEY=

# ── Celery / Redis ────────────────────────────────────────────────────────────
# Tasks run synchronously in dev when CELERY_ALWAYS_EAGER=True (no Redis needed).
CELERY_ALWAYS_EAGER=True
REDIS_URL=redis://localhost:6379/0
```

### Frontend (`frontend/.env`)

```env
GENERATE_SOURCEMAP=false
```

---

## 📝 License & Academic Honesty
This project is submitted as an academic requirement for the Uva Wellassa University of Sri Lanka. All source code is the original work of the specified team members.
   
 