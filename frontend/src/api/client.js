import axios from "axios";

/**
 * Axios API client
 * -----------------
 * Central HTTP client for talking to the Django REST API.
 *
 * Features:
 *  - Base URL from REACT_APP_API_URL (defaults to http://localhost:8000/api).
 *  - Automatically attaches the JWT access token to every request.
 *  - On a 401 response, tries to refresh the access token once using the
 *    refresh token, then retries the original request. If refresh fails, it
 *    clears tokens so the app falls back to the sign-in page.
 */

let API_URL = process.env.REACT_APP_API_URL || "http://localhost:8000/api";
// If accessed via localtunnel or localhost.run, use relative path so React's proxy handles it
if (window.location.hostname.includes("loca.lt") || window.location.hostname.includes("lhr.life")) {
  API_URL = "/api";
} 
// If accessed from a phone/network IP locally, replace 'localhost' with the actual IP
else if (API_URL.includes("localhost") && window.location.hostname !== "localhost") {
  API_URL = API_URL.replace("localhost", window.location.hostname);
}

export const TOKEN_KEYS = {
  access: "spice_access_token",
  refresh: "spice_refresh_token",
};

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEYS.access);
}

export function getRefreshToken() {
  return localStorage.getItem(TOKEN_KEYS.refresh);
}

export function setTokens({ access, refresh }) {
  if (access) localStorage.setItem(TOKEN_KEYS.access, access);
  if (refresh) localStorage.setItem(TOKEN_KEYS.refresh, refresh);
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEYS.access);
  localStorage.removeItem(TOKEN_KEYS.refresh);
}

const api = axios.create({
  baseURL: API_URL,
  headers: { 
    "Content-Type": "application/json",
    "Bypass-Tunnel-Reminder": "true" 
  },
  timeout: 15000,
});

// Attach access token to outgoing requests
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // When sending FormData (file uploads), remove the hardcoded JSON content-type
  // so Axios can auto-set multipart/form-data with the correct boundary.
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }
  return config;
});

// Handle expired access tokens by refreshing once
let isRefreshing = false;
let queued = [];

function processQueue(error, token = null) {
  queued.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  queued = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // Only try to refresh on a 401 that we haven't already retried,
    // and never for the login/refresh endpoints themselves.
    const isAuthEndpoint =
      original?.url?.includes("/auth/login") ||
      original?.url?.includes("/auth/refresh");

    if (error.response?.status === 401 && !original._retry && !isAuthEndpoint) {
      const refresh = getRefreshToken();
      if (!refresh) {
        clearTokens();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Wait for the in-flight refresh to finish
        return new Promise((resolve, reject) => {
          queued.push({ resolve, reject });
        })
          .then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return api(original);
          })
          .catch((err) => Promise.reject(err));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(`${API_URL}/auth/refresh/`, {
          refresh,
        });
        setTokens({ access: data.access });
        processQueue(null, data.access);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearTokens();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
