# Frontend — Integrated Spice Operations System

React.js frontend for **Spice Paradise**, styled with **Chakra UI**.
This is the **Sprint 1** deliverable: UI/UX foundation, responsive sign-in,
role-based navigation, and the dashboard shell.

## Tech Stack
- **React.js** (Create React App)
- **Chakra UI** (`@chakra-ui/react`, Emotion, Framer Motion)
- **React Router** (`react-router-dom`)
- **React Icons**

## Getting Started

```bash
# from the frontend/ folder
npm install      # install dependencies
npm start        # run dev server at http://localhost:3000
```

Other scripts:
```bash
npm run build    # production build into /build
npm test         # run tests
```

## Demo Accounts (Sprint 1 only — mocked auth)
| Username | Password  | Role             |
|----------|-----------|------------------|
| admin    | admin123  | Admin            |
| staff    | staff123  | Production Staff |
| order    | order123  | Order Manager    |

> Authentication is mocked in `src/context/AuthContext.js`. In **Sprint 2** it
> will be replaced with the real Django REST API (JWT + MFA).

## Project Structure
```
frontend/
├── public/
│   └── index.html
└── src/
    ├── index.js                 # entry: ChakraProvider + Router
    ├── App.js                   # route definitions
    ├── theme/
    │   └── index.js             # Chakra custom "spice" theme
    ├── context/
    │   └── AuthContext.js       # auth state (mock for Sprint 1)
    ├── routes/
    │   └── ProtectedRoute.js    # auth + role guard
    ├── config/
    │   └── navigation.js        # role-based sidebar menu
    ├── layouts/
    │   └── DashboardLayout.js   # responsive sidebar + topbar shell
    └── pages/
        ├── SignIn.js            # responsive sign-in
        ├── Dashboard.js         # dashboard with stat cards
        ├── Placeholder.js       # "coming soon" for later sprints
        └── NotFound.js          # 404
```

## Responsive Design
- **Desktop (≥ 992px):** two-panel sign-in; fixed sidebar.
- **Tablet/Mobile (< 992px):** single-column sign-in; sidebar collapses into a
  slide-in drawer (hamburger menu).

## Role-Based Navigation
The sidebar menu is generated from `config/navigation.js` and filtered by the
logged-in user's role (Admin / Production Staff / Order Manager).

## Next (Sprint 2)
- Django + DRF + PostgreSQL backend
- Real JWT authentication + MFA
- Connect this frontend to the API
