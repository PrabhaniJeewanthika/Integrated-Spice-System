import { createContext, useContext, useEffect, useState } from "react";
import { loginRequest, fetchCurrentUser, logoutRequest } from "../api/auth";
import { getAccessToken } from "../api/client";

/**
 * AuthContext
 * -----------
 * Provides authentication state across the app.
 *
 * Sprint 2: now backed by the real Django REST API (JWT).
 *  - login()  → POST /api/auth/login/ (stores access + refresh tokens)
 *  - on load  → if a token exists, restore the session via GET /api/auth/me/
 *  - logout() → clears tokens
 */

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on first load if we have a stored token
  useEffect(() => {
    async function restore() {
      if (!getAccessToken()) {
        setLoading(false);
        return;
      }
      try {
        const me = await fetchCurrentUser();
        setUser(me);
      } catch {
        // token invalid/expired and refresh failed → stay logged out
        logoutRequest();
      } finally {
        setLoading(false);
      }
    }
    restore();
  }, []);

  /**
   * Real login against the Django API. Returns { success, error }.
   */
  const login = async ({ username, password }) => {
    try {
      const me = await loginRequest({ username, password });
      setUser(me);
      return { success: true };
    } catch (err) {
      const status = err?.response?.status;
      const error =
        status === 401
          ? "Invalid username or password."
          : "Unable to sign in. Please check your connection and try again.";
      return { success: false, error };
    }
  };

  const logout = () => {
    logoutRequest();
    setUser(null);
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Convenience hook
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>");
  }
  return ctx;
}
