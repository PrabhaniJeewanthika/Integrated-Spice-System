import api, { setTokens, clearTokens } from "./client";

/**
 * Auth API service
 * -----------------
 * Thin wrappers around the Django auth endpoints.
 */

/** POST /auth/login/ → stores tokens, returns the user object. */
export async function loginRequest({ username, password }) {
  const { data } = await api.post("/auth/login/", { username, password });
  setTokens({ access: data.access, refresh: data.refresh });
  return data.user;
}

/** GET /auth/me/ → current authenticated user (used to restore session). */
export async function fetchCurrentUser() {
  const { data } = await api.get("/auth/me/");
  return data;
}

/** Clear local tokens (server-side JWTs are stateless). */
export function logoutRequest() {
  clearTokens();
}
