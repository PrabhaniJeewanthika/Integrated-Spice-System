import api, { setTokens, clearTokens } from "./client";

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

/** PATCH /auth/me/ → update first_name, last_name, email. */
export async function updateProfile(fields) {
  const { data } = await api.patch("/auth/me/", fields);
  return data;
}

/** POST /auth/change-password/ → { current_password, new_password }. */
export async function changePassword({ current_password, new_password }) {
  const { data } = await api.post("/auth/change-password/", { current_password, new_password });
  return data;
}

/** Clear local tokens (server-side JWTs are stateless). */
export function logoutRequest() {
  clearTokens();
}

/** POST /auth/register/  →  { access, refresh, user } */
export async function registerRequest(data) {
  const { data: res } = await api.post("/auth/register/", data);
  return res;
}

/** POST /auth/password-reset/  →  { detail, dev_link? } */
export async function passwordResetRequest(email) {
  const { data } = await api.post("/auth/password-reset/", { email });
  return data;
}

/** POST /auth/password-reset/confirm/  →  { detail } */
export async function passwordResetConfirm({ uid, token, new_password, confirm_password }) {
  const { data } = await api.post("/auth/password-reset/confirm/", {
    uid, token, new_password, confirm_password,
  });
  return data;
}

/** GET /auth/preferences/  →  { key: value, … } */
export async function getPreferences() {
  const { data } = await api.get("/auth/preferences/");
  return data;
}

/** PATCH /auth/preferences/  →  merged preference object */
export async function updatePreferences(patch) {
  const { data } = await api.patch("/auth/preferences/", patch);
  return data;
}
