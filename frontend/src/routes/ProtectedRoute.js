import { Navigate, useLocation } from "react-router-dom";
import { Center, Spinner } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";

/**
 * ProtectedRoute
 * --------------
 * Guards routes that require authentication. Optionally restricts access to
 * specific user roles (Admin, Production Staff, Order Manager).
 *
 * Usage:
 *   <ProtectedRoute><Dashboard /></ProtectedRoute>
 *   <ProtectedRoute roles={["Admin"]}><Settings /></ProtectedRoute>
 */
export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  // Wait until the session has been restored before deciding
  if (loading) {
    return (
      <Center h="100vh">
        <Spinner size="xl" color="spice.600" thickness="4px" />
      </Center>
    );
  }

  // Not logged in → send to sign-in, remembering where they wanted to go
  if (!isAuthenticated) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  // Logged in but role not allowed → send to dashboard
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
