import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";

import SignIn from "./pages/SignIn";
import Dashboard from "./pages/Dashboard";
import Placeholder from "./pages/Placeholder";
import NotFound from "./pages/NotFound";

import RawMaterialsPage from "./features/rawMaterials/RawMaterialsPage";
import ProductsPage from "./features/products/ProductsPage";
import ProductionPage from "./features/production/ProductionPage";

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
          <Route path="/raw-materials" element={<RawMaterialsPage />} />
          <Route path="/production" element={<ProductionPage />} />
          <Route path="/products" element={<ProductsPage />} />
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
            element={<Placeholder title="Orders" sprint="Sprint 4" />}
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
