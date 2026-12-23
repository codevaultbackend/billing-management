const STORAGE_KEY = "billing-invoices-v1";

export function getInvoices() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function getCompanyInvoices(companyId) {
  return getInvoices().filter(
    (invoice) =>
      String(invoice.companyId) === String(companyId)
  );
}

export function getInvoiceById(invoiceId) {
  return getInvoices().find(
    (invoice) => invoice.id === invoiceId
  );
}

export function generateInvoiceNumber(companyId) {
  const invoices = getCompanyInvoices(companyId);

  let sequence = invoices.length + 1;

  let invoiceNumber;

  do {
    invoiceNumber = `INV-${String(sequence).padStart(4, "0")}`;
    sequence++;
  } while (
    invoices.some(
      (invoice) => invoice.invoiceNumber === invoiceNumber
    )
  );

  return invoiceNumber;
}

export function saveInvoice(invoice) {
  const invoices = getInvoices();

  const exists = invoices.some(
    (item) =>
      String(item.companyId) === String(invoice.companyId) &&
      item.invoiceNumber.trim().toLowerCase() ===
        invoice.invoiceNumber.trim().toLowerCase()
  );

  if (exists) {
    throw new Error("Invoice number already exists.");
  }

  const newInvoice = {
    ...invoice,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([newInvoice, ...invoices])
  );

  return newInvoice;
}