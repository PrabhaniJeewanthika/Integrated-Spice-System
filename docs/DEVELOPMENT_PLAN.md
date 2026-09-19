# Integrated Spice Operations System — Development Plan

> A practical, step-by-step plan to build the system described in your project
> proposal (Group IIT 21). This plan follows the **Agile (Scrum)** approach and
> the technology stack defined in the proposal: **React.js (frontend)**,
> **Django + Django REST Framework (backend)**, **PostgreSQL (database)**,
> **Celery + Redis (background tasks)**, **Dialog Ideamart / Twilio (SMS)**, and
> **Docker (deployment)**.

---

## 1. High-Level Architecture

```
+-------------------+        REST API (JSON)        +-----------------------+
|   React.js SPA    | <---------------------------> |   Django REST API     |
| (Admin / Staff /  |        JWT Auth + MFA         |  (Business Logic)     |
|  Order Manager)   |                               |                       |
+-------------------+                               +-----------+-----------+
        |                                                       |
        | Barcode scanner (USB/HID or webcam)                   |
        v                                                       v
+-------------------+        +----------------+        +-----------------------+
|  Browser / Mobile |        |  Celery Worker | <----> |   PostgreSQL DB       |
|  (responsive)     |        |  + Redis Queue |        |  (inventory, orders,  |
+-------------------+        +--------+-------+        |   suppliers, recipes) |
                                      |                +-----------------------+
                                      v
                          +-----------------------+
                          |  SMS Gateway          |
                          | (Dialog Ideamart /    |
                          |  Twilio)              |
                          +-----------------------+
                                      ^
                                      |
                          +-----------------------+
                          | ML Prediction Engine  |
                          | (Demand & Supply      |
                          |  forecasting)         |
                          +-----------------------+
```

**Why this architecture works for you**
- A clear **frontend/backend split** lets the React team and Django team work in parallel.
- **Celery + Redis** keeps slow jobs (SMS sending, prediction runs, report generation) off the request cycle so the UI stays fast.
- **Docker** makes the environment reproducible for all 3 team members and for final deployment.

---

## 2. Suggested Folder Structure (Monorepo)

```
integrated-spice-system/
├── backend/                     # Django project
│   ├── config/                  # settings, urls, wsgi/asgi, celery.py
│   ├── apps/
│   │   ├── accounts/            # users, roles, MFA, auth
│   │   ├── raw_materials/       # raw material stock & movements
│   │   ├── production/          # production schedules & stages
│   │   ├── products/            # finished products & barcode
│   │   ├── suppliers/           # supplier profiles, ranking
│   │   ├── orders/              # customer orders
│   │   ├── notifications/       # SMS sending via Celery
│   │   ├── predictions/         # demand & supply forecasting
│   │   └── reports/             # analytics & dashboards data
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                    # React.js app
│   ├── src/
│   │   ├── api/                 # axios clients
│   │   ├── components/          # shared UI
│   │   ├── features/            # one folder per module
│   │   ├── layouts/             # role-based layouts
│   │   ├── pages/
│   │   └── routes/              # protected routes by role
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml           # db, redis, backend, frontend, celery
├── docs/                        # diagrams, ERD, API docs
└── DEVELOPMENT_PLAN.md          # this file
```

---

## 3. Database Design (Core Entities)

Plan these tables/models first — every module depends on them.

| Entity | Key Fields | Notes |
|---|---|---|
| **User** | id, username, email, password_hash, role, mfa_enabled | Roles: Admin, Production Staff, Order Manager |
| **RawMaterial** | id, name, unit, current_stock, reorder_level | Triggers low-stock alerts |
| **RawMaterialMovement** | id, material_id, type(IN/OUT), qty, date, reason | Audit trail of incoming/outgoing |
| **Product** | id, name, barcode, current_stock, unit | Finished goods |
| **Recipe / BOM** | id, product_id, material_id, qty_per_unit | Links product → raw materials (used by supply prediction) |
| **ProductionBatch** | id, product_id, planned_qty, stage, status, dates | Stages: Mixing → Packaging → Quality Check |
| **Supplier** | id, name, phone, materials, price, reliability_score | Used in ranking |
| **SupplierMaterialPrice** | id, supplier_id, material_id, price, availability, lead_time | Ranking inputs |
| **Order** | id, customer, product_id, qty, status, date | Order Manager module |
| **DemandPrediction** | id, product_id, month, predicted_qty, model_meta | Output of ML model |
| **SupplyPrediction** | id, material_id, required_qty, month | Derived from demand + recipe |
| **SMSLog** | id, supplier_id, message, status, sent_at | Notification history |

