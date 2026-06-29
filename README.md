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

> The free tier sleeps after 15 min of inactivity. If the page loads but data doesn't appear, wait 30 seconds and refresh.

---

## Local Setup — Run on Your Computer (Windows + VS Code)

Follow every step in order. This works on a fresh Windows machine.

### Step 1 — Install the required software

Install all four tools below before continuing.

| Tool | Version | Download |
|------|---------|----------|
| **Git** | Latest | https://git-scm.com/download/win |
| **Python** | 3.11 or 3.12 | https://www.python.org/downloads/ |
| **Node.js** | 20 LTS | https://nodejs.org/en/download |
| **PostgreSQL** | 14 or newer | https://www.enterprisedb.com/downloads/postgres-postgresql-downloads |
| **VS Code** | Latest | https://code.visualstudio.com/ |

**Python install tip:** on the first screen tick **"Add Python to PATH"** before clicking Install.

**PostgreSQL install tip:** during setup you will be asked to set a password for the `postgres` user — write it down, you will need it in Step 5.

---

### Step 2 — Clone the repository

Open **Git Bash** or **Command Prompt** and run:

```bash
git clone https://github.com/PrabhaniJeewanthika/Integrated-Spice-System.git
cd Integrated-Spice-System
```

---

### Step 3 — Open the project in VS Code

```bash
code .
```

VS Code opens the project folder. When it asks **"Do you want to install the recommended extensions?"** click **Install All**. This installs Python, ESLint, Django, and other helpers automatically.

If the prompt doesn't appear, press `Ctrl+Shift+P` → type **"Extensions: Show Recommended Extensions"** → install them from the list.

---

### Step 4 — Create the database in PostgreSQL

Open **pgAdmin** (installed with PostgreSQL) or open **SQL Shell (psql)** from the Start menu.

In pgAdmin:
1. Right-click **Databases** → **Create** → **Database**
2. Set the name to `spice_db`
3. Click **Save**

In SQL Shell (psql):
```sql
CREATE DATABASE spice_db;
```
Then press Enter.

---

### Step 5 — Set up the backend

Open a **new terminal** in VS Code with `` Ctrl+` `` (backtick).

#### 5a — Go to the backend folder
```bash
cd backend
```

#### 5b — Create a Python virtual environment
```bash
python -m venv venv
```

#### 5c — Activate the virtual environment

```bash
# Windows (Command Prompt or VS Code terminal)
venv\Scripts\activate
```

You will see `(venv)` at the start of the terminal line. **Every time you open a new terminal for the backend, you must run this activate command first.**

#### 5d — Install Python packages
```bash
pip install -r requirements.txt
```

This takes 2–3 minutes on first run (downloads Django, ML libraries, etc.).

#### 5e — Create the `.env` file

```bash
# Windows
copy .env.example .env
```

Open the new `.env` file and update the `DB_PASSWORD` line to the PostgreSQL password you set during installation:

```
DB_PASSWORD=your_actual_postgres_password
```

Leave everything else as-is for local development.

#### 5f — Run database migrations
```bash
python manage.py migrate
```

This creates all 17 tables in `spice_db`. You should see a list of green `OK` lines.

#### 5g — Load demo data
```bash
python manage.py seed_demo
```

This takes about 1–2 minutes and loads:
- 17 products (real Paradise Spices catalog)
- 17 raw materials with stock levels
- 5 Sri Lankan suppliers with pricing
- ~10,000 orders across 24 months of history
- Production batches, purchase orders, quality checks
- 3 demo user accounts

At the end you will see:
```
  Login accounts:
    admin / admin123    (Admin — full access)
    staff / staff123    (Production Staff)
    order / order123    (Order Manager)
