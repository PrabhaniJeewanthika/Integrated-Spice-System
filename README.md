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
```text
backend/apps/accounts/          → JWT Auth, RBAC, User Management
backend/apps/predictions/       → ML Demand/Supply Prediction APIs
backend/apps/notifications/     → Notification Center, Services
backend/apps/backup/            → System Backup Service
backend/config/                 → Django Settings & URL Configuration
backend/ml_models/              → Trained ML Model Files
backend/.env.example            → Environment Configuration Template
backend/Dockerfile              → Docker Container Setup
