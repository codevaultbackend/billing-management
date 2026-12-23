import {
  useState,
  useMemo,
  useRef,
} from "react";

import { flushSync } from "react-dom";

import {
  ArrowLeft,
  Save,
} from "lucide-react";

import {
  useNavigate,
  useParams,
  Navigate,
} from "react-router-dom";

/* ==========================================
   COMPANY DATA
========================================== */

import companies from "../data/companies";

/* ==========================================
   INVOICE STORAGE
========================================== */

import {
  generateInvoiceNumber,
  saveInvoice,
  getCompanyInvoices,
} from "../data/invoices";

/* ==========================================
   INVOICE COMPONENTS
========================================== */

import CompanyHeader from "../components/invoice/CompanyHeader";

import InvoiceItems, {
  createEmptyItem,
} from "../components/invoice/InvoiceItems";

import InvoiceSummary from "../components/invoice/InvoiceSummary";

/* ==========================================
   INVOICE ANIMATION
========================================== */

import InvoiceAnimation, {
  INVOICE_ANIMATION_DURATION,
} from "../components/invoice/InvoiceAnimation";

import InvoicePreview from "./InvoicePreview";

/* ==========================================
   PDF GENERATION
========================================== */

import {
  prepareInvoicePDF,
} from "../utils/generatePDF";

/* ==========================================
   CALCULATION FUNCTIONS
========================================== */

import {
  calculateInvoice,
  amountInWords,
} from "../utils/calculations";

/* ==========================================
   COMMON INPUT STYLING
========================================== */

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10";

const sectionClass =
  "rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5";

/* ==========================================
   REUSABLE INPUT FIELD
========================================== */

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}) {

  return (

    <label className="block">

      <span className="block text-sm font-medium mb-2">

        {label}

        {required && (

          <span className="text-red-500">
            {" "}*
          </span>

        )}

      </span>

      <input
        type={type}
        value={value ?? ""}
        required={required}
        onChange={(event) =>
          onChange(event.target.value)
        }
        className={inputClass}
      />

    </label>

  );

}

/* ==========================================
   EMPTY PARTY DETAILS
========================================== */

const emptyParty = {
  name: "",
  address: "",
  gstin: "",
  state: "",
  stateCode: "",
};

/* ==========================================
   BUYER AND CONSIGNEE FORM
========================================== */

function PartyForm({
  title,
  data,
  onChange,
  required = false,
  disabled = false,
}) {

  const fields = [
    ["Company / Customer Name", "name"],
    ["Address", "address"],
    ["GSTIN", "gstin"],
    ["State", "state"],
    ["State Code", "stateCode"],
  ];

  return (

    <fieldset
      disabled={disabled}
      className={`${sectionClass} min-w-0 disabled:opacity-60`}
    >

      <legend className="sr-only">

        {title}

      </legend>

      <h2 className="text-lg font-semibold mb-5">

        {title}

      </h2>

      <div className="space-y-4">

        {fields.map(([label, key]) => (

          <Field
            key={key}
            label={label}
            value={data[key]}
            required={
              required &&
              ["name", "address"].includes(key)
            }
            onChange={(value) =>
              onChange({
                ...data,
                [key]: value,
              })
            }
          />

        ))}

      </div>

    </fieldset>

  );

}

/* ==========================================
   MAIN INVOICE FORM
========================================== */

