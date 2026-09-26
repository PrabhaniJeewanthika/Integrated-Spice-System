from pathlib import Path

readme = r"""# 🌿 Integrated Spice Operations System (ISOS)

![License](https://img.shields.io/badge/License-Academic-blue)
![React](https://img.shields.io/badge/Frontend-React%20%2B%20Chakra%20UI-61DAFB?logo=react&logoColor=white)
![Django](https://img.shields.io/badge/Backend-Django%20REST-092E20?logo=django&logoColor=white)
![Machine Learning](https://img.shields.io/badge/AI%2FML-XGBoost%20%7C%20Prophet-FF9900?logo=scikitlearn&logoColor=white)
![Database](https://img.shields.io/badge/Database-PostgreSQL-336791?logo=postgresql&logoColor=white)

An **AI-driven Enterprise Resource Planning (ERP) solution** developed to digitalize and integrate key operational processes within the Sri Lankan spice industry.

Developed as a 3rd-Year Undergraduate Project at **Uva Wellassa University of Sri Lanka** for **Paradise Spices Products (Pvt) Ltd**.

---

## ✨ Key Features

- 📊 **Intelligent Demand Forecasting**: Utilizes **XGBoost (12.41% MAPE)**, Random Forest, and Prophet to predict future product demand based on historical data and contextual factors.
- 📦 **BOM-Based Supply Planning**: Automatically translates forecasted product demand into raw-material requirements using the Bill of Materials (BOM), identifying stock shortages.
- 🤝 **Smart Supplier Intelligence**: Evaluates and ranks suppliers using criteria such as lead time and reliability to support data-driven procurement.
- 🏭 **End-to-End Production Tracking**: Manages raw material procurement, inventory, production batches, and customer order fulfillment.
- 🔔 **Automated Communications**: Supports SMS notifications for supplier alerts and internal operational updates.
- 🔐 **Role-Based Access Control (RBAC)**: Secure JWT authentication with customized access for Admins, Managers, and Staff.

---

## 🏗️ System Architecture

ISOS uses a modular architecture integrating the React frontend, Django REST backend, machine-learning components, PostgreSQL database, and Celery/Redis background processing.

```mermaid
flowchart TD
    classDef clientTier fill:#e3f2fd,stroke:#1e88e5,stroke-width:2px;
    classDef serverTier fill:#fff3e0,stroke:#fb8c00,stroke-width:2px;
    classDef dataTier fill:#e0f2f1,stroke:#00897b,stroke-width:2px;
    classDef externalTier fill:#f5f5f5,stroke:#757575,stroke-width:2px,stroke-dasharray:5 5;

    UI["Web Dashboard<br/>(React + Chakra UI)"]:::clientTier

    API["Django REST API<br/>(Core Business Logic)"]:::serverTier
    Celery["Celery Workers<br/>(Background / Async Tasks)"]:::serverTier
    ML["AI / ML Prediction Components<br/>(LightGBM, XGBoost, RF, Prophet, EWMA)"]:::serverTier

    DB[("PostgreSQL<br/>(Relational Database)")]:::dataTier
    Redis[("Redis<br/>(Message Broker / Cache)")]:::dataTier

    Gemini["Google Gemini API"]:::externalTier
    SMS["Dialog ideamart<br/>(SMS Gateway)"]:::externalTier
    Weather["OpenWeatherMap API"]:::externalTier

    UI <-->|HTTPS / REST| API
    API -->|Queue Tasks| Celery
    API <-->|Prediction Requests| ML
    Celery <-->|Train / Predict| ML
    API <-->|Read / Write| DB
    Celery <-->|Task Queue| Redis

    ML <-->|AI Context| Gemini
    ML <-->|Weather Data| Weather
    Celery -->|Send Alerts| SMS
```

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| **Frontend** | React.js, Chakra UI, React Router, Axios, Recharts |
| **Backend** | Python, Django, Django REST Framework, SimpleJWT |
| **AI / ML** | XGBoost, Random Forest, LightGBM, Prophet, EWMA, Scikit-Learn, Pandas |
| **AI Integration** | Google Gemini |
| **Database** | PostgreSQL |
| **Background Tasks** | Celery, Redis |
| **External Services** | Dialog ideamart, OpenWeatherMap |
| **Deployment** | Docker, Docker Compose |

---

## 🚀 Getting Started (Local Development)

### 1. Clone the Repository

```bash
git clone https://github.com/PrabhaniJeewanthika/Integrated-Spice-System.git
cd Integrated-Spice-System
```

### 2. Backend Setup

```bash
cd backend

python -m venv .venv
```

**Windows:**

```powershell
.venv\Scripts\activate
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

Install the dependencies:

```bash
pip install -r requirements.txt
```

Create the environment file:

**Windows:**

```powershell
copy .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Then run the database migrations and development server:

```bash
python manage.py migrate
python manage.py runserver
```

Backend:

```text
http://localhost:8000
```

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
npm start
```

Frontend:

```text
http://localhost:3000
```

---

## 📂 Main Project Structure

```text
integrated-spice-system/
│
├── backend/
│   ├── apps/
│   ├── config/
│   ├── ml/
│   ├── ml_models/
│   └── manage.py
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── features/
│   │   ├── layouts/
│   │   └── theme/
│   └── package.json
│
├── spice-ai-service/
│   ├── ml/
│   └── main.py
│
└── docker-compose.yml
```

---

## 👥 Project Team

Developed by undergraduates of the **Department of Computer Science and Informatics**, **Uva Wellassa University of Sri Lanka**:

### K. N. P. J. Ananda
**Registration No:** `UWU/IIT/22/049`

**Main Contributions:**  
System Architecture · Dashboard · Demand & Supply Predictions · ML Model Development · Authentication · RBAC · Notifications · Celery Tasks · Deployment

### U. H. D. K. Amarasena
**Registration No:** `UWU/IIT/22/068`

**Main Contributions:**  
Raw Materials · Inventory · Production · Reports · SMS Notifications

### D. M. A. M. Senevirathne
**Registration No:** `UWU/IIT/22/071`

**Main Contributions:**  
Suppliers · Products · Orders · Purchases · Supplier Ranking · BOM / Recipe · Procurement

---

## 🎓 Academic Supervision

**Supervisor:** Mr. M. R. M. Hanan  
**Co-Supervisor:** Mr. Y. E. Y. Amarasekara

---

## 🔒 Security

Sensitive configuration values such as database passwords, email credentials, API keys, and secret keys must be stored in local `.env` files.

**Never commit `.env` files or real credentials to GitHub.**

Use `.env.example` only to document the required environment variable names with placeholder values.

---

## 📝 License & Academic Use

This project was developed as an academic requirement of **Uva Wellassa University of Sri Lanka**.

The source code and project materials are intended for academic and demonstration purposes.

---

### 🌶️ Built for the Sri Lankan Spice Industry
"""

path = Path("/mnt/data/README.md")
path.write_text(readme, encoding="utf-8")
print(f"Created {path}")
