import { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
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
import ReportsPage from "./features/reports/ReportsPage";
import NotificationsPage from "./features/notifications/NotificationsPage";
import SMSPage from "./features/notifications/SMSPage";
import SettingsPage from "./features/settings/SettingsPage";
import MLPlanningPage from "./features/predictions/MLPlanningPage";

import AnalyticsPage from "./features/analytics/AnalyticsPage";
import UserManagementPage from "./features/users/UserManagementPage";
import useGlobalArrowNavigation from "./hooks/useArrowNavigation";
import useGlobalShortcuts from "./hooks/useGlobalShortcuts";
import useGlobalTableNavigation from "./hooks/useGlobalTableNavigation";

// ── Page title map (route → readable name) ────────────────────────────────
const PAGE_TITLES = {
  "/dashboard":     "Dashboard",
  "/raw-materials": "Raw Materials",
  "/products":      "Products",
  "/production":    "Production",
  "/suppliers":     "Suppliers",
  "/orders":        "Orders",
  "/planning":      "AI Demand Planning",
  "/reports":       "Reports",
  "/analytics":     "Analytics",
  "/users":         "User Management",
  "/notifications": "Notifications",
  "/sms":           "SMS Alerts",
  "/settings":      "Settings",
  "/signin":        "Sign In",
  "/register":      "Register",
  "/forgot-password": "Forgot Password",
  "/reset-password":  "Reset Password",
};
const BRAND = "Paradise Spices | SpiceOps";

function TitleUpdater() {
  const location = useLocation();
  useEffect(() => {
    const pageName = PAGE_TITLES[location.pathname];
    document.title = pageName ? `${pageName} — ${BRAND}` : BRAND;
  }, [location.pathname]);
  return null;
}

export default function App() {
  useGlobalArrowNavigation();
  useGlobalShortcuts();
  useGlobalTableNavigation();
  return (
    <AuthProvider>
      <TitleUpdater />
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
          <Route path="/suppliers"     element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <SuppliersPage />
            </ProtectedRoute>
          } />
          <Route path="/planning"      element={
            <ProtectedRoute roles={["Admin", "Production Staff"]}>
              <MLPlanningPage />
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
