se # Git Branching & GitHub Plan — Integrated Spice Operations System

> A branch-wise development plan for the 3-member team (IIT 21). It uses a
> simple **Git Flow** style model that matches your 6 sprints and modules.

---

## 1. Branch Strategy Overview

We use **3 levels of branches**:

| Level | Branch | Purpose | Who merges |
|---|---|---|---|
| Permanent | `main` | Stable, production-ready code only. Always deployable. | Lead only (via PR) |
| Permanent | `develop` | Integration branch. All finished features merge here first. | Anyone (via PR + review) |
| Temporary | `feature/*`, `bugfix/*`, `hotfix/*`, `release/*` | Short-lived work branches. Deleted after merge. | Author (via PR) |

```
main  ●───────────────●─────────────────●  (v1.0, v2.0 ... tagged releases)
       \             / \               /
develop ●──●──●──●──●───●──●──●──●──●──●     (integration of all features)
            \   /        \   /     \
feature/...  ●─●          ●─●       ●─●      (one branch per task)
```

**Golden rules**
- ❌ Never commit directly to `main`.
- ❌ Never commit directly to `develop` — always use a Pull Request (PR).
- ✅ One feature = one branch = one PR.
- ✅ Keep branches small and short-lived (merge within a few days).
- ✅ Always `git pull` the latest `develop` before starting and before opening a PR.

---

## 2. Branch Naming Convention

Format: `type/sprint-short-description`

| Type | When to use | Example |
|---|---|---|
| `feature/` | New functionality | `feature/s2-jwt-authentication` |
| `bugfix/` | Fixing a bug found in `develop` | `bugfix/s3-stock-deduction-error` |
| `hotfix/` | Urgent fix to `main` (production) | `hotfix/login-crash` |
| `release/` | Preparing a sprint release | `release/sprint-2` |
| `docs/` | Documentation only | `docs/api-reference` |

Use lowercase and hyphens. Include the sprint number (`s1`, `s2`...) so it's easy to track.

---

## 3. Sprint → Branch Mapping

Each sprint produces a set of feature branches that all merge into `develop`,
then a `release/sprint-X` branch finalizes it and merges to `main`.

### Sprint 1 — UI/UX & Frontend Skeleton
- `feature/s1-react-project-setup`
- `feature/s1-routing-and-layout`
- `feature/s1-signin-page-ui`
- `feature/s1-dashboard-shell`
- → finalize with `release/sprint-1` → merge to `main`, tag `v0.1`

### Sprint 2 — Authentication, Roles & Database
- `feature/s2-django-docker-setup`
- `feature/s2-postgres-models-base`
- `feature/s2-jwt-authentication`
- `feature/s2-mfa`
- `feature/s2-role-based-access`
- `feature/s2-frontend-auth-integration`
- → `release/sprint-2` → `main`, tag `v0.2`

### Sprint 3 — Inventory & Production
- `feature/s3-raw-material-crud`
- `feature/s3-stock-movements`
- `feature/s3-low-stock-alerts`
- `feature/s3-product-management`
- `feature/s3-recipe-bom`
- `feature/s3-production-batches`
- `feature/s3-auto-stock-deduction`
- → `release/sprint-3` → `main`, tag `v0.3`

### Sprint 4 — Suppliers & Prediction
- `feature/s4-supplier-profiles`
- `feature/s4-supplier-ranking`
- `feature/s4-demand-prediction`
- `feature/s4-supply-prediction`
- `feature/s4-sms-notification`
- → `release/sprint-4` → `main`, tag `v0.4`

### Sprint 5 — Barcode, Reports & Final
- `feature/s5-barcode-scanning`
- `feature/s5-reporting-dashboards`
- `feature/s5-system-integration`
- `bugfix/s5-*` (as needed during UAT)
- → `release/sprint-5` → `main`, tag `v1.0`

---

## 4. Team Ownership of Branches (3 Members)

| Member | Owns branches with prefix | Main modules |
|---|---|---|
| Member 1 (Backend) | `feature/sX-` (auth, inventory, production) | accounts, raw_materials, production |
| Member 2 (Frontend) | `feature/sX-` (UI, dashboards, barcode) | React UI, reports, barcode |
| Member 3 (Data/Integrations) | `feature/sX-` (predictions, suppliers, SMS) | predictions, suppliers, notifications |

> Everyone reviews each other's PRs (minimum 1 approval before merge).

---

## 5. Day-to-Day Git Workflow (Commands)

### A. One-time setup (project lead)
```bash
# In the project root
git init
git branch -M main
git add .
git commit -m "chore: initial project setup"

# Create the GitHub repo first (on github.com), then:
git remote add origin https://github.com/<your-username>/integrated-spice-system.git
git push -u origin main

# Create the develop branch
git checkout -b develop
git push -u origin develop
```

### B. Starting a new feature (every member, every task)
```bash
git checkout develop
git pull origin develop                 # get latest
git checkout -b feature/s3-raw-material-crud
# ... write code ...
git add .
git commit -m "feat(raw-material): add CRUD API and serializer"
git push -u origin feature/s3-raw-material-crud
```

### C. Opening a Pull Request
1. Go to GitHub → "Compare & pull request".
2. Base branch = `develop`, compare = your `feature/...` branch.
3. Add description + link the related issue/task.
4. Request at least 1 reviewer.
5. After approval and passing checks → **Merge** (use "Squash and merge").
6. Delete the feature branch after merge.

### D. Closing a sprint (release)
```bash
git checkout develop
git pull origin develop
git checkout -b release/sprint-3
# final testing / version bump / changelog
git push -u origin release/sprint-3

# After client review, merge to main + tag
git checkout main
git merge release/sprint-3
git tag -a v0.3 -m "Sprint 3: Inventory & Production"
git push origin main --tags

# merge back into develop too (keep history consistent)
git checkout develop
git merge release/sprint-3
git push origin develop
```

### E. Hotfix (urgent bug in production / main)
```bash
git checkout main
git pull origin main
git checkout -b hotfix/login-crash
# ... fix ...
git commit -m "fix(auth): resolve login crash on empty password"
git checkout main && git merge hotfix/login-crash && git push origin main
git checkout develop && git merge hotfix/login-crash && git push origin develop
```

---

## 6. Commit Message Convention (Conventional Commits)

Format: `type(scope): short message`

| Type | Use for |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation |
| `style` | Formatting (no logic change) |
| `refactor` | Code restructure (no behavior change) |
| `test` | Adding/updating tests |
| `chore` | Build, config, dependencies |

Examples:
```
feat(prediction): add monthly demand forecast endpoint
fix(inventory): correct low-stock alert threshold
docs(readme): add docker run instructions
```

---

## 7. Recommended GitHub Settings

- **Protect `main` and `develop`**:
  - Require pull request before merging.
  - Require at least 1 approval.
  - (Optional) Require status checks (CI tests) to pass.
- **Default branch** = `develop` (so new PRs target it automatically).
- Use **Issues** + a **Project board** (To Do / In Progress / Review / Done) to track sprint tasks.
- Add a `.gitignore` (Python + Node) and a `README.md` before the first push.

---

## 8. Quick Reference Cheat Sheet

```bash
git checkout develop && git pull        # sync
git checkout -b feature/...             # start work
git add . && git commit -m "feat: ..."  # save work
git push -u origin feature/...          # upload
# -> open PR to develop on GitHub, get review, merge, delete branch
```

> **Summary:** `feature/*` → PR → `develop` → (end of sprint) `release/*` →
> `main` (tagged). This keeps `main` always stable and demonstrable for every
> sprint review with your supervisors.