> **Action:** Draw an ERD (in `docs/`) before coding Sprint 3.

---

## 4. Sprint-by-Sprint Development Plan

This maps directly to the 6 sprints / Gantt chart in your proposal.
Each sprint follows the same internal cycle: **Prototype → Design → Develop → Test → Deploy → Review.**

### Sprint 0 (Pre-work) — Requirement Finalization
- [ ] Finalize functional & non-functional requirements (already in proposal).
- [ ] Build product backlog (user stories) in a tool (Jira / Trello / GitHub Projects).
- [ ] Prepare ERD and system architecture diagram.
- [ ] Set up Git repository + branching strategy (e.g., `main`, `dev`, feature branches).
- **Deliverable:** Approved backlog + diagrams.

### Sprint 1 — UI/UX Planning & Prototype
- [ ] Low- and high-fidelity Figma prototypes for all roles.
- [ ] Define responsive layouts (desktop / tablet / mobile).
- [ ] Set up React project (Vite or CRA), routing, and a UI library (MUI / Tailwind).
- [ ] Build static versions of: Sign-in, Dashboard shell, Raw Materials page, Production page.
- **Deliverable:** Clickable prototype + frontend skeleton.

### Sprint 2 — Authentication, User Roles & Database
- [ ] Set up Django + DRF + PostgreSQL + Docker Compose.
- [ ] Implement custom User model with roles.
- [ ] JWT authentication (login/logout/refresh) + **MFA** (e.g., TOTP/email OTP).
- [ ] Role-based access control (permissions per endpoint).
- [ ] Connect React login page to the API; protected routes by role.
- **Deliverable:** Secure login working end-to-end with 3 roles.

### Sprint 3 — Inventory & Production Modules
- [ ] Raw Material CRUD + stock movements (IN/OUT) + low-stock alerts.
- [ ] Product CRUD + finished-goods inventory.
- [ ] Recipe/BOM management (needed later for supply prediction).
- [ ] Production batches with stage tracking (Mixing → Packaging → QC).
- [ ] Auto stock deduction of raw materials when a batch is produced.
- **Deliverable:** Working inventory + production tracking.

### Sprint 4 — Supplier Management & Prediction
- [ ] Supplier profiles + per-material price/availability/lead-time.
- [ ] **Supplier ranking algorithm** (weighted score: price + availability + reliability + lead time).
- [ ] **Demand prediction** (start simple: moving average / linear regression / Prophet on historical orders; factor in seasonality).
- [ ] **Supply prediction** = demand × recipe − current stock.
- [ ] **SMS notification** to top-ranked supplier via Celery + SMS API.
- **Deliverable:** Predict next month's demand → compute raw materials → rank suppliers → send SMS.

### Sprint 5 — Barcode, Reporting, Integration & Final Testing
- [ ] Barcode scanning (keyboard-wedge scanner input or webcam library) for fast stock updates.
- [ ] Reporting dashboards (inventory trends, supplier performance, prediction accuracy).
- [ ] Full module integration + end-to-end flows.
- [ ] Unit, integration, usability, performance & **UAT** testing.
- [ ] Dockerized deployment + documentation + final presentation.
- **Deliverable:** Complete, deployed, tested system.

---

## 5. Module → Feature → Requirement Traceability

| Module | Maps to Proposal Requirement |
|---|---|
| Accounts | FR10 (Auth & Role-Based Access), Security NFR |
| Raw Materials | FR3 (Raw Material Mgmt) |
| Production | FR4 (Production Process Mgmt) |
| Products | FR5 (Product Mgmt) |
| Suppliers | FR6 (Supplier Selection & Ranking) |
| Notifications | FR7 (SMS Supplier Notification) |
| Predictions | FR1 (Demand), FR2 (Supply) |
| Products/Barcode | FR8 (Barcode Scanning) |
| Reports | FR9 (Reporting & Monitoring) |

> This table proves to your supervisor that every requirement is covered.

---

## 6. Novelty Feature Pipeline (Most Important for Marks)

This is the "demand-to-supply" innovation. Build it as a clear chain:

