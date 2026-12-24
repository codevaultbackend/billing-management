import { useEffect, useState } from "react";

import {
  ArrowLeft,
  Printer,
  Download,
  Loader2,
} from "lucide-react";

import {
  useParams,
  useNavigate,
} from "react-router-dom";

import invoiceApi from "../api/invoiceApi";

import {
  readInvoice,
  getApiError,
} from "../utils/apiData";

import {
  calculateItem,
  formatCurrency,
} from "../utils/calculations";


// ==========================================
// TABLE CELL STYLING
// ==========================================

const cell = "border border-black p-2 align-top";


// ==========================================
// BUYER AND CONSIGNEE
// ==========================================

function PartyDetails({ title, party }) {

  return (

    <div className="p-3 border-b border-black">

      <p className="text-[10px] mb-1">
        {title}
      </p>

      <p className="font-bold">
        {party?.name}
      </p>

      <p className="whitespace-pre-wrap">
        {party?.address}
      </p>

      <p>
        GSTIN: {party?.gstin || "-"}
      </p>

      <p>
        State: {party?.state || "-"},
        Code: {party?.stateCode || "-"}
      </p>

    </div>

  );

}


// ==========================================
// INVOICE PRINT LAYOUT
// ==========================================

function InvoiceDocument({
  invoice,
  embedded = false,
}) {

  const navigate = useNavigate();

  const company = invoice.companyDetails || {};

  const details = invoice.invoiceDetails || {};

  const configuredFields = Array.isArray(
    company.invoice_config?.custom_fields
  )
    ? company.invoice_config.custom_fields
    : [];

  const metadata = [

    ["Invoice No.", invoice.invoiceNumber],

    ["Dated", invoice.invoiceDate],

    ["E-Way Bill No.", details.ewayBillNumber],

    ["Delivery Note", details.deliveryNote],

    ["Mode / Terms of Payment", details.paymentTerms],

    ["Reference No.", details.referenceNumber],

    ["Reference Date", details.referenceDate],

    ["Other References", details.otherReferences],

    ["Buyer's Order No.", details.buyerOrderNumber],

    ["Order Date", details.buyerOrderDate],

    ["Dispatch Doc No.", details.dispatchDocumentNumber],

    ["Delivery Note Date", details.deliveryNoteDate],

    ["Dispatched Through", details.dispatchedThrough],

    ["Destination", details.destination],

    ["Bill of Lading / LR-RR No.", details.billOfLading],

    ["Motor Vehicle No.", details.motorVehicleNumber],

    ["Terms of Delivery", details.deliveryTerms],

    ["Place of Supply", details.placeOfSupply],

    ...Object.entries(invoice.customFields || {}).map(
      ([key, value]) => [

        configuredFields.find(
          (field) => field.name === key
        )?.label || key,

        value,

      ]
    ),

  ];


  return (

    <div className="max-w-[1100px] mx-auto">

      {/* PRINT TOOLBAR */}

      {!embedded && (

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 print:hidden">

          <button
            type="button"
            onClick={() =>
              navigate(`/view-invoices/${invoice.companyId}`)
            }
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >

            <ArrowLeft size={18} />

            Back to Invoices

          </button>

          <div className="flex gap-3">

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
            >

              <Printer size={18} />

              Print

            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-3 rounded-lg bg-blue-600 text-white text-sm font-medium"
            >

              <Download size={18} />

              Save as PDF

            </button>

          </div>

        </div>

      )}

      {/* PRINTABLE INVOICE */}

      <div className="overflow-x-auto print:overflow-visible">

        <article
          id="invoice-print"
          className="mx-auto w-[794px] min-h-[1123px] bg-white text-black p-8 text-[11px] leading-relaxed shadow-sm print:shadow-none"
        >

          <h1 className="text-center text-lg font-bold mb-3">
            Tax Invoice
          </h1>

          <div className="border border-black">

            {/* TOP INVOICE DETAILS */}

            <div className="grid grid-cols-2">

              <div className="border-r border-black">

                <div className="p-3 border-b border-black">

                  {company.logo && (

                    <img
                      src={company.logo}
                      crossOrigin="anonymous"
                      alt={`${company.name} logo`}
                      className="w-[160px] h-[60px] object-contain object-left mb-3"
                    />

                  )}

                  <h2 className="text-sm font-bold">
                    {company.name}
                  </h2>

                  <p className="whitespace-pre-wrap">
                    {company.address}
                  </p>

                  <p>
                    GSTIN: {company.gstin || "-"}
                  </p>

                  <p>

                    State: {company.state || "-"},
                    Code: {company.state_code || "-"}

                  </p>

                </div>

                <PartyDetails
                  title="Consignee (Ship To)"
                  party={invoice.consigneeDetails}
                />

                <PartyDetails
                  title="Buyer (Bill To)"
                  party={invoice.buyerDetails}
                />

              </div>

              {/* INVOICE METADATA */}

              <div className="grid grid-cols-2 content-start">

                {metadata.map(([label, value]) => (

                  <div
                    key={label}
                    className="p-2 border-b border-r border-black min-h-[43px]"
                  >

                    <p className="text-[10px]">
                      {label}
                    </p>

                    <p className="font-semibold break-words">
                      {value || "-"}
                    </p>

                  </div>

                ))}

              </div>

            </div>

            {/* INVOICE ITEMS TABLE */}

            <table className="w-full border-collapse text-[10px]">

              <thead>

                <tr>

                  {[
                    "Sl.",
                    "Description of Goods / Services",
                    "HSN/SAC",
                    "Quantity",
                    "Rate",
                    "Per",
                    "Disc %",
                    "Amount",
                  ].map((heading) => (

                    <th key={heading} className={cell}>
                      {heading}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {invoice.items.map((item, index) => (

                  <tr key={item.id || index}>

                    <td className={cell}>
                      {index + 1}
                    </td>

                    <td className={cell}>
                      {item.description}
                    </td>

                    <td className={cell}>
                      {item.hsn}
                    </td>

                    <td className={cell}>
                      {item.quantity}
                    </td>

                    <td className={cell}>
                      {formatCurrency(item.rate)}
                    </td>

                    <td className={cell}>
                      {item.unit}
                    </td>

                    <td className={cell}>
                      {item.discount}
                    </td>

                    <td className={`${cell} text-right`}>

                      {formatCurrency(
                        Number(
                          item.taxableAmount ??
                          calculateItem(item).taxableAmount
                        )
                      )}

                    </td>

                  </tr>

                ))}

                {/* TAX ROWS */}

                {[

                  [
                    "Taxable Amount",
                    invoice.taxableAmount,
                  ],

                  ...(invoice.taxType === "intra"
                    ? [
                        ["CGST", invoice.cgst],
                        ["SGST", invoice.sgst],
                      ]
                    : [
                        ["IGST", invoice.igst],
                      ]),

                  ["Round Off", invoice.roundOff],

                ].map(([label, amount]) => (

                  <tr key={label}>

                    <td
                      colSpan={7}
                      className={`${cell} text-right`}
                    >
                      {label}
                    </td>

                    <td className={`${cell} text-right`}>
                      {formatCurrency(amount)}
                    </td>

                  </tr>

                ))}

                {/* GRAND TOTAL */}

                <tr className="font-bold">

                  <td
                    colSpan={7}
                    className={`${cell} text-right`}
                  >
                    Total
                  </td>

                  <td className={`${cell} text-right`}>
                    {formatCurrency(invoice.totalAmount)}
                  </td>

                </tr>

              </tbody>

            </table>

            {/* AMOUNT IN WORDS */}

            <div className="p-3 border-b border-black">

              <p>
                Amount Chargeable (in words)
              </p>

              <p className="font-bold">
                {invoice.amountInWords}
              </p>

            </div>

            {/* HSN AND GST SUMMARY */}

            <table className="w-full border-collapse text-[10px]">

              <thead>

                <tr>

                  {[
                    "HSN/SAC",
                    "Taxable Value",
                    "GST Rate",
                    "CGST",
                    "SGST",
                    "IGST",
                    "Total Tax",
                  ].map((heading) => (

                    <th key={heading} className={cell}>
                      {heading}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {(invoice.taxSummary || []).map(
                  (tax, index) => (

                    <tr key={index}>

                      <td className={cell}>
                        {tax.hsn}
                      </td>

                      <td className={cell}>
                        {formatCurrency(tax.taxableAmount)}
                      </td>

                      <td className={cell}>
                        {tax.gstRate}%
                      </td>

                      <td className={cell}>
                        {formatCurrency(tax.cgst)}
                      </td>

                      <td className={cell}>
                        {formatCurrency(tax.sgst)}
                      </td>

                      <td className={cell}>
                        {formatCurrency(tax.igst)}
                      </td>

                      <td className={cell}>

                        {formatCurrency(

                          Number(tax.cgst || 0) +

                          Number(tax.sgst || 0) +

                          Number(tax.igst || 0)

                        )}

                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

            {/* TAX AMOUNT IN WORDS */}

            <div className="p-3 border-b border-black">

              <p>
                Tax Amount (in words):
              </p>

              <p className="font-bold">
                {invoice.taxAmountInWords}
              </p>

            </div>

            {/* DECLARATION AND SIGNATURE */}

            <div className="grid grid-cols-2">

              <div className="p-3 border-r border-black">

                <p className="font-bold underline mb-2">
                  Declaration
                </p>

                <p>
                  {invoice.declaration}
                </p>

              </div>

              <div className="p-3 flex flex-col justify-between min-h-[100px] text-right">

                <p className="font-bold">
                  For {company.name}
                </p>

                <p>
                  Authorised Signatory
                </p>

              </div>

            </div>

          </div>

          <p className="text-center mt-4">

            This is a Computer Generated Invoice

          </p>

        </article>

      </div>

    </div>

  );

}


// ==========================================
// FETCH SINGLE INVOICE PAGE
// ==========================================

function InvoicePreviewPage({ invoiceId }) {

  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);

  useEffect(() => {

    let active = true;

    const fetchInvoice = async () => {

      setLoading(true);
      setError("");

      try {

        const response =
          await invoiceApi.getInvoiceById(invoiceId);

        const invoiceData = readInvoice(response);

        if (active) {

          setInvoice(invoiceData);

        }

      } catch (err) {

        if (active) {

          setError(
            getApiError(err, "Unable to fetch invoice.")
          );

        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    };

    fetchInvoice();

    return () => {
      active = false;
    };

  }, [invoiceId, retry]);


  if (loading) {

    return (

      <div className="min-h-[400px] flex flex-col items-center justify-center">

        <Loader2
          size={36}
          className="animate-spin text-blue-600 mb-4"
        />

        <p className="text-sm text-slate-500">
          Loading invoice...
        </p>

      </div>

    );

  }

  if (error || !invoice) {

    return (

      <div className="p-8 text-center">

        <p role="alert" className="text-sm text-red-500">

          {error || "Invoice not found."}

        </p>

        <div className="mt-5 flex justify-center gap-3">

          <button
            onClick={() => navigate("/view-invoices")}
            className="px-4 py-2 border rounded-lg text-sm"
          >
            Back to Invoices
          </button>

          <button
            onClick={() => setRetry((value) => value + 1)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm"
          >
            Retry
          </button>

        </div>

      </div>

    );

  }

  return (

    <InvoiceDocument invoice={invoice} />

  );

}


// ==========================================
// MAIN EXPORT
// ==========================================

export default function InvoicePreview({
  invoiceData = null,
}) {

  const { invoiceId } = useParams();

  // Hidden preview during Save & Generate:
  // use the invoice already returned by Django.

  if (invoiceData) {

    return (

      <InvoiceDocument
        invoice={invoiceData}
        embedded
      />

    );

  }

  // Normal preview page:
  // fetch the saved invoice using its UUID.

  return (

    <InvoicePreviewPage
      key={invoiceId}
      invoiceId={invoiceId}
    />

  );

}