```

#### 5h — Start the backend server
```bash
python manage.py runserver
```

You should see:
```
Starting development server at http://127.0.0.1:8000/
```

Leave this terminal open. **Do not close it.**

---

### Step 6 — Set up the frontend

Open a **second terminal** in VS Code by clicking the **+** icon in the terminal panel (keep the backend terminal running).

#### 6a — Go to the frontend folder
```bash
cd frontend
```

#### 6b — Install Node packages
```bash
npm install
```

This takes 1–2 minutes.

#### 6c — Create the frontend `.env` file

Create a file called `.env` inside the `frontend/` folder with this content:

```
REACT_APP_API_URL=http://localhost:8000/api
GENERATE_SOURCEMAP=false
```

**How to create it in VS Code:**
1. In the Explorer panel on the left, click on the `frontend` folder
2. Click the **New File** icon
3. Name it `.env`
4. Paste the two lines above and save (`Ctrl+S`)

#### 6d — Start the frontend
```bash
npm start
```

Your browser opens automatically at **http://localhost:3000**

---

### Step 7 — Log in and test

Go to **http://localhost:3000** in your browser.

Use any of these accounts:

| Username | Password | What you can see |
|----------|----------|-----------------|
| `admin` | `admin123` | Everything |
| `staff` | `staff123` | Raw Materials, Production, Products, Barcodes, Suppliers, Predictions, Supply Plan, Notifications, SMS, Settings |
| `order` | `order123` | Dashboard, Products, Orders, Settings |

---

### Step 8 — Run both servers every time (daily workflow)

Every time you come back to work on the project:

**Terminal 1 — Backend:**
```bash
cd backend
venv\Scripts\activate
python manage.py runserver
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm start
```

Or use VS Code's built-in launcher: press `F5` → select **"Full Stack (Backend + Frontend)"** to start both with one click.

---

### Troubleshooting

**`python` is not recognised**
- Reinstall Python and tick **"Add Python to PATH"**
- Or use `py` instead of `python` (e.g. `py -m venv venv`)

**`pip install` fails on `psycopg2-binary`**
- Make sure PostgreSQL is installed (psycopg2 needs the Postgres libraries)
- Try: `pip install psycopg2-binary --no-cache-dir`

**`migrate` says `FATAL: password authentication failed`**
- Open `backend/.env` and correct the `DB_PASSWORD` value
- Make sure the `spice_db` database exists (Step 4)

**`npm start` fails with `ENOENT package.json`**
- Make sure you are inside the `frontend/` folder before running `npm start`

**Port already in use**
- Something else is using port 8000 or 3000
- Stop the other process or run on a different port:
  ```bash
  python manage.py runserver 8001
  # then update frontend/.env: REACT_APP_API_URL=http://localhost:8001/api
  ```

**Page loads but shows no data / API errors**
- Make sure the backend terminal is still running (check Terminal 1)
- Check that `REACT_APP_API_URL` in `frontend/.env` matches the backend port

**`seed_demo` says "Database already contains data"**
- This is normal — it means the seed ran before and is being skipped
- To re-seed from scratch: `python manage.py seed_all` then `python manage.py seed_users`

---

## VS Code Tips for This Project

| Action | Shortcut |
|--------|---------|
| Open terminal | `` Ctrl+` `` |
| Open new terminal | `` Ctrl+Shift+` `` |
| Run debugger | `F5` |
| Search all files | `Ctrl+Shift+F` |
| Open file by name | `Ctrl+P` |
| Command palette | `Ctrl+Shift+P` |
| Format file | `Shift+Alt+F` |
| Toggle sidebar | `Ctrl+B` |

**Recommended VS Code layout:**
- Open the `backend/` and `frontend/` folders in the same window (they are both in the root)
- Use the **Split Terminal** button to see both backend and frontend logs side by side

---

## Project Structure

```
integrated-spice-system/
├── frontend/
│   ├── src/
│   │   ├── api/                   # Axios API clients (one per module)
│   │   ├── components/            # Shared: ConfirmDialog, PageHeader, SectionCard
│   │   ├── context/               # AuthContext (JWT state management)
│   │   ├── features/              # Page components — one folder per module
│   │   │   ├── analytics/
│   │   │   ├── backup/
│   │   │   ├── barcodes/
│   │   │   ├── notifications/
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
│   │   ├── pages/                 # Dashboard, SignIn, Register, etc.
│   │   ├── routes/                # ProtectedRoute (role-based guard)
│   │   └── theme/                 # Chakra UI colour theme
│   ├── .env                       # ← you create this (Step 6c)
│   └── package.json
│
├── backend/
│   ├── apps/
│   │   ├── accounts/              # Users, activity log, MFA, JWT auth
│   │   ├── raw_materials/         # Raw material inventory + movements
│   │   ├── suppliers/             # Suppliers + pricing matrix + SMS log
│   │   ├── products/              # Products + Bill of Materials (recipe)
│   │   ├── production/            # Batches + quality checks
│   │   ├── orders/                # Customer orders
│   │   ├── purchases/             # Purchase orders
│   │   ├── predictions/           # ML demand + supply forecasting
│   │   ├── reports/               # Report and analytics endpoints
│   │   ├── notifications/         # Notification center + Twilio SMS
│   │   ├── barcodes/              # Barcode scan audit trail
│   │   └── backup/                # ZIP backup + restore service
│   ├── config/                    # settings.py, urls.py
│   ├── ml/                        # ML predictor module
│   ├── ml_models/                 # Trained model files (.pkl)
│   ├── .env                       # ← you create this (Step 5e)
│   ├── .env.example               # Template — copy to .env
│   ├── requirements.txt           # Python dependencies
│   └── manage.py
│
├── .vscode/                       # VS Code workspace settings (auto-loaded)
│   ├── extensions.json            # Recommended extensions
│   ├── launch.json                # F5 debug configs for Django + React
│   ├── tasks.json                 # Run tasks from terminal menu
│   └── settings.json             # Editor and Python interpreter settings
│
├── render.yaml                    # Render cloud deployment blueprint
└── DEVELOPER_GUIDELINES.md        # Engineering standards
```

---

## Modules

| # | Module | Roles | Key Features |
|---|--------|-------|-------------|
| 1 | Dashboard | All | KPI cards, revenue chart, order status, low-stock alerts |
| 2 | Raw Materials | Admin, Staff | CRUD, stock levels, movement ledger, expiry dates, barcode |
| 3 | Suppliers | Admin, Staff | CRUD, material price matrix, reliability score, SMS |
| 4 | Products | Admin, Staff | CRUD, Bill of Materials editor, performance metrics |
| 5 | Production | Admin, Staff | Batch scheduling, stage tracking, quality check grading |
| 6 | Orders | Admin, Order Mgr | CRUD, payment tracking, Kanban view, analytics |
| 7 | Purchases | Admin | Purchase orders, line items, received quantity tracking |
| 8 | Predictions | Admin, Staff | 3-layer ML (LightGBM + EWMA + Gemini AI), confidence score |
| 9 | Supply Plan | Admin, Staff | Material requirements, shortfall alerts, supplier recommendations |
| 10 | Notifications | Admin, Staff | Unified feed, mark read, SMS/email delivery status |
| 11 | SMS | Admin, Staff | Twilio SMS — purchase request, delivery reminder, order update |
| 12 | Reports | Admin | 17 report types, PDF + Excel export |
| 13 | Analytics | Admin | KPI dashboard, revenue trends, demand heatmap |
| 14 | Barcodes | Admin, Staff | Live camera scanner, barcode generator, scan-to-stock |
| 15 | Backup | Admin | Manual + scheduled backup, ZIP + JSON fixture, S3 cloud upload |
| 16 | Users | Admin | User directory, role management, activity log |
| 17 | Settings | All | Company profile, MFA setup, password policy, email/SMS config |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · Chakra UI v2 · Recharts · Axios |
| Backend | Django 5 · Django REST Framework · SimpleJWT |
| Database | PostgreSQL (prod / local) · SQLite (fallback) |
| ML | LightGBM + EWMA + Seasonal + Google Gemini 1.5 Flash |
| SMS | Twilio |
| Tasks | Celery + Redis |
| Hosting | Render (backend + frontend + PostgreSQL) |

---

## Key Commands

```bash
# ── Backend (run from backend/ with venv active) ──────────────────────────
python manage.py runserver          # start API server at localhost:8000
python manage.py migrate            # apply database migrations
python manage.py seed_demo          # load all demo data (runs once on empty DB)
python manage.py seed_all           # re-seed everything (wipes data tables)
python manage.py seed_users         # create admin/staff/order accounts only
python manage.py train_models       # train ML models on order history
python manage.py createsuperuser    # create a new Django admin user
python manage.py check              # verify Django config (should show 0 issues)

