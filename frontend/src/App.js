import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";

import SignIn from "./pages/SignIn";
import Dashboard from "./pages/Dashboard";
import Placeholder from "./pages/Placeholder";
import NotFound from "./pages/NotFound";

/**
 * App
 * ---
 * Defines all application routes.
 *
 * - "/signin" is public.
 * - Everything else is wrapped in <ProtectedRoute> and rendered inside the
 *   shared <DashboardLayout> (sidebar + topbar).
 *
 * Most inner pages use a shared <Placeholder> for Sprint 1; they will be
 * replaced by real modules in later sprints.
 */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route path="/signin" element={<SignIn />} />

        {/* Protected app area */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route
            path="/raw-materials"
            element={<Placeholder title="Raw Materials" sprint="Sprint 3" />}
          />
          <Route
            path="/production"
            element={<Placeholder title="Production" sprint="Sprint 3" />}
          />
          <Route
            path="/products"
            element={<Placeholder title="Products" sprint="Sprint 3" />}
          />
          <Route
            path="/suppliers"
            element={<Placeholder title="Suppliers" sprint="Sprint 4" />}
          />
          <Route
            path="/predictions"
            element={<Placeholder title="Predictions" sprint="Sprint 4" />}
          />
          <Route
            path="/orders"
            element={<Placeholder title="Orders" sprint="Sprint 3" />}
          />
          <Route
            path="/reports"
            element={<Placeholder title="Reports" sprint="Sprint 5" />}
          />
        </Route>

        {/* Default + fallback */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}