```
1. Collect historical sales/order data
        ↓
2. DEMAND PREDICTION  → predicted product qty for next month
   (inputs: past sales, seasonal demand, climate, economic factors)
        ↓
3. SUPPLY PREDICTION  → required raw materials
   (predicted qty × recipe/BOM) − current stock
        ↓
4. SUPPLIER RANKING   → best supplier per material
   (score = w1/price + w2·availability + w3·reliability + w4/lead_time)
        ↓
5. SMS NOTIFICATION   → auto-send requirement to selected supplier
```

**Implementation tips**
- Start prediction with a **simple, explainable model** (moving average or linear regression). Upgrade to Prophet/ARIMA only if time allows.
- Store every prediction so you can **measure accuracy** later (MAE/MAPE) for your report.
- Make the ranking weights **configurable by Admin** — it looks professional in the demo.

---

## 7. Testing Strategy

The system requires comprehensive testing not just for main functions, but for all underlying sub-processes and edge cases to ensure reliability.

### Core Testing Types
| Type | Tool | When |
|---|---|---|
| Unit tests (backend) | pytest / Django TestCase | Every sprint |
| API tests | DRF APITestCase / Postman | Every sprint |
| Frontend tests | Jest + React Testing Library | Sprints 1–5 |
| Integration | Postman collections / Cypress | Sprints 3–5 |
| Usability | Real users (client) | After each sprint review |
| Performance | Locust / k6 | Sprint 5 |
| UAT | Client checklist | Sprint 5 |

### Detailed Test Cases by Module

#### 1. Authentication & User Roles
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-AUTH-01 | Valid Login | User account exists with correct credentials | 1. Enter valid email and password <br> 2. Click Login | User is authenticated, JWT is generated, and redirected to dashboard |
| TC-AUTH-02 | Invalid Login | None | 1. Enter invalid email or password <br> 2. Click Login | Login fails, appropriate error message is shown |
| TC-AUTH-03 | MFA Flow - Valid OTP | MFA is enabled for the user | 1. Login with valid credentials <br> 2. Enter correct OTP sent to email/SMS | User is successfully authenticated |
| TC-AUTH-04 | MFA Flow - Invalid OTP | MFA is enabled for the user | 1. Login with valid credentials <br> 2. Enter incorrect OTP | Authentication is rejected, error shown |
| TC-AUTH-05 | RBAC (Access Control) | Logged in as Production Staff | 1. Attempt to access Admin-only route (e.g., User Management) | Access is denied with 403 Forbidden |

#### 2. Inventory Management
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-INV-01 | Create Raw Material | Logged in as Admin/Staff | 1. Navigate to Raw Materials <br> 2. Fill form (Name, Unit, Threshold) <br> 3. Save | New raw material is saved and visible in the list |
| TC-INV-02 | Prevent Duplicate Material | Existing material in DB | 1. Attempt to create material with identical name | Creation fails, duplicate error is shown |
| TC-INV-03 | Stock Movement (IN) | Raw material exists | 1. Add incoming stock entry <br> 2. Submit | Stock quantity increases, ledger is updated |
| TC-INV-04 | Prevent Negative Stock | Current stock is 50kg | 1. Attempt to withdraw 60kg | Transaction is rejected, insufficient stock error |
| TC-INV-05 | Low-Stock Alerts | Stock threshold is 100kg | 1. Withdraw stock bringing total to 90kg | System generates and displays a low-stock alert |

#### 3. Production Module
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-PROD-01 | Create Recipe/BOM | Raw materials exist | 1. Select product <br> 2. Map raw materials and quantities <br> 3. Save | Recipe is saved and linked to the product |
| TC-PROD-02 | Initiate Batch | Sufficient raw materials | 1. Create new production batch for product <br> 2. Set Planned Qty | Batch is created with status "Planned" |
| TC-PROD-03 | Batch Insufficient Stock | Insufficient raw materials | 1. Create new batch requiring more stock than available | System warns user and/or prevents batch creation |
| TC-PROD-04 | Batch Completion | Batch is in "QC" stage | 1. Mark batch as "Completed" | Product stock increases, Raw material stock is deducted based on BOM |

