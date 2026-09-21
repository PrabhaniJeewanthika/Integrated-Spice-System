import { createContext, useContext, useEffect, useState } from "react";
import { loginRequest, mfaLoginVerify, fetchCurrentUser, logoutRequest } from "../api/auth";
import { getAccessToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on first load if a stored token exists
  useEffect(() => {
    async function restore() {
      if (!getAccessToken()) { setLoading(false); return; }
      try {
        const me = await fetchCurrentUser();
        setUser(me);
      } catch {
        logoutRequest();
      } finally {
        setLoading(false);
      }
    }
    restore();
  }, []);

  /**
   * Login. Returns:
   *   { success: true }                          — logged in normally
   *   { success: false, mfa_required: true, mfa_token } — MFA step needed
   *   { success: false, error: "..." }           — error
   */
  const login = async ({ username, password, remember_me = false }) => {
    try {
      const result = await loginRequest({ username, password, remember_me });
      // MFA gate — result has mfa_required flag, not a user object
      if (result?.mfa_required) {
        return { success: false, mfa_required: true, mfa_token: result.mfa_token };
      }
      setUser(result);
      return { success: true };
    } catch (err) {
      const data   = err?.response?.data;
      const status = err?.response?.status;
      const error  =
        status === 403 ? (data?.error || "Account is locked.")
        : status === 401 ? "Invalid username or password."
        : data?.detail || data?.error || "Unable to sign in. Please check your connection and try again.";
      return { success: false, error };
    }
  };

  const verifyMfa = async (mfa_token, otp_code) => {
    const user = await mfaLoginVerify({ mfa_token, otp_code });
    setUser(user);
  };

  const logout = () => {
    logoutRequest();   // also hits /api/auth/logout/ to blacklist token
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated: Boolean(user), login, logout, verifyMfa }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