# ── Frontend (run from frontend/) ─────────────────────────────────────────
npm start                           # dev server at localhost:3000
npm run build                       # production build
npx eslint src                      # lint check (should show 0 warnings)
```

---

## Deploy to Render (Cloud Trial)

The repo includes `render.yaml` — a Render Blueprint that creates all services in one click.

1. Push your code to GitHub: `git push origin main`
2. Go to **render.com** → sign up with GitHub
3. Click **New → Blueprint** → connect your repository
4. Render detects `render.yaml` and creates:
   - `isos-backend` — Django API (Python web service)
   - `isos-frontend` — React app (static site)
   - `isos-db` — PostgreSQL database (free 90-day trial)
5. First deploy takes ~8 minutes. Demo data loads automatically on first boot.

---

## Security Notes

- All secrets go in `backend/.env` — this file is **gitignored** and must never be committed
- JWT tokens expire after 60 minutes (access) and 7 days (refresh)
- Accounts lock for 15 minutes after 5 failed login attempts
- Role-based access is enforced on both the frontend routes and backend API

---

## Sprint History

| Sprint | Deliverables |
|--------|-------------|
| Sprint 1 | React setup, Chakra UI, navigation, dashboard shell, auth pages |
| Sprint 2 | Django + PostgreSQL, JWT auth, MFA, RBAC, password reset email |
| Sprint 3 | Raw Materials, Products (BOM), Production (batches + QC), Suppliers |
| Sprint 4 | Orders, Predictions (EWMA + ML), Supply Plan, Notifications, SMS |
| Sprint 5 | Barcodes, Reports, Analytics, Backup, User Management, Settings, Render deploy, 0-warning build |

---

## Team

**IIT Group Project 21 — Paradise Spices & Herbs (Pvt) Ltd**

---

## License

Private — IIT academic project. Not for redistribution.