#### 4. Prediction & Forecasting
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-PRED-01 | Demand Prediction | Historical sales data exists | 1. Trigger prediction for next month | System returns a valid predicted demand value |
| TC-PRED-02 | Prediction with Missing Data | Some historical months have zero sales | 1. Trigger prediction | Model handles missing data gracefully without crashing |
| TC-PRED-03 | Supply Prediction | Demand is predicted, Recipe exists | 1. Calculate required supply | System returns: `(Predicted Demand × Recipe) - Current Stock` |
| TC-PRED-04 | Supply Prediction (Zero Demand) | Predicted demand is 0 | 1. Calculate required supply | System returns 0 or negative (excess stock) appropriately |

#### 5. Supplier Management & SMS
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-SUP-01 | Supplier Ranking | Multiple suppliers for a material | 1. Run ranking algorithm | System correctly ranks suppliers based on price, availability, reliability, and lead time |
| TC-SUP-02 | Trigger SMS Notification | Required raw materials calculated | 1. Confirm order requirement | SMS is generated for the top-ranked supplier only |
| TC-SUP-03 | SMS Content Validation | SMS is triggered | 1. Review sent SMS content | SMS contains correct material name, quantity, and formatting |
| TC-SUP-04 | SMS Failure Retry | SMS Gateway is offline | 1. Trigger SMS | System logs the failure and attempts retry as per configuration |

#### 6. Barcode & Reports
| TC ID | Scenario | Pre-conditions | Test Steps | Expected Result |
|---|---|---|---|---|
| TC-BAR-01 | Barcode Scanning (Valid) | Product with barcode exists | 1. Scan barcode via UI | System correctly identifies the product and prompts for stock update |
| TC-BAR-02 | Barcode Scanning (Invalid) | Scan unrecognized barcode | 1. Scan invalid/unregistered barcode | System displays "Product not found" error gracefully |
| TC-REP-01 | Generate Inventory Report | Data exists in inventory | 1. Navigate to Reports <br> 2. Select Inventory Trends <br> 3. Generate | Accurate report is rendered based on current data |
| TC-REP-02 | Dashboard Performance | Database contains >10,000 records | 1. Load main dashboard | Dashboard renders within acceptable API response time limits |

---

## 8. Deployment Plan (Docker)

1. `docker-compose.yml` services: `db (postgres)`, `redis`, `backend`, `celery_worker`, `frontend`.
2. Use environment variables (`.env`) for secrets (DB password, SMS API key, JWT secret).
3. Build images, run migrations, create superuser, seed demo data.
4. Serve React build via Nginx (or backend static) in production.
5. Prepare a one-page "How to run" guide in `docs/`.

---

## 9. Team Roles Suggestion (3 Members)

| Member | Primary Focus | Secondary |
|---|---|---|
| Member 1 | Backend (auth, inventory, production) | DB design |
| Member 2 | Frontend (React UI, dashboards, barcode) | UX/Figma |
| Member 3 | Predictions + Suppliers + SMS (Celery/Redis) | Testing/DevOps |

> Everyone contributes to documentation and testing; rotate code reviews.

---

## 10. Recommended Build Order (Quick Checklist)

- [ ] 1. Diagrams + backlog + repo setup
- [ ] 2. Docker Compose (db + redis) + Django + React skeletons
- [ ] 3. Auth + roles + MFA
- [ ] 4. Raw materials + products + recipes
- [ ] 5. Production batches + stock deduction
- [ ] 6. Suppliers + ranking
- [ ] 7. Demand & supply prediction
- [ ] 8. SMS notifications (Celery)
- [ ] 9. Barcode scanning
- [ ] 10. Reports & dashboards
- [ ] 11. Full testing + UAT
- [ ] 12. Dockerized deployment + final docs

---

## 11. Risks & Mitigation

| Risk | Mitigation |
|---|---|
| Limited historical data for prediction | Start with simple models; generate/seed sample data for demo |
| SMS gateway access/cost | Use Dialog Ideamart sandbox or Twilio trial during development |
| Scope too large for timeline | Strictly follow sprint MVP; mark "nice-to-have" features as optional |
| Barcode hardware availability | Support keyboard-wedge scanners (act like keyboard) + webcam fallback |
| Integration issues late | Integrate continuously; keep `dev` branch always deployable |

---

### Final Note
Build **vertically slice-by-slice**: get one small feature working end-to-end
(DB → API → UI → test) before moving on. This keeps the system always
demonstrable for your sprint reviews with the client and supervisors.
