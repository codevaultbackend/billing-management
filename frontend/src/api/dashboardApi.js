import api from "./axios";

// ==========================================
// DASHBOARD API
// ==========================================

export const dashboardApi = {

  // ========================================
  // FETCH DASHBOARD SUMMARY
  // ========================================

  getDashboard: async () => {

    const response = await api.get(
      "/api/dashboard/"
    );

    return response.data;
  },

};

export default dashboardApi;