import axios from "axios";

// ==========================================
// BASE URL
// ==========================================

export const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).trim().replace(/\/+$/, "");

if (!BASE_URL) {
  throw new Error("VITE_API_BASE_URL is missing");
}

// ==========================================
// TOKEN STORAGE
// ==========================================

const ACCESS_TOKEN_KEY = "billing_access_token";

const REFRESH_TOKEN_KEY = "billing_refresh_token";

export const getAccessToken = () => {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
};

export const getRefreshToken = () => {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
};

export const setTokens = (tokens) => {
  sessionStorage.setItem(
    ACCESS_TOKEN_KEY,
    tokens.access
  );

  sessionStorage.setItem(
    REFRESH_TOKEN_KEY,
    tokens.refresh
  );
};

export const clearTokens = () => {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
};

const expireSession = () => {
  clearTokens();

  window.dispatchEvent(
    new Event("billing:auth-expired")
  );
};

// ==========================================
// PUBLIC AXIOS INSTANCE
// ==========================================

export const publicApi = axios.create({
  baseURL: BASE_URL,

  timeout: 60000,

  headers: {
    "Content-Type": "application/json",
  },
});

// ==========================================
// AUTHENTICATED AXIOS INSTANCE
// ==========================================

const api = axios.create({
  baseURL: BASE_URL,

  timeout: 60000,

  headers: {
    "Content-Type": "application/json",
  },
});

// ==========================================
// AUTOMATIC TOKEN REFRESH
// ==========================================

let refreshPromise = null;

export const refreshAccessToken = () => {

  if (refreshPromise) {
    return refreshPromise;
  }

  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    expireSession();

    return Promise.reject(
      new Error("Session expired")
    );
  }

  refreshPromise = publicApi
    .post("/api/auth/refresh/", {
      refresh: refreshToken,
    })

    .then(({ data }) => {

      const tokens = data.tokens || data;

      if (!tokens.access) {
        throw new Error(
          "Invalid refresh token response"
        );
      }

      // Prevent an old request from restoring
      // tokens after user logout.

      if (getRefreshToken() !== refreshToken) {
        throw new Error("Session changed");
      }

      setTokens({
        access: tokens.access,

        refresh: tokens.refresh || refreshToken,
      });

      return tokens.access;
    })

    .catch((error) => {

      const status = error.response?.status;

      if (
        [400, 401, 403].includes(status) &&
        getRefreshToken() === refreshToken
      ) {
        expireSession();
      }

      throw error;
    })

    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
};

// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

api.interceptors.request.use(

  (config) => {

    const accessToken = getAccessToken();

    if (accessToken) {

      config.headers.Authorization =
        `Bearer ${accessToken}`;
    }

    return config;
  },

  (error) => Promise.reject(error)
);

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(

  (response) => response,

  async (error) => {

    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {

      const currentToken = getAccessToken();

      // Another request may already have
      // refreshed the access token.

      if (
        currentToken &&
        originalRequest.headers.Authorization !==
          `Bearer ${currentToken}`
      ) {

        originalRequest.headers.Authorization =
          `Bearer ${currentToken}`;

        return api(originalRequest);
      }

      const newAccessToken =
        await refreshAccessToken();

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);

    } catch (refreshError) {

      return Promise.reject(refreshError);
    }
  }
);

export default api;