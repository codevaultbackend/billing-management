import {
  ArrowLeft,
  Printer,
  Download,
} from "lucide-react";

import {
  useParams,
  useNavigate,
  Navigate,
} from "react-router-dom";

import {
  getInvoiceById,
} from "../data/invoices";

import {
  calculateItem,
  formatCurrency,
} from "../utils/calculations";

/* ==========================================
   TABLE CELL STYLING
========================================== */

const cell = "border border-black p-2 align-top";

/* ==========================================
   BUYER AND CONSIGNEE DETAILS
========================================== */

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

/* ==========================================
   INVOICE PREVIEW COMPONENT
========================================== */

export default function InvoicePreview({
  invoiceData = null,
}) {

  const { invoiceId } = useParams();

  const navigate = useNavigate();

  /* ==========================================
     GET INVOICE DATA
  ========================================== */

  const invoice =
    invoiceData ?? getInvoiceById(invoiceId);

  if (!invoice) {

    return (
      <Navigate
        to="/view-invoices"
        replace
      />
    );

  }

  const company = invoice.companyDetails;

  const details = invoice.invoiceDetails || {};

  /* ==========================================
     INVOICE METADATA
  ========================================== */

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

  ];

  return (

    <div className="max-w-[1100px] mx-auto">

      {/* ==========================================
          PRINT TOOLBAR
      ========================================== */}

      {!invoiceData && (

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 print:hidden">

          <button
            type="button"
            onClick={() =>
              navigate(
                `/view-invoices/${invoice.companyId}`
              )
            }
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >

            <ArrowLeft size={18} />

            Back to Invoices

          </button>

          <div className="flex gap-3">

            {/* PRINT BUTTON */}

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
            >

              <Printer size={18} />

              Print

            </button>

            {/* SAVE PDF BUTTON */}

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

      {/* ==========================================
          PRINTABLE INVOICE CONTAINER
      ========================================== */}

      <div className="overflow-x-auto print:overflow-visible">

        <article
          id="invoice-print"
          className="mx-auto w-[794px] min-h-[1123px] bg-white text-black p-8 text-[11px] leading-relaxed shadow-sm print:shadow-none"
        >

          {/* INVOICE HEADING */}

          <h1 className="text-center text-lg font-bold mb-3">

            Tax Invoice

          </h1>

          <div className="border border-black">

            {/* ==========================================
                TOP INVOICE DETAILS
            ========================================== */}

            <div className="grid grid-cols-2">

              {/* COMPANY AND PARTY DETAILS */}

              <div className="border-r border-black">

                {/* COMPANY DETAILS */}

                <div className="p-3 border-b border-black">

                  {/* COMPANY LOGO */}

                  {company.logo && (

                    <img
                      src={company.logo}
                      alt={`${company.name} logo`}
                      className="w-[160px] h-[60px] object-contain object-left mb-3"
                    />

                  )}

                  {/* COMPANY NAME */}

                  <h2 className="text-sm font-bold">

                    {company.name}

                  </h2>

                  {/* COMPANY ADDRESS */}

                  <p className="whitespace-pre-wrap">

                    {company.address}

                  </p>

                  {/* COMPANY GSTIN */}

                  <p>

                    GSTIN: {company.gstin || "-"}

                  </p>

                  {/* COMPANY STATE */}

                  <p>

                    State: {company.state},
                    Code: {company.state_code}

                  </p>

                </div>

                {/* CONSIGNEE DETAILS */}

                <PartyDetails
                  title="Consignee (Ship To)"
                  party={invoice.consigneeDetails}
                />

                {/* BUYER DETAILS */}

                <PartyDetails
                  title="Buyer (Bill To)"
                  party={invoice.buyerDetails}
                />

              </div>

              {/* ==========================================
                  INVOICE METADATA
              ========================================== */}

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

            {/* ==========================================
                INVOICE ITEMS TABLE
            ========================================== */}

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

                    <th
                      key={heading}
                      className={cell}
                    >

                      {heading}

                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {/* PRODUCT ROWS */}

                {invoice.items.map((item, index) => (

                  <tr key={item.id}>

                    {/* SERIAL NUMBER */}

                    <td className={cell}>

                      {index + 1}

                    </td>

                    {/* DESCRIPTION */}

                    <td className={cell}>

                      {item.description}

                    </td>

                    {/* HSN */}

                    <td className={cell}>

                      {item.hsn}

                    </td>

                    {/* QUANTITY */}

                    <td className={cell}>

                      {item.quantity}

                    </td>

                    {/* RATE */}

                    <td className={cell}>

                      {formatCurrency(item.rate)}

                    </td>

                    {/* UNIT */}

                    <td className={cell}>

                      {item.unit}

                    </td>

                    {/* DISCOUNT */}

                    <td className={cell}>

                      {item.discount}

                    </td>

                    {/* AMOUNT */}

                    <td className={`${cell} text-right`}>

                      {formatCurrency(
                        calculateItem(item).taxableAmount
                      )}

                    </td>

                  </tr>

                ))}

                {/* ==========================================
                    TAX CALCULATION ROWS
                ========================================== */}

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

            {/* ==========================================
                AMOUNT IN WORDS
            ========================================== */}

            <div className="p-3 border-b border-black">

              <p>

                Amount Chargeable (in words)

              </p>

              <p className="font-bold">

                {invoice.amountInWords}

              </p>

            </div>

            {/* ==========================================
                HSN AND GST SUMMARY
            ========================================== */}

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

                    <th
                      key={heading}
                      className={cell}
                    >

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
                          tax.cgst +
                          tax.sgst +
                          tax.igst
                        )}

                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

            {/* ==========================================
                TAX AMOUNT IN WORDS
            ========================================== */}

            <div className="p-3 border-b border-black">

              <p>

                Tax Amount (in words):

              </p>

              <p className="font-bold">

                {invoice.taxAmountInWords}

              </p>

            </div>

            {/* ==========================================
                DECLARATION AND SIGNATURE
            ========================================== */}

            <div className="grid grid-cols-2">

              {/* DECLARATION */}

              <div className="p-3 border-r border-black">

                <p className="font-bold underline mb-2">

                  Declaration

                </p>

                <p>

                  {invoice.declaration}

                </p>

              </div>

              {/* AUTHORISED SIGNATORY */}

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

          {/* INVOICE FOOTER */}

          <p className="text-center mt-4">

            This is a Computer Generated Invoice

          </p>

        </article>

      </div>

    </div>

  );

}