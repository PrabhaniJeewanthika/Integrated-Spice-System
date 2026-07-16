# 🚀 Deploying with Docker Compose (Local / VPS)

This guide walks you through deploying the **Integrated Spice Operations System (ISOS)** using Docker Compose. This packages the entire stack—PostgreSQL, Redis, Django REST API, Celery Worker, and React Frontend (served via Nginx)—into containerized services.

---

## 📋 Prerequisites

Ensure the deployment target (your local machine or a VPS like DigitalOcean, AWS EC2, or Linode) has the following installed:
1. **Docker** (v20.10+)
2. **Docker Compose** (v2.0+)

---

## 🛠️ Step-by-Step Deployment

### 1. Clone & Navigate
Navigate to the root directory of the project:
```bash
cd integrated-spice-system
```

### 2. Configure Environment Variables
Copy the template `.env.example` file to `.env` inside the `backend` directory:
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` to configure your settings:
* Keep `DEBUG=False` for production deployments.
* Set a strong `SECRET_KEY`.
* Set `DB_HOST=db` (this matches the container name in `docker-compose.yml`).
* Change database passwords if deploying to a public VPS.
* If deploying to a VPS, set `FRONTEND_URL` to `http://<YOUR_VPS_IP>:3000`.

### 3. (VPS Only) Configure Frontend API URL
By default, the React frontend is built to call the API at `http://localhost:8000/api`. If you are deploying to a remote VPS, you need to point the frontend to your VPS public IP or domain.

Edit `docker-compose.yml` and add a build argument to the `frontend` service:
```yaml
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        - REACT_APP_API_URL=http://<YOUR_VPS_IP>:8000/api
    ports:
      - "3000:80"
```

### 4. Build and Start Services
Run the following command to build the Docker images and start the services in the background:
```bash
docker compose up -d --build
```
This starts:
- **db**: PostgreSQL database container.
- **redis**: Cache and task broker container.
- **backend**: Django API server (listening on port `8000`).
- **celery**: Celery worker container for handling notifications, reports, and background tasks.
- **frontend**: React application running behind Nginx (listening on port `3000`).

Check service health status:
```bash
docker compose ps
```

### 5. Initialize the Database & Seed Demo Accounts
Run the migrations and seed demo data inside the running backend container:

```bash
# Run database migrations
docker compose exec backend python manage.py migrate

# Seed demo database (Admin, Staff, Order Manager accounts + initial records)
docker compose exec backend python manage.py seed_demo

# Pre-train ML forecasting models
docker compose exec backend python manage.py train_models
```

---

## 🔑 Default Login Accounts
After running the `seed_demo` script, you can log in at `http://<VPS_IP_OR_LOCALHOST>:3000` using the following:

| Username | Password | Role |
| :--- | :--- | :--- |
| **admin** | `admin123` | Admin (Full Access) |
| **staff** | `staff123` | Production Staff |
| **order** | `order123` | Order Manager |

---

## 🛠️ Management & Maintenance

### View Service Logs
If you face issues, you can inspect the logs of any service (e.g., the backend):
```bash
docker compose logs -f backend
```

### Restart Services
```bash
docker compose restart
```

### Tear Down Services (Retaining Data)
This stops and removes the containers but keeps the PostgreSQL database volume intact:
```bash
docker compose down
```

### Reset Database Volume
To completely wipe the database and start fresh:
```bash
docker compose down -v
```
