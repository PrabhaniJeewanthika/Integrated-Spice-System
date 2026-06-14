import api, { setTokens, clearTokens, getRefreshToken } from "./client";

/** POST /auth/login/ → stores tokens or returns mfa_required flag. */
export async function loginRequest({ username, password, remember_me = false }) {
  const { data } = await api.post("/auth/login/", { username, password, remember_me });
  if (data.mfa_required) return data;           // { mfa_required: true, mfa_token }
  setTokens({ access: data.access, refresh: data.refresh });
  return data.user;
}

/** POST /auth/mfa-verify/ → completes MFA login, stores tokens. */
export async function mfaLoginVerify({ mfa_token, otp_code }) {
  const { data } = await api.post("/auth/mfa-verify/", { mfa_token, otp_code });
  setTokens({ access: data.access, refresh: data.refresh });
  return data.user;
}

/** POST /auth/logout/ — blacklists the current refresh token. */
export async function logoutRequest() {
  const refresh = getRefreshToken();
  try { await api.post("/auth/logout/", { refresh }); } catch { /* ignore */ }
  clearTokens();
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

/** GET  /auth/mfa-setup/ → { secret, uri, mfa_enabled } */
export async function getMFASetup() {
  const { data } = await api.get("/auth/mfa-setup/");
  return data;
}

/** POST /auth/mfa-setup/verify/ { otp_code } → activates MFA */
export async function verifyMFASetup(otp_code) {
  const { data } = await api.post("/auth/mfa-setup/verify/", { otp_code });
  return data;
}

/** DELETE /auth/mfa-setup/ { otp_code } → disables MFA */
export async function disableMFA(otp_code) {
  const { data } = await api.delete("/auth/mfa-setup/", { data: { otp_code } });
  return data;
}

/** GET /auth/activity/ → last 50 activity log entries */
export async function getActivityLog() {
  const { data } = await api.get("/auth/activity/");
  return data;
}

/** GET /auth/users/ → all users (Admin only) */
export async function getUsers() {
  const { data } = await api.get("/auth/users/");
  return data;
}

/** POST /auth/users/ → create new user (Admin only) */
export async function createUser(payload) {
  const { data } = await api.post("/auth/users/", payload);
  return data;
}

/** PATCH /auth/users/<id>/ → update role/is_active/unlock (Admin only) */
export async function updateUser(id, patch) {
  const { data } = await api.patch(`/auth/users/${id}/`, patch);
  return data;
}

/** DELETE /auth/users/<id>/ → permanently delete user (Admin only) */
export async function deleteUser(id) {
  const { data } = await api.delete(`/auth/users/${id}/`);
  return data;
}
