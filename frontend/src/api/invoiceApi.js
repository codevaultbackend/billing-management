import api from "./axios";

// ==========================================
// INVOICE API
// ==========================================

export const invoiceApi = {

  // ========================================
  // CREATE INVOICE
  // ========================================

  createInvoice: async (invoiceData) => {

    const response = await api.post(
      "/api/invoices/",
      invoiceData
    );

    return response.data;
  },

  // ========================================
  // FETCH ALL INVOICES
  // ========================================

  getInvoices: async (params = {}) => {

    const response = await api.get(
      "/api/invoices/",
      {
        params,
      }
    );

    return response.data;
  },

  // ========================================
  // FETCH COMPANY-WISE INVOICES
  // ========================================

  getInvoicesByCompany: async (
    companyId,
    filters = {}
  ) => {

    const response = await api.get(
      "/api/invoices/",
      {
        params: {
          ...filters,
          company: companyId,
        },
      }
    );

    return response.data;
  },

  // ========================================
  // FETCH SINGLE INVOICE
  // ========================================

  getInvoiceById: async (invoiceId) => {

    const response = await api.get(
      `/api/invoices/${invoiceId}/`
    );

    return response.data;
  },

  // ========================================
  // GET NEXT INVOICE NUMBER
  // ========================================

  getNextInvoiceNumber: async (companyId) => {

    const response = await api.get(

      "/api/invoices/next-number/",

      {
        params: {
          company: companyId,
        },
      }
    );

    return response.data;
  },

  // ========================================
  // SEARCH INVOICES
  // ========================================

  searchInvoices: async (
    companyId,
    searchText
  ) => {

    const response = await api.get(
      "/api/invoices/",
      {
        params: {
          company: companyId,
          search: searchText,
        },
      }
    );

    return response.data;
  },

  // ========================================
  // FILTER INVOICES BY DATE
  // ========================================

  filterInvoicesByDate: async (
    companyId,
    fromDate,
    toDate
  ) => {

    const response = await api.get(
      "/api/invoices/",
      {
        params: {
          company: companyId,
          from_date: fromDate,
          to_date: toDate,
        },
      }
    );

    return response.data;
  },

};

export default invoiceApi;