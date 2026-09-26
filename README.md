# 🌿 Integrated Spice Operations System (ISOS)

![License](https://img.shields.io/badge/License-Academic-blue)
![React](https://img.shields.io/badge/Frontend-React%20%2B%20Chakra%20UI-61DAFB?logo=react&logoColor=white)
![Django](https://img.shields.io/badge/Backend-Django%20REST-092E20?logo=django&logoColor=white)
![Machine Learning](https://img.shields.io/badge/AI%2FML-XGBoost%20%7C%20Prophet-FF9900?logo=scikitlearn&logoColor=white)
![Database](https://img.shields.io/badge/Database-PostgreSQL-336791?logo=postgresql&logoColor=white)

An **AI-driven Enterprise Resource Planning (ERP) solution** developed to digitalize and integrate key operational processes within the Sri Lankan spice industry. 

Developed as a 3rd-Year Undergraduate Project at **Uva Wellassa University of Sri Lanka** for *Paradise Spices Products (Pvt) Ltd*.

---

## ✨ Key Features

- 📊 **Intelligent Demand Forecasting**: Utilizes **XGBoost (12.41% MAPE)**, Random Forest, and Prophet to accurately predict future product demand based on historical data and contextual factors.
- 📦 **BOM-Based Supply Planning**: Automatically translates forecasted product demand into raw-material requirements using the Bill of Materials (BOM), seamlessly identifying stock shortages.
- 🤝 **Smart Supplier Intelligence**: Evaluates and ranks suppliers based on multi-criteria metrics (lead time, reliability) to support data-driven procurement.
- 🏭 **End-to-End Production Tracking**: Manages everything from raw material procurement and inventory to production batches and customer order fulfillment.
- 🔔 **Automated Communications**: Integrated SMS notifications for supplier alerts and internal operational updates.
- 🔐 **Role-Based Access Control (RBAC)**: Secure JWT authentication with customized dashboards for Admins, Managers, and Staff.

## 🏗️ System Architecture

ISOS employs a monolithic yet highly modular three-tier architecture.

```mermaid
flowchart TD
    classDef clientTier fill:#e3f2fd,stroke:#1e88e5,stroke-width:2px,rx:10,ry:10;
    classDef serverTier fill:#fff3e0,stroke:#fb8c00,stroke-width:2px,rx:10,ry:10;
    classDef dataTier fill:#e8f5e9,stroke:#43a047,stroke-width:2px,rx:10,ry:10;

    UI["Web Dashboard\n(React + Chakra UI)"]:::clientTier
    API["Django REST API\n(Core Logic)"]:::serverTier
    Celery["Celery Workers\n(Async Tasks)"]:::serverTier
    ML["Embedded ML Engine\n(RF, XGBoost, Prophet)"]:::serverTier
    DB[("PostgreSQL\n(Relational DB)")]:::dataTier
    Redis[("Redis\n(Message Broker)")]:::dataTier

    UI <-->|HTTPS / REST| API
    API -.->|Enqueue Tasks| Celery
    API <-->|Invoke Models| ML
    Celery <-->|Train / Predict| ML
    API <-->|Read / Write| DB
    Celery <-->|Pub / Sub| Redis
```

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| **Frontend** | React.js, Chakra UI, React Router, Axios, Recharts |
| **Backend** | Python, Django, Django REST Framework, SimpleJWT |
| **AI / ML** | XGBoost, Random Forest, Prophet, Scikit-Learn, Pandas |
| **Database** | PostgreSQL |
| **Background Tasks**| Celery, Redis |
| **Deployment** | Docker, Docker Compose |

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
# Activate virtual environment (Windows: .venv\Scripts\activate | Mac/Linux: source .venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env  # Update variables in .env (Database credentials etc.)
python manage.py migrate
python manage.py runserver
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm start
```

## 👥 Project Team

Developed by undergraduates of the **Department of Computer Science and Informatics**, **Uva Wellassa University of Sri Lanka**:
* **K. N. P. J. Ananda** (`UWU/IIT/22/049`) - *Architecture, ML Models, API & Auth*
* **U. H. D. K. Amarasena** (`UWU/IIT/22/068`) - *Inventory, Production & Notifications*
* **D. M. A. M. Senevirathne** (`UWU/IIT/22/071`) - *Supplier Ranking, Orders & BOM*

**Academic Supervision:**
* Mr. M. R. M. Hanan (Supervisor)
* Mr. Y. E. Y. Amarasekara (Co-Supervisor)

---
*Built with ❤️ for the Sri Lankan Spice Industry.*