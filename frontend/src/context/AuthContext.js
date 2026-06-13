import { createContext, useContext, useEffect, useState } from "react";

/**
 * AuthContext
 * -----------
 * Provides authentication state across the app.
 *
 * NOTE (Sprint 1): Authentication is MOCKED here so we can build and test the
 * UI/navigation flow. In Sprint 2 the `login` function will be replaced with a
 * real call to the Django REST API (JWT + MFA) and the user will be loaded
 * from a token instead of localStorage demo data.
 */

const AuthContext = createContext(null);

// Demo accounts for Sprint 1 (frontend-only). Remove in Sprint 2.
const DEMO_USERS = [
  { username: "admin", password: "admin123", name: "System Admin", role: "Admin" },
  { username: "staff", password: "staff123", name: "Production Staff", role: "Production Staff" },
  { username: "order", password: "order123", name: "Order Manager", role: "Order Manager" },
];

const STORAGE_KEY = "spice_auth_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on first load
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setLoading(false);
  }, []);

  /**
   * Mock login. Returns { success, error }.
   * Sprint 2: replace with POST /api/auth/login/ (returns JWT tokens).
   */
  const login = async ({ username, password }) => {
    // Simulate a small network delay for realistic UX
    await new Promise((resolve) => setTimeout(resolve, 500));

    const match = DEMO_USERS.find(
      (u) => u.username === username && u.password === password
    );

    if (!match) {
      return { success: false, error: "Invalid username or password." };
    }

    const sessionUser = {
      username: match.username,
      name: match.name,
      role: match.role,
    };
    setUser(sessionUser);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
    return { success: true };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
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
