# Integrated-Spice-System

Integrated Spice Operations System for **Spice Paradise** — a single connected
platform for raw material management, production tracking, product management,
supplier coordination, demand/supply prediction, and inventory updates.

## Tech Stack
- **Frontend:** React.js + Chakra UI
- **Backend:** Django + Django REST Framework (Sprint 2+)
- **Database:** PostgreSQL
- **Background tasks:** Celery + Redis
- **SMS:** Dialog Ideamart / Twilio
- **Deployment:** Docker

## Project Docs
- [`DEVELOPMENT_PLAN.md`](./DEVELOPMENT_PLAN.md) — full development plan
- [`GIT_BRANCHING_PLAN.md`](./GIT_BRANCHING_PLAN.md) — branch-wise workflow

## Sprint Progress
- **Sprint 1 ✅** — UI/UX & frontend setup (React + Chakra UI): responsive
  sign-in, role-based navigation, dashboard shell. See [`frontend/`](./frontend).
- Sprint 2 — Django + PostgreSQL auth (JWT + MFA)
- Sprint 3 — Inventory & production modules
- Sprint 4 — Suppliers & prediction
- Sprint 5 — Barcode, reports, integration & final testing

## Getting Started (Frontend)
```bash
cd frontend
npm install
npm start
```
App runs at http://localhost:3000
