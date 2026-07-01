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

| Variable | Description | Required |
|---|---|---|
| `SECRET_KEY` | Django secret key — any long random string | Yes |
| `DEBUG` | `True` for dev, `False` for production | Yes |
| `ALLOWED_HOSTS` | Comma-separated hostnames | Yes |
| `DB_NAME` | PostgreSQL database name | Yes |
| `DB_USER` | PostgreSQL username | Yes |
| `DB_PASSWORD` | PostgreSQL password | Yes |
| `DB_HOST` | Database host (default: `localhost`) | Yes |
| `DB_PORT` | Database port (default: `5432`) | Yes |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | Yes |
| `FRONTEND_URL` | Frontend base URL for password reset emails | Yes |
| `EMAIL_BACKEND` | `smtp.EmailBackend` to send real emails, `console.EmailBackend` for dev | Yes |
| `EMAIL_HOST` | SMTP host (default: `smtp.gmail.com`) | Yes |
| `EMAIL_PORT` | SMTP port (default: `587`) | Yes |
| `EMAIL_USE_TLS` | Enable TLS (default: `True`) | Yes |
| `EMAIL_HOST_USER` | Gmail address | Yes |
| `EMAIL_HOST_PASSWORD` | Gmail App Password (not your Gmail login) | Yes |
| `DEFAULT_FROM_EMAIL` | Display name + email for outgoing mail | Yes |
| `NOTIFY_USER_ID` | Notify.lk user ID | Yes |
| `NOTIFY_API_KEY` | Notify.lk API key | Yes |
| `NOTIFY_SENDER_ID` | Notify.lk sender ID (default: `NotifyDEMO`) | Yes |
| `NOTIFY_SERVER_URL` | Notify.lk API endpoint | Yes |
| `GEMINI_API_KEY` | Google Gemini API key for AI forecasting (optional) | No |
| `WEATHER_API_KEY` | OpenWeatherMap API key for weather predictions (optional) | No |
| `CELERY_ALWAYS_EAGER` | `True` runs tasks synchronously without Redis (dev) | No |
| `REDIS_URL` | Redis broker URL (required if Celery eager is off) | No |

### Frontend (`frontend/.env`)

| Variable | Description | Required |
|---|---|---|
| `GENERATE_SOURCEMAP` | Set to `false` to suppress source map warnings from third-party packages | No |

---

## 📝 License & Academic Honesty
This project is submitted as an academic requirement for the Uva Wellassa University of Sri Lanka. All source code is the original work of the specified team members.
