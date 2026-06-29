import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";

import SignIn from "./pages/SignIn";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";

import RawMaterialsPage from "./features/rawMaterials/RawMaterialsPage";
import ProductsPage from "./features/products/ProductsPage";
import ProductionPage from "./features/production/ProductionPage";
import SuppliersPage from "./features/suppliers/SuppliersPage";
import OrdersPage from "./features/orders/OrdersPage";
import PredictionsPage from "./features/predictions/PredictionsPage";
import ReportsPage from "./features/reports/ReportsPage";
import NotificationsPage from "./features/notifications/NotificationsPage";
import SMSPage from "./features/notifications/SMSPage";
import SettingsPage from "./features/settings/SettingsPage";
import SupplyPredictionPage from "./features/supply/SupplyPredictionPage";
import SupplierRecommendationPage from "./features/supply/SupplierRecommendationPage";
import BarcodesPage from "./features/barcodes/BarcodesPage";
import AnalyticsPage from "./features/analytics/AnalyticsPage";
import UserManagementPage from "./features/users/UserManagementPage";
import useGlobalArrowNavigation from "./hooks/useArrowNavigation";
import useGlobalShortcuts from "./hooks/useGlobalShortcuts";
import useGlobalTableNavigation from "./hooks/useGlobalTableNavigation";

export default function App() {
  useGlobalArrowNavigation();
  useGlobalShortcuts();
  useGlobalTableNavigation();
  return (
    <AuthProvider>
      <Routes>
        {/* Public auth routes */}
        <Route path="/signin"          element={<SignIn />} />
        <Route path="/register"        element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />

        {/* Protected app routes */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard"     element={<Dashboard />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/sms"           element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <SMSPage />
            </ProtectedRoute>
          } />

          {/* Admin + Production Staff */}
          <Route path="/raw-materials" element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <RawMaterialsPage />
            </ProtectedRoute>
          } />
          <Route path="/production"    element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <ProductionPage />
            </ProtectedRoute>
          } />
          <Route path="/products"      element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <ProductsPage />
            </ProtectedRoute>
          } />
          <Route path="/barcodes"      element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <BarcodesPage />
            </ProtectedRoute>
          } />
          <Route path="/suppliers"     element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <SuppliersPage />
            </ProtectedRoute>
          } />
          <Route path="/predictions"   element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <PredictionsPage />
            </ProtectedRoute>
          } />
          <Route path="/supply"        element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <SupplyPredictionPage />
            </ProtectedRoute>
          } />
          <Route path="/purchases"     element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <SupplierRecommendationPage />
            </ProtectedRoute>
          } />

          {/* Admin + Order Manager */}
          <Route path="/orders"        element={
            <ProtectedRoute roles={["Admin", "Order Manager"]}>
              <OrdersPage />
            </ProtectedRoute>
          } />

          {/* Admin only */}
          <Route path="/reports"       element={
            <ProtectedRoute roles={["Admin"]}>
              <ReportsPage />
            </ProtectedRoute>
          } />
          <Route path="/analytics"     element={
            <ProtectedRoute roles={["Admin"]}>
              <AnalyticsPage />
            </ProtectedRoute>
          } />
          <Route path="/users"         element={
            <ProtectedRoute roles={["Admin"]}>
              <UserManagementPage />
            </ProtectedRoute>
          } />
          <Route path="/settings"      element={<SettingsPage />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}
