# Backend — Integrated Spice Operations System

Django + Django REST Framework backend for **Spice Paradise**.
This is the **Sprint 2** deliverable: project setup, custom user model with
roles, JWT authentication, and role-based access control.

## Tech Stack
- **Django** + **Django REST Framework**
- **SimpleJWT** for token authentication
- **PostgreSQL** (falls back to SQLite if no DB env vars are set)
- **django-cors-headers** (allows the React frontend to call the API)
- **python-dotenv** for environment configuration

## Getting Started

```bash
cd backend

# 1. Create & activate a virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
copy .env.example .env        # Windows  (cp on macOS/Linux)
# Edit .env — leave DB_NAME blank to use SQLite for quick local dev.

# 4. Run migrations
python manage.py makemigrations
python manage.py migrate

# 5. Seed demo users (admin / staff / order)
python manage.py seed_users

# 6. Run the server
python manage.py runserver
```

API base URL: **http://localhost:8000/api/**

## Auth Endpoints

| Method | Endpoint              | Auth | Description                                   |
|--------|-----------------------|------|-----------------------------------------------|
| POST   | `/api/auth/login/`    | No   | Login → returns `access`, `refresh`, `user`   |
| POST   | `/api/auth/refresh/`  | No   | Exchange refresh token for a new access token |
| GET    | `/api/auth/me/`       | Yes  | Current user's profile                        |
| GET    | `/api/auth/health/`   | No   | API health check                              |

### Example login
```bash
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"admin\",\"password\":\"admin123\"}"
```
Response:
```json
{
  "access": "<jwt>",
  "refresh": "<jwt>",
  "user": { "id": 1, "username": "admin", "name": "System Admin", "role": "Admin", "mfa_enabled": false }
}
```

## Demo Accounts
| Username | Password | Role             |
|----------|----------|------------------|
| admin    | admin123 | Admin            |
| staff    | staff123 | Production Staff |
| order    | order123 | Order Manager    |

## Role-Based Access
- `apps/accounts/permissions.py` provides `IsAdmin` and a generic `HasRole`
  permission. Future module views (inventory, suppliers, etc.) will use these
  to restrict access by role.

## Project Structure
```
backend/
├── manage.py
├── requirements.txt
├── .env.example
├── config/                  # project settings, urls, wsgi/asgi
└── apps/
    └── accounts/            # custom User, JWT auth, roles
        ├── models.py        # User(role, mfa_enabled)
        ├── serializers.py   # login + user serializers
        ├── views.py         # login / me / health
        ├── permissions.py   # IsAdmin, HasRole
        ├── urls.py
        ├── admin.py
        └── management/commands/seed_users.py
```

## Next (Sprint 3)
- Raw materials, products, recipes (BOM)
- Production batches with stage tracking
- Connect inventory endpoints to the React frontend
