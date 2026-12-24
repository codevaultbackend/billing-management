import api, {
  publicApi,
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  refreshAccessToken,
} from "./axios";

// ==========================================
// AUTHENTICATION API
// ==========================================

export const authApi = {

  // ========================================
  // LOGIN
  // ========================================

  login: async (email, password) => {

    const response = await publicApi.post(
      "/api/auth/login/",
      {
        email,
        password,
      }
    );

    const data = response.data;

    const tokens = data.tokens || data;

    if (!tokens.access || !tokens.refresh) {

      throw new Error(
        "Access or refresh token missing in login response"
      );
    }

    setTokens({
      access: tokens.access,
      refresh: tokens.refresh,
    });

    return data;
  },

  // ========================================
  // GET LOGGED-IN USER
  // ========================================

  getMe: async () => {

    const response = await api.get(
      "/api/auth/me/"
    );

    return response.data;
  },

  // ========================================
  // REFRESH ACCESS TOKEN
  // ========================================

  refresh: async () => {

    return refreshAccessToken();
  },

  // ========================================
  // LOGOUT
  // ========================================

  logout: async () => {

    const revokeToken = async () => {

      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        return null;
      }

      const response = await publicApi.post(

        "/api/auth/logout/",

        {
          refresh: refreshToken,
        },

        {
          headers: {
            Authorization: `Bearer ${getAccessToken()}`,
          },
        }
      );

      return response.data;
    };

    try {

      if (!getRefreshToken()) {
        return null;
      }

      try {

        return await revokeToken();

      } catch (error) {

        if (error.response?.status !== 401) {
          throw error;
        }

        await refreshAccessToken();

        return await revokeToken();
      }

    } finally {

      clearTokens();
    }
  },
};

export default authApi;