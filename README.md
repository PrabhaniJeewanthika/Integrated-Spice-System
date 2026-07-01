# Integrated Spice Operations System (ISOS)

Welcome to the **Integrated Spice Operations System (ISOS)**, a comprehensive enterprise resource planning (ERP) and operational management solution designed for **Paradise Spices & Herbs**.

This system streamlines the entire lifecycle of spice production, from raw material procurement and inventory management to AI-driven demand forecasting, production tracking, and order fulfillment.

---

## 👥 Team Members & Contributions

This project was developed by the following undergraduate team:

| Name | Student ID | Email | Key Responsibilities |
| :--- | :--- | :--- | :--- |
| **K. N. P. J. Ananda** | UWU/IIT/22/049 | iit22049@std.uwu.ac.lk | Architecture, Dashboard, ML Demand/Supply Predictions (FastAPI), RBAC, JWT Auth, Settings, Deployment (Docker) |
| **U. H. D. K. Amarasena** | UWU/IIT/22/068 | iit22068@std.uwu.ac.lk | Raw Materials, Inventory, Production Batching, Barcodes, Reports (PDF/CSV), SMS Notifications |
| **D. M. A. M. Senevirathne**| UWU/IIT/22/071 | iit22071@std.uwu.ac.lk | Product & Recipe (BOM) Management, Supplier Evaluation/Ranking, Order Fulfillment, Purchase Management |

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
*   Node.js (v16+)
*   Python (3.9+)
*   MySQL or PostgreSQL Database

### 1. Backend (Django API) Setup
```bash
cd backend
python -m venv .venv
# Activate the virtual environment
# Windows: .venv\Scripts\activate
# Linux/Mac: source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env  # Update the .env file with your database credentials

python manage.py migrate
python manage.py runserver
```

### 2. Frontend (React UI) Setup
```bash
cd frontend
npm install
npm start
```
*The frontend will run on `http://localhost:3000` by default.*

### 3. AI Prediction Service (FastAPI) Setup
```bash
cd spice-ai-service
python -m venv .venv
# Activate the virtual environment
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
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
