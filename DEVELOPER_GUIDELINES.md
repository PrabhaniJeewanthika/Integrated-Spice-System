# Integrated Spice Operations System — Developer Guidelines

## Project
Paradise Spices & Herbs (Pvt) Ltd · IIT Group Project 21 · Sprint 5 (Final)

## Stack
| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · Chakra UI v2 · Recharts · Axios |
| Backend | Django 5 · Django REST Framework · SimpleJWT |
| Database | PostgreSQL (prod) · SQLite (dev) |
| Tasks | Celery · Redis |
| ML | LightGBM + EWMA + Gemini AI |
| SMS | Twilio |
| Hosting | Railway (Dockerfile) |

## Repository Layout
```
frontend/src/features/<module>/   ← page components
frontend/src/api/                 ← Axios API clients
frontend/src/components/          ← shared components (ConfirmDialog, PageHeader, SectionCard…)
backend/apps/<module>/            ← Django apps (models, views, serializers, urls)
backend/config/                   ← settings, urls, celery
database/schema/                  ← postgresql.sql, mysql.sql
database/seed/                    ← sample_data.sql
```

## Engineering Standards (mandatory)

### Security
- All API endpoints require JWT authentication (except login/register)
- Role-based access: Admin / Production Staff / Order Manager
- Never expose credentials, tokens, or PII in code, logs, or error messages
- Validate all inputs at system boundaries

### Code Quality
- React: functional components only, Chakra UI for all UI, no inline styles
- Django: class-based ViewSets with DRF, serializer validation, proper HTTP status codes
- No `print()` debug statements in committed code
- Keep components focused — extract sub-components when a file exceeds ~400 lines

### UI Patterns (established)
- **Confirmation dialogs:** every destructive or mutating action uses `ConfirmDialog` + `askConfirm`/`runConfirm` pattern (see `frontend/src/components/ConfirmDialog.js`)
- **Toast notifications:** use Chakra `useToast` for success/error feedback after API calls
- **Loading states:** all async actions show `isLoading` on buttons
- **Page structure:** `PageHeader` → `SectionCard` sections → modals for forms

### Agile Scrum
- Deliver complete, working implementations — no stubs or TODOs
- Each feature must be independently usable (frontend + backend wired together)
- Test the golden path before marking a task done

### Ethics
- System outputs (inventory counts, predictions, reports) must be accurate and not misleading
- Production AI predictions (LightGBM) carry a 33.1% MAPE — surface uncertainty to users
- SMS actions are real (Twilio) — always confirm before sending

## Modules
1. Dashboard · 2. Raw Materials · 3. Suppliers · 4. Products · 5. Production
6. Orders · 7. Purchases · 8. Demand Predictions · 9. Supply Plan
10. Notifications · 11. Barcodes · 12. Reports · 13. Backup · 14. SMS · 15. Settings

## Database
- `DB_NAME=spice_db` · `DB_USER=postgres` · `DB_PASSWORD=Pja@049`
- Migrations live in each app's `migrations/` folder
- `purchases` app must be in `INSTALLED_APPS` (was missing in Sprint 4)

## Key Commands
```bash
# Backend
cd backend && python manage.py runserver
python manage.py migrate
python manage.py createsuperuser

# Frontend
cd frontend && npm start
npm run build
```
