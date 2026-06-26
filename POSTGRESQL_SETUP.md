# PostgreSQL Setup Guide

> Setting up the `spice_db` database for the Integrated Spice Operations System.
> Follow the section for your operating system.

---

## Windows

### Step 1 — Download & Install PostgreSQL

1. Go to https://www.enterprisedb.com/downloads/postgres-postgresql-downloads
2. Download **PostgreSQL 16** (Windows x86-64)
3. Run the installer (`.exe` file)
4. During installation:
   - Keep the default installation directory
   - Make sure **pgAdmin 4** and **Command Line Tools** are both ticked
   - Set a password for the `postgres` user — **remember this password**, you will need it
   - Keep the default port **5432**
   - Click through the rest and finish

### Step 2 — Verify Installation

Open **Command Prompt** or **PowerShell** and run:

```bash
psql --version
```

Expected output:
```
psql (PostgreSQL) 16.x
```

If you get `'psql' is not recognized`, add PostgreSQL to PATH:

1. Open **Start Menu** → search **"Environment Variables"**
2. Click **"Edit the system environment variables"**
3. Click **"Environment Variables..."**
4. Under **System variables**, find `Path` → click **Edit**
5. Click **New** and add:
   ```
   C:\Program Files\PostgreSQL\16\bin
   ```
6. Click OK on all windows, then **restart your terminal**

### Step 3 — Create the Database

In **Command Prompt** or **PowerShell**:

```bash
psql -U postgres
```

Enter the password you set during installation. You will see a `postgres=#` prompt.

Now run these commands one by one:

```sql
CREATE DATABASE spice_db;
```

```sql
\l
```

You should see `spice_db` listed. Then exit:

```sql
\q
```

### Step 4 — Create the Backend `.env` File

Inside the `backend/` folder, copy the example file:

```bash
copy .env.example .env
```

Open `backend/.env` in Notepad or VS Code and set:

```
DB_NAME=spice_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password_here
DB_HOST=localhost
DB_PORT=5432
```

### Step 5 — Run Migrations

Make sure your virtual environment is active, then from the `backend/` folder:

```bash
python manage.py migrate
```

Expected output ends with something like:
```
Applying accounts.0001_initial... OK
Applying orders.0001_initial... OK
...
```

### Step 6 — Verify Connection (Optional)

```bash
psql -U postgres -d spice_db -c "\dt"
```

This lists all tables created by Django migrations. If you see a list of tables, the database is correctly set up.

---

## macOS

### Step 1 — Install Homebrew (if not already installed)

Open **Terminal** and run:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Verify Homebrew is installed:

```bash
brew --version
```

### Step 2 — Install PostgreSQL

```bash
brew install postgresql@16
```

Add PostgreSQL to your PATH (run this once):

```bash
echo 'export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

> If you are using **bash** instead of zsh, replace `~/.zshrc` with `~/.bash_profile`.

### Step 3 — Start the PostgreSQL Service

```bash
brew services start postgresql@16
```

Verify it is running:

```bash
brew services list
```

You should see `postgresql@16` with status **started**.

### Step 4 — Set a Password for the postgres User

```bash
psql postgres
```

You will see a `postgres=#` prompt. Run:

```sql
ALTER USER postgres PASSWORD 'your_password_here';
```

```sql
\q
```

Remember this password — you will use it in the `.env` file.

### Step 5 — Create the Database

```bash
psql -U postgres
```

Enter your password when prompted, then run:

```sql
CREATE DATABASE spice_db;
```

```sql
\l
```

You should see `spice_db` listed. Then exit:

```sql
\q
```

### Step 6 — Create the Backend `.env` File

Inside the `backend/` folder:

```bash
cp .env.example .env
```

Open `backend/.env` in any editor and set:

```
DB_NAME=spice_db
DB_USER=postgres
DB_PASSWORD=your_password_here
DB_HOST=localhost
DB_PORT=5432
```

### Step 7 — Run Migrations

Make sure your virtual environment is active, then from the `backend/` folder:

```bash
python manage.py migrate
```

Expected output ends with something like:
```
Applying accounts.0001_initial... OK
Applying orders.0001_initial... OK
...
```

### Step 8 — Verify Connection (Optional)

```bash
psql -U postgres -d spice_db -c "\dt"
```

This lists all tables created by Django migrations.

---

## Common Errors & Fixes

### "password authentication failed for user postgres"
- You mistyped the password in `.env` — re-check `DB_PASSWORD`.
- On Windows: re-run the installer and reset the password.
- On macOS: run `psql postgres` and use `ALTER USER postgres PASSWORD 'newpass';`

### "could not connect to server: Connection refused"
PostgreSQL is not running.
- **Windows:** Open **Services** (Win+R → `services.msc`) → find `postgresql-x64-16` → click **Start**
- **macOS:** Run `brew services start postgresql@16`

### "database spice_db does not exist"
You skipped the `CREATE DATABASE spice_db;` step. Run it now inside `psql`.

### "psql: command not found"
PostgreSQL `bin` folder is not in your PATH — follow Step 2 (Windows) or Step 2 (macOS) again.

### Migrations fail with "relation does not exist"
Run `python manage.py migrate` again. If it still fails, run:
```bash
python manage.py migrate --run-syncdb
```

---

## Quick Reference

| Item | Value |
|------|-------|
| Database name | `spice_db` |
| Default user | `postgres` |
| Default port | `5432` |
| Default host | `localhost` |
| Django migrations command | `python manage.py migrate` |
| Check tables | `psql -U postgres -d spice_db -c "\dt"` |
