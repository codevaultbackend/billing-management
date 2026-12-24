import api from "./axios";

export const companyApi = {

  getCompanies: async (params = {}) => {
    const response = await api.get(
      "/api/companies/",
      { params }
    );

    return response.data;
  },

  getCompanyById: async (companyId) => {
    const response = await api.get(
      `/api/companies/${companyId}/`
    );

    return response.data;
  },

};

export default companyApi;