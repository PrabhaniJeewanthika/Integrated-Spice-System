# Integrated Spice Operations System — Setup Guide

> **Paradise Spices & Herbs (Pvt) Ltd · IIT Group Project 21**
> For setting up on a new team member's machine from scratch.

---

## Prerequisites

Install these tools before anything else.

| Tool | Version | Download |
|------|---------|----------|
| Python | 3.11 or 3.12 | https://www.python.org/downloads/ |
| Node.js | 18 LTS or higher | https://nodejs.org/ |
| Git | Any recent | https://git-scm.com/ |
| PostgreSQL | 15 or 16 | https://www.postgresql.org/download/ |

> **Windows tip:** During Python install, tick **"Add Python to PATH"**.
> During PostgreSQL install, remember the password you set for the `postgres` user — you will need it later.

---

## Step 1 — Clone the Repository

```bash
git clone <your-repo-url>
cd integrated-spice-system
```

---

## Step 2 — Backend Setup

### 2a. Create and activate a virtual environment

**Windows (PowerShell / CMD):**
```bash
cd backend
python -m venv venv
venv\Scripts\activate
```

**Mac / Linux:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
```

You should see `(venv)` at the start of your terminal prompt.

### 2b. Install all Python libraries

```bash
pip install -r requirements.txt
```

This installs Django, DRF, JWT auth, PostgreSQL driver, LightGBM, Celery, Twilio, Gemini AI, and all other dependencies listed in `requirements.txt`.

### 2c. Create the PostgreSQL database

Open **pgAdmin** or the **psql** terminal and run:

```sql
CREATE DATABASE spice_db;
```

Or from the terminal:

**Windows:**
```bash
psql -U postgres -c "CREATE DATABASE spice_db;"
```

**Mac / Linux:**
```bash
psql -U postgres -c "CREATE DATABASE spice_db;"
```

Enter your PostgreSQL password when prompted.

### 2d. Create the backend `.env` file

Copy the example file and fill in your values:

**Windows:**
```bash
copy .env.example .env
```

**Mac / Linux:**
```bash
cp .env.example .env
```

Open `backend/.env` in any text editor and update these lines:

```
DEBUG=True
SECRET_KEY=any-long-random-string-you-make-up

DB_NAME=spice_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password_here
DB_HOST=localhost
DB_PORT=5432
```

Leave everything else (Twilio, Gemini, Redis) blank for now — the system works without them in development.

### 2e. Run database migrations

Make sure your virtual environment is still active, then:

```bash
python manage.py migrate
```

### 2f. Create an admin user

```bash
python manage.py createsuperuser
```

Enter a username, email, and password when prompted. Use this to log in as Admin.

### 2g. Start the backend server

```bash
python manage.py runserver
```

The API will be running at **http://localhost:8000**
The Django admin panel is at **http://localhost:8000/admin**

---

## Step 3 — Frontend Setup

Open a **new terminal** (keep the backend running in the first one).

### 3a. Install Node packages

```bash
cd frontend
npm install
```

This installs React, Chakra UI, Axios, Recharts, jsPDF, and all other frontend dependencies. It may take 1–2 minutes.

### 3b. Create the frontend `.env` file

**Windows:**
```bash
copy .env.example .env
```

**Mac / Linux:**
```bash
cp .env.example .env
```

Open `frontend/.env` and make sure it contains:

```
REACT_APP_API_URL=http://localhost:8000/api
```

> **LAN / mobile testing:** If you want to test from another device on the same Wi-Fi,
> replace `localhost` with your machine's local IP (find it with `ipconfig` on Windows
> or `ifconfig` on Mac/Linux). Example: `http://192.168.1.10:8000/api`

### 3c. Start the frontend dev server

```bash
npm start
```

The app will open automatically at **http://localhost:3000**

---

## Step 4 — Log In

Use the superuser credentials you created in Step 2f.

Roles available in the system:
- **Admin** — full access to all modules
- **Production Staff** — production and inventory modules
- **Order Manager** — orders and supplier modules

To create additional users, log in as Admin and go to **Settings → User Management**.

---

## Running the System Daily

Every time you work on the project you need two terminals open:

**Terminal 1 — Backend:**
```bash
cd backend
venv\Scripts\activate      # Windows
# or: source venv/bin/activate   (Mac/Linux)
python manage.py runserver
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm start
```

---

## Troubleshooting

### "Unable to sign in / ERR_CONNECTION_TIMED_OUT"
The frontend cannot reach the backend. Check:
- Is `python manage.py runserver` running in Terminal 1?
- Does `frontend/.env` have `REACT_APP_API_URL=http://localhost:8000/api`?
- Restart the frontend after editing `.env` (Ctrl+C then `npm start`).

### "django.db.OperationalError" / database errors
- Make sure PostgreSQL service is running (check Windows Services or `pg_ctl status`).
- Confirm `DB_PASSWORD` in `backend/.env` matches your PostgreSQL password.
- Run `python manage.py migrate` again.

### "Module not found" on the frontend
Run `npm install` again inside the `frontend/` folder.

### "ModuleNotFoundError" on the backend
Make sure the virtual environment is activated (you see `(venv)` in the prompt), then run `pip install -r requirements.txt` again.

### Port already in use
- Backend default port 8000: `python manage.py runserver 8001` (then update `.env` accordingly).
- Frontend default port 3000: set `PORT=3001` in `frontend/.env`.

---

## Environment Variables Reference

### `backend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `SECRET_KEY` | Yes | Any long random string |
| `DEBUG` | Yes | `True` for dev, `False` for prod |
| `DB_NAME` | Yes | `spice_db` |
| `DB_USER` | Yes | `postgres` (default) |
| `DB_PASSWORD` | Yes | Your PostgreSQL password |
| `DB_HOST` | No | `localhost` (default) |
| `DB_PORT` | No | `5432` (default) |
| `GEMINI_API_KEY` | No | Google AI Studio key — for AI demand forecasting |
| `TWILIO_ACCOUNT_SID` | No | For real SMS sending |
| `TWILIO_AUTH_TOKEN` | No | For real SMS sending |
| `TWILIO_FROM_NUMBER` | No | For real SMS sending |

### `frontend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `REACT_APP_API_URL` | Yes | Backend API base URL |
| `HOST` | No | `0.0.0.0` to allow LAN access |

---

## Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Chakra UI v2, Recharts, Axios |
| Backend | Django 5, Django REST Framework, SimpleJWT |
| Database | PostgreSQL (production) / SQLite (fallback) |
| ML | LightGBM, EWMA, Google Gemini AI |
| SMS | Twilio |