function InvoiceForm({ company }) {

  const navigate = useNavigate();

  /* ==========================================
     INVOICE NUMBER
  ========================================== */

  const [invoiceNumber, setInvoiceNumber] =
    useState(() =>
      generateInvoiceNumber(company.id)
    );

  /* ==========================================
     INVOICE DATE
  ========================================== */

  const [invoiceDate, setInvoiceDate] =
    useState(() => {

      const date = new Date();

      return [
        date.getFullYear(),

        String(
          date.getMonth() + 1
        ).padStart(2, "0"),

        String(
          date.getDate()
        ).padStart(2, "0"),

      ].join("-");

    });

  /* ==========================================
     BUYER DETAILS
  ========================================== */

  const [buyer, setBuyer] = useState({
    ...emptyParty,
  });

  /* ==========================================
     CONSIGNEE DETAILS
  ========================================== */

  const [consignee, setConsignee] = useState({
    ...emptyParty,
  });

  const [sameAsBuyer, setSameAsBuyer] =
    useState(true);

  /* ==========================================
     TAX TYPE
  ========================================== */

  const [taxType, setTaxType] =
    useState("intra");

  /* ==========================================
     INVOICE ITEMS
  ========================================== */

  const [items, setItems] = useState(
    () => [createEmptyItem()]
  );

  /* ==========================================
     ERROR AND SAVING STATES
  ========================================== */

  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  /* ==========================================
     PRINTER ANIMATION STATES
  ========================================== */

  const [pendingInvoice, setPendingInvoice] =
    useState(null);

  const [invoiceImage, setInvoiceImage] =
    useState("");

  const previewRef = useRef(null);

  const generatingRef = useRef(false);

  /* ==========================================
     DECLARATION
  ========================================== */

  const [declaration, setDeclaration] = useState(
    "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct."
  );

  /* ==========================================
     INVOICE DETAILS
  ========================================== */

  const [details, setDetails] = useState({

    ewayBillNumber: "",

    deliveryNote: "",

    paymentTerms: "",

    referenceNumber: "",

    referenceDate: "",

    otherReferences: "",

    buyerOrderNumber: "",

    buyerOrderDate: "",

    dispatchDocumentNumber: "",

    deliveryNoteDate: "",

    dispatchedThrough: "",

    destination: "",

    billOfLading: "",

    motorVehicleNumber: "",

    deliveryTerms: "",

    placeOfSupply: "",

  });

  /* ==========================================
     DYNAMIC INVOICE INPUT FIELDS
  ========================================== */

  const detailFields = [

    [
      "E-Way Bill Number",
      "ewayBillNumber",
    ],

    [
      "Delivery Note",
      "deliveryNote",
    ],

    [
      "Mode / Terms of Payment",
      "paymentTerms",
    ],

    [
      "Reference Number",
      "referenceNumber",
    ],

    [
      "Reference Date",
      "referenceDate",
      "date",
    ],

    [
      "Other References",
      "otherReferences",
    ],

    [
      "Buyer's Order Number",
      "buyerOrderNumber",
    ],

    [
      "Buyer's Order Date",
      "buyerOrderDate",
      "date",
    ],

    [
      "Dispatch Document No.",
      "dispatchDocumentNumber",
    ],

    [
      "Delivery Note Date",
      "deliveryNoteDate",
      "date",
    ],

    [
      "Dispatched Through",
      "dispatchedThrough",
    ],

    [
      "Destination",
      "destination",
    ],

    [
      "Bill of Lading / LR-RR No.",
      "billOfLading",
    ],

    [
      "Motor Vehicle Number",
      "motorVehicleNumber",
    ],

    [
      "Terms of Delivery",
      "deliveryTerms",
    ],

    [
      "Place of Supply",
      "placeOfSupply",
    ],

  ];

  /* ==========================================
     AUTOMATIC INVOICE CALCULATION
  ========================================== */

  const summary = useMemo(

    () => calculateInvoice(items, taxType),

    [items, taxType]

  );

  /* ==========================================
     SAVE AND GENERATE INVOICE
  ========================================== */

  const handleSubmit = async (event) => {

    event.preventDefault();

    /* PREVENT MULTIPLE CLICKS */

    if (generatingRef.current) {
      return;
    }

    setError("");

    /* ==========================================
       INVOICE NUMBER VALIDATION
    ========================================== */

    if (!invoiceNumber.trim()) {

      setError("Invoice number is required.");

      return;

    }

    /* ==========================================
       BUYER VALIDATION
    ========================================== */

    if (
      !buyer.name.trim() ||
      !buyer.address.trim()
    ) {

      setError(
        "Buyer name and address are required."
      );

      return;

    }

    /* ==========================================
       PRODUCT VALIDATION
    ========================================== */

    if (
      items.some(
        (item) =>
          !item.description.trim() ||
          Number(item.quantity) <= 0 ||
          item.rate === "" ||
          Number(item.rate) < 0
      )
    ) {

      setError(
        "Please enter valid invoice item details."
      );

      return;

    }

    /* ==========================================
       DUPLICATE INVOICE CHECK
    ========================================== */

    const existingInvoices =
      getCompanyInvoices(company.id);

    const invoiceExists = existingInvoices.some(
      (item) =>
        item.invoiceNumber.trim().toLowerCase() ===
        invoiceNumber.trim().toLowerCase()
    );

    if (invoiceExists) {

      setError(
        "Invoice number already exists."
      );

      return;

    }

    /* ==========================================
       START GENERATION
    ========================================== */

    generatingRef.current = true;

    setSaving(true);

    let savedInvoice = null;

    try {

      /* ==========================================
         PREPARE COMPLETE INVOICE DATA
      ========================================== */

      const invoiceData = {

        companyId: company.id,

        companyDetails: {
          ...company,
        },

        invoiceNumber: invoiceNumber.trim(),

        invoiceDate,

        buyerDetails: {
          ...buyer,
        },

        consigneeDetails: sameAsBuyer
          ? { ...buyer }
          : { ...consignee },

        invoiceDetails: {
          ...details,
        },

        items,

        taxType,

        ...summary,

        amountInWords: amountInWords(
          summary.totalAmount
        ),

        taxAmountInWords: amountInWords(
          summary.taxAmount
        ),

        declaration,

      };

      /* ==========================================
         SHOW PRINTER ANIMATION
      ========================================== */

      flushSync(() => {

        setPendingInvoice(invoiceData);

        setInvoiceImage("");

      });

      /* ==========================================
         GET ACTUAL INVOICE ELEMENT
      ========================================== */

      const invoiceElement =
        previewRef.current?.querySelector(
          "#invoice-print"
        );

      if (!invoiceElement) {

        throw new Error(
          "Unable to render invoice preview."
        );

      }

      /* ==========================================
         GENERATE PDF AND INVOICE IMAGE
      ========================================== */

      const { image, pdf } =
        await prepareInvoicePDF(invoiceElement);

      /* ==========================================
         START PAPER PRINTING ANIMATION
      ========================================== */

      flushSync(() => {

        setInvoiceImage(image);

      });

      /* ==========================================
         WAIT FOR 15 SECOND ANIMATION
      ========================================== */

      await new Promise((resolve) => {

        setTimeout(
          resolve,
          INVOICE_ANIMATION_DURATION
        );

      });

      /* ==========================================
         SAVE INVOICE IN LOCAL STORAGE
      ========================================== */

      savedInvoice = saveInvoice(invoiceData);

      /* ==========================================
         GENERATE PDF FILE NAME
      ========================================== */

      const fileName = invoiceNumber
        .trim()
        .replace(/[\\/:*?"<>|]/g, "-");

      /* ==========================================
         AUTOMATIC PDF DOWNLOAD
      ========================================== */

      pdf.save(`${fileName}.pdf`);

      /* ==========================================
         REDIRECT TO INVOICE PREVIEW
      ========================================== */

      navigate(`/invoice/${savedInvoice.id}`, {
        replace: true,
      });

    } catch (err) {

      console.error(
        "Invoice generation error:",
        err
      );

      if (savedInvoice) {

        window.alert(
          "Invoice saved successfully. Please download it again from the invoice preview."
        );

        navigate(`/invoice/${savedInvoice.id}`, {
          replace: true,
        });

      } else {

        setError(
          err.message ||
          "Unable to generate invoice."
        );

      }

    } finally {

      setSaving(false);

      setPendingInvoice(null);

      setInvoiceImage("");

      generatingRef.current = false;

    }

  };

  /* ==========================================
     INVOICE FORM UI
  ========================================== */

  return (

    <div className="max-w-[1400px] mx-auto">

      {/* ==========================================
          PRINTER ANIMATION OVERLAY
      ========================================== */}

      {pendingInvoice && (

        <InvoiceAnimation
          invoice={pendingInvoice}
          image={invoiceImage}
        />

      )}

      {/* ==========================================
          HIDDEN ACTUAL INVOICE FOR PDF CAPTURE
      ========================================== */}

      {pendingInvoice && (

        <div
          ref={previewRef}
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-10000px",
            top: 0,
            width: "794px",
            backgroundColor: "#ffffff",
            pointerEvents: "none",
          }}
        >

          <InvoicePreview
            invoiceData={pendingInvoice}
          />

        </div>

      )}

      {/* ==========================================
          BACK BUTTON
      ========================================== */}

      <button
        type="button"
        disabled={saving}
        onClick={() =>
          navigate("/create-invoice")
        }
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 mb-5"
      >

        <ArrowLeft size={18} />

        Back to Companies

      </button>

      {/* ==========================================
          PAGE HEADING
      ========================================== */}

      <div className="mb-6">

        <h1 className="text-2xl font-bold">

          Create Invoice

        </h1>

        <p className="text-sm text-slate-500 mt-2">

          Generate a new tax invoice.

        </p>

      </div>

      {/* ==========================================
          MAIN INVOICE FORM
      ========================================== */}

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >

        {/* COMPANY HEADER */}

        <CompanyHeader company={company} />

        {/* ==========================================
            INVOICE DETAILS
        ========================================== */}

        <section className={sectionClass}>

          <h2 className="text-lg font-semibold mb-5">

            Invoice Details

          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

            {/* INVOICE NUMBER */}

            <Field
              label="Invoice Number"
              value={invoiceNumber}
              onChange={setInvoiceNumber}
              required
            />

            {/* INVOICE DATE */}

            <Field
              label="Invoice Date"
              type="date"
              value={invoiceDate}
              onChange={setInvoiceDate}
              required
            />

            {/* ADDITIONAL INVOICE DETAILS */}

            {detailFields.map(
              ([label, key, type]) => (

                <Field
                  key={key}
                  label={label}
                  type={type}
                  value={details[key]}
                  onChange={(value) =>
                    setDetails((previous) => ({
                      ...previous,
                      [key]: value,
                    }))
                  }
                />

              )
            )}

          </div>

        </section>

        {/* ==========================================
            BUYER AND CONSIGNEE DETAILS
        ========================================== */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* BUYER FORM */}

          <PartyForm
            title="Buyer (Bill To)"
            data={buyer}
            onChange={setBuyer}
            required
          />

          {/* CONSIGNEE FORM */}

          <div className="space-y-3">

            <label className="flex items-center gap-2 text-sm">

              <input
                type="checkbox"
                checked={sameAsBuyer}
                onChange={(event) =>
                  setSameAsBuyer(
                    event.target.checked
                  )
                }
                className="accent-blue-600 w-4 h-4"
              />

              Consignee same as buyer

            </label>

            <PartyForm
              title="Consignee (Ship To)"
              data={
                sameAsBuyer
                  ? buyer
                  : consignee
              }
              onChange={setConsignee}
              disabled={sameAsBuyer}
            />

          </div>

        </div>

        {/* ==========================================
            GST CONFIGURATION
        ========================================== */}

        <section className={sectionClass}>

          <h2 className="text-lg font-semibold mb-4">

            GST Configuration

          </h2>

          <label className="block max-w-[400px]">

            <span className="block text-sm mb-2">

              Supply Type

            </span>

            <select
              value={taxType}
              onChange={(event) =>
                setTaxType(event.target.value)
              }
              className={inputClass}
            >

              <option value="intra">

                Intra-State (CGST + SGST)

              </option>

              <option value="inter">

                Inter-State (IGST)

              </option>

            </select>

          </label>

          <p className="text-xs text-slate-500 mt-3">

            Select the applicable tax type according to
            the supplier location and place of supply.

          </p>

        </section>

        {/* ==========================================
            INVOICE PRODUCT ITEMS
        ========================================== */}

        <InvoiceItems
          items={items}
          setItems={setItems}
        />

        {/* ==========================================
            DECLARATION AND INVOICE SUMMARY
        ========================================== */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* DECLARATION */}

          <section className={sectionClass}>

            <h2 className="text-lg font-semibold mb-4">

              Declaration

            </h2>

            <textarea
              rows={7}
              value={declaration}
              onChange={(event) =>
                setDeclaration(
                  event.target.value
                )
              }
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-blue-500 resize-y"
            />

          </section>

          {/* AUTOMATIC INVOICE SUMMARY */}

          <InvoiceSummary
            summary={summary}
            taxType={taxType}
          />

        </div>

        {/* ==========================================
            ERROR MESSAGE
        ========================================== */}

        {error && (

          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-sm"
          >

            {error}

          </div>

        )}

        {/* ==========================================
            ACTION BUTTONS
        ========================================== */}

        <div className="flex justify-end gap-3">

          {/* CANCEL BUTTON */}

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              navigate("/create-invoice")
            }
            className="px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium disabled:opacity-50"
          >

            Cancel

          </button>

          {/* SAVE AND GENERATE BUTTON */}

          <button
            type="submit"
            disabled={saving}
            className="
              flex items-center justify-center
              gap-2
              px-6 py-3
              rounded-lg
              bg-blue-600
              hover:bg-blue-700
              text-white
              text-sm font-semibold
              transition-all
              disabled:opacity-60
              disabled:cursor-not-allowed
            "
          >

            <Save size={18} />

            {saving
              ? "Generating Invoice..."
              : "Save & Generate Invoice"}

          </button>

        </div>

      </form>

    </div>

  );

}

/* ==========================================
   COMPANY ROUTE VALIDATION
========================================== */

export default function CreateInvoice() {

  const { companyId } = useParams();

  const company = companies.find(
    (item) =>
      String(item.id) === companyId &&
      item.is_active
  );

  if (!company) {

    return (
      <Navigate
        to="/create-invoice"
        replace
      />
    );

  }

  return (

    <InvoiceForm
      key={company.id}
      company={company}
    />

  );

}