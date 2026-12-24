import { BASE_URL } from "../api/axios";

// ==========================================
// COMPANY DATA NORMALIZATION
// ==========================================

export function normalizeCompany(company = {}) {

  const logo =
    company.logo_url ||
    company.logo ||
    "";

  let logoUrl = "";

  if (typeof logo === "string" && logo) {
    try {
      const url = new URL(logo, `${BASE_URL}/`);

      if (["http:", "https:"].includes(url.protocol)) {
        logoUrl = url.href;
      }
    } catch {
      logoUrl = "";
    }
  }

  return {
    ...company,
    logo: logoUrl,
    name: company.name || "Company",
    invoice_config: company.invoice_config || {},
  };

}

export function readCompany(response) {

  const company =
    response?.company ||
    response?.data?.company ||
    response?.data ||
    response;

  if (!company || company.id == null) {
    throw new Error("Invalid company response.");
  }

  return normalizeCompany(company);

}


// ==========================================
// FETCH ALL PAGINATION PAGES
// ==========================================

export async function fetchAllPages(fetchPage, listKey) {

  const records = [];

  const seen = new Set();

  let page = 1;

  while (true) {

    const response = await fetchPage({
      page,
      page_size: 100,
    });

    const body =
      response?.[listKey] !== undefined
        ? response
        : response?.data ?? response;

    const rows = Array.isArray(body)
      ? body
      : body?.[listKey] ?? body?.results;

    if (!Array.isArray(rows)) {
      throw new Error("Invalid list response.");
    }

    let added = 0;

    for (const row of rows) {

      const id = String(row.id);

      if (!seen.has(id)) {

        seen.add(id);

        records.push(row);

        added++;

      }

    }

    const next = body?.next ?? response?.next;

    if (!next) break;

    if (added === 0) {
      throw new Error("Invalid pagination response.");
    }

    page++;

  }

  return records;

}


// ==========================================
// INVOICE DATA NORMALIZATION
// ==========================================

export function normalizeInvoice(invoice) {

  return {

    ...invoice,

    id: invoice.id,

    companyId:
      invoice.companyId ??
      invoice.company?.id ??
      invoice.company,

    companyDetails: normalizeCompany(
      invoice.company_details ??
      invoice.companyDetails ??
      {}
    ),

    invoiceNumber:
      invoice.invoice_number ??
      invoice.invoiceNumber,

    invoiceDate:
      invoice.invoice_date ??
      invoice.invoiceDate,

    buyerDetails:
      invoice.buyer_details ??
      invoice.buyerDetails ??
      {},

    consigneeDetails:
      invoice.consignee_details ??
      invoice.consigneeDetails ??
      {},

    invoiceDetails:
      invoice.invoice_details ??
      invoice.invoiceDetails ??
      {},

    customFields:
      invoice.custom_fields ??
      invoice.customFields ??
      {},

    taxType:
      invoice.tax_type ??
      invoice.taxType,

    items: (invoice.items || []).map((item) => ({
      ...item,

      quantity: Number(item.quantity || 0),

      rate: Number(item.rate || 0),

      discount: Number(item.discount || 0),

      gstRate: Number(item.gstRate || 0),

    })),

    subtotal: Number(invoice.subtotal || 0),

    discount: Number(invoice.discount || 0),

    taxableAmount: Number(
      invoice.taxable_amount ??
      invoice.taxableAmount ??
      0
    ),

    cgst: Number(invoice.cgst || 0),

    sgst: Number(invoice.sgst || 0),

    igst: Number(invoice.igst || 0),

    taxAmount: Number(
      invoice.total_tax ??
      invoice.taxAmount ??
      0
    ),

    roundOff: Number(
      invoice.round_off ??
      invoice.roundOff ??
      0
    ),

    totalAmount: Number(
      invoice.total_amount ??
      invoice.totalAmount ??
      0
    ),

    taxSummary: (
      invoice.tax_summary ??
      invoice.taxSummary ??
      []
    ).map((tax) => ({

      ...tax,

      taxableAmount: Number(
        tax.taxableAmount ??
        tax.taxable_amount ??
        0
      ),

      gstRate: Number(tax.gstRate || 0),

      cgst: Number(tax.cgst || 0),

      sgst: Number(tax.sgst || 0),

      igst: Number(tax.igst || 0),

    })),

    amountInWords:
      invoice.amount_in_words ??
      invoice.amountInWords ??
      "",

    taxAmountInWords:
      invoice.tax_amount_in_words ??
      invoice.taxAmountInWords ??
      "",

    declaration: invoice.declaration || "",

  };

}

export function readInvoice(response) {

  const invoice =
    response?.invoice ||
    response?.data?.invoice ||
    response?.data ||
    response;

  if (!invoice?.id) {
    throw new Error("Invalid invoice response.");
  }

  return normalizeInvoice(invoice);

}


// ==========================================
// API ERROR MESSAGE
// ==========================================

export function getApiError(
  error,
  fallback = "Something went wrong."
) {

  if (error.code === "ECONNABORTED") {
    return "Server is taking longer than expected. Please try again.";
  }

  if (error.response?.status >= 500) {
    return "Server error. Please try again later.";
  }

  const data = error.response?.data;

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  function formatErrors(value, path = "") {

    if (typeof value === "string") {
      return path ? `${path}: ${value}` : value;
    }

    if (Array.isArray(value)) {
      return value
        .map((item) => formatErrors(item, path))
        .filter(Boolean)
        .join(" ");
    }

    if (value && typeof value === "object") {
      return Object.entries(value)
        .map(([key, item]) =>
          formatErrors(
            item,
            path ? `${path}.${key}` : key
          )
        )
        .filter(Boolean)
        .join(" ");
    }

    return "";

  }

  if (data && typeof data === "object") {
    return formatErrors(data) || fallback;
  }

  return error.message || fallback;

}