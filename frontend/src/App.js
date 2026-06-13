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
import SuppliersPage from "./features/suppliers/SuppliersPage";
import OrdersPage from "./features/orders/OrdersPage";
import PredictionsPage from "./features/predictions/PredictionsPage";
import ReportsPage from "./features/reports/ReportsPage";
import NotificationsPage from "./features/notifications/NotificationsPage";
import SettingsPage from "./features/settings/SettingsPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/signin" element={<SignIn />} />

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
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/predictions" element={<PredictionsPage />} />
          <Route path="/reports"        element={<ReportsPage />} />
          <Route path="/notifications"  element={<NotificationsPage />} />
          <Route path="/settings"       element={<SettingsPage />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}
