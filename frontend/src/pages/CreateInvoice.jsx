import {
  useState,
  useMemo,
  useRef,
  useEffect,
} from "react";

import { flushSync } from "react-dom";

import {
  ArrowLeft,
  Save,
  Loader2,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import companyApi from "../api/companyApi";
import invoiceApi from "../api/invoiceApi";

import {
  readCompany,
  readInvoice,
  getApiError,
} from "../utils/apiData";

import CompanyHeader from "../components/invoice/CompanyHeader";

import InvoiceItems, {
  createEmptyItem,
} from "../components/invoice/InvoiceItems";

import InvoiceSummary from "../components/invoice/InvoiceSummary";

import InvoiceAnimation, {
  INVOICE_ANIMATION_DURATION,
} from "../components/invoice/InvoiceAnimation";

import InvoicePreview from "./InvoicePreview";

import {
  prepareInvoicePDF,
} from "../utils/generatePDF";

import {
  calculateInvoice,
} from "../utils/calculations";


// ==========================================
// COMMON STYLES
// ==========================================

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10";

const sectionClass =
  "rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5";


// ==========================================
// REUSABLE FIELD
// ==========================================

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
          <span className="text-red-500"> *</span>
        )}

      </span>

      <input
        type={type}
        step={type === "number" ? "any" : undefined}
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


const emptyParty = {
  name: "",
  address: "",
  gstin: "",
  state: "",
  stateCode: "",
};


// ==========================================
// BUYER & CONSIGNEE FORM
// ==========================================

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

      <legend className="sr-only">{title}</legend>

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


// ==========================================
// MAIN INVOICE FORM
// ==========================================

function InvoiceForm({
  company,
  initialInvoiceNumber,
}) {

  const navigate = useNavigate();

  const [invoiceNumber, setInvoiceNumber] =
    useState(initialInvoiceNumber);

  const [invoiceDate, setInvoiceDate] =
    useState(() => {

      const date = new Date();

      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

    });

  const [buyer, setBuyer] = useState({
    ...emptyParty,
  });

  const [consignee, setConsignee] = useState({
    ...emptyParty,
  });

  const [sameAsBuyer, setSameAsBuyer] =
    useState(true);

  const [taxType, setTaxType] =
    useState("intra");

  const [items, setItems] = useState(
    () => [createEmptyItem()]
  );

  const [error, setError] = useState("");

  const [saving, setSaving] = useState(false);

  const [pendingInvoice, setPendingInvoice] =
    useState(null);

  const [invoiceImage, setInvoiceImage] =
    useState("");

  const previewRef = useRef(null);

  const generatingRef = useRef(false);

  const [declaration, setDeclaration] = useState(
    "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct."
  );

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

  const [customFields, setCustomFields] =
    useState({});

  const configuredFields = Array.isArray(
    company.invoice_config?.custom_fields
  )
    ? company.invoice_config.custom_fields.filter(
        (field) =>
          field &&
          typeof field.name === "string"
      )
    : [];

  const detailFields = [

    ["E-Way Bill Number", "ewayBillNumber"],
    ["Delivery Note", "deliveryNote"],
    ["Mode / Terms of Payment", "paymentTerms"],
    ["Reference Number", "referenceNumber"],
    ["Reference Date", "referenceDate", "date"],
    ["Other References", "otherReferences"],
    ["Buyer's Order Number", "buyerOrderNumber"],
    ["Buyer's Order Date", "buyerOrderDate", "date"],
    ["Dispatch Document No.", "dispatchDocumentNumber"],
    ["Delivery Note Date", "deliveryNoteDate", "date"],
    ["Dispatched Through", "dispatchedThrough"],
    ["Destination", "destination"],
    ["Bill of Lading / LR-RR No.", "billOfLading"],
    ["Motor Vehicle Number", "motorVehicleNumber"],
    ["Terms of Delivery", "deliveryTerms"],
    ["Place of Supply", "placeOfSupply"],

  ];

  // Frontend calculation for form preview.

  const summary = useMemo(
    () => calculateInvoice(items, taxType),
    [items, taxType]
  );


  // ========================================
  // SAVE & GENERATE INVOICE
  // ========================================

  const handleSubmit = async (event) => {

    event.preventDefault();

    if (generatingRef.current) return;

    setError("");

    if (!invoiceNumber.trim()) {
      setError("Invoice number is required.");
      return;
    }

    if (!buyer.name.trim() || !buyer.address.trim()) {
      setError("Buyer name and address are required.");
      return;
    }

    if (
      !sameAsBuyer &&
      (!consignee.name.trim() || !consignee.address.trim())
    ) {
      setError("Consignee name and address are required.");
      return;
    }

    if (
      !items.length ||
      items.some((item) =>
        !String(item.description || "").trim() ||
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        String(item.rate ?? "").trim() === "" ||
        !Number.isFinite(Number(item.rate)) ||
        Number(item.rate) < 0 ||
        String(item.gstRate ?? "").trim() === "" ||
        !Number.isFinite(Number(item.gstRate)) ||
        Number(item.gstRate) < 0 ||
        Number(item.gstRate) > 100 ||
        !Number.isFinite(Number(item.discount || 0)) ||
        Number(item.discount || 0) < 0 ||
        Number(item.discount || 0) > 100
      )
    ) {

      setError("Please enter valid invoice item details.");

      return;

    }

    generatingRef.current = true;

    setSaving(true);

    let savedInvoiceId = null;

    try {

      // Django API request body.

      const payload = {

        company: company.id,

        invoice_number: invoiceNumber.trim(),

        invoice_date: invoiceDate,

        buyer_details: { ...buyer },

        consignee_details: sameAsBuyer
          ? { ...buyer }
          : { ...consignee },

        invoice_details: { ...details },

        custom_fields: Object.fromEntries(
          configuredFields.map((field) => [
            field.name,
            String(customFields[field.name] ?? ""),
          ])
        ),

        items: items.map((item) => ({

          description: item.description.trim(),

          hsn: String(item.hsn || ""),

          quantity: String(item.quantity),

          rate: String(item.rate),

          unit: item.unit || "Nos",

          discount: String(item.discount || 0),

          gstRate: String(item.gstRate),

        })),

        tax_type: taxType,

        declaration,

      };

      // Save invoice in PostgreSQL first.

      const response =
        await invoiceApi.createInvoice(payload);

      savedInvoiceId =
        response?.invoice?.id ??
        response?.data?.invoice?.id ??
        response?.data?.id ??
        response?.id ??
        null;

      const savedInvoice = readInvoice(response);

      savedInvoiceId = savedInvoice.id;

      // Render actual saved invoice.

      flushSync(() => {

        setPendingInvoice(savedInvoice);
        setInvoiceImage("");

      });

      const invoiceElement =
        previewRef.current?.querySelector(
          "#invoice-print"
        );

      if (!invoiceElement) {

        throw new Error(
          "Unable to render invoice preview."
        );

      }

      // Allow company logo to finish loading.

      await Promise.all(
        Array.from(
          invoiceElement.querySelectorAll("img")
        ).map((img) =>
          img.decode
            ? img.decode().catch(() => {})
            : Promise.resolve()
        )
      );

      // Generate PDF using existing utility.

      const { image, pdf } =
        await prepareInvoicePDF(invoiceElement);

      flushSync(() => {
        setInvoiceImage(image);
      });

      // Existing printer animation duration.

      await new Promise((resolve) => {

        setTimeout(
          resolve,
          INVOICE_ANIMATION_DURATION
        );

      });

      // Download generated invoice.

      const fileName = savedInvoice.invoiceNumber
        .replace(/[\\/:*?"<>|]/g, "-");

      pdf.save(`${fileName}.pdf`);

      // Navigate to saved invoice preview.

      navigate(`/invoice/${savedInvoice.id}`, {
        replace: true,
      });

    } catch (err) {

      if (savedInvoiceId) {

        window.alert(
          "Invoice saved successfully. Please download it again from the invoice preview."
        );

        navigate(`/invoice/${savedInvoiceId}`, {
          replace: true,
        });

      } else if (
        err.code === "ECONNABORTED" ||
        !err.response
      ) {

        setError(
          "Invoice save could not be confirmed. Check View Invoices before trying again."
        );

      } else {

        setError(
          getApiError(err, "Unable to generate invoice.")
        );

      }

    } finally {

      setSaving(false);
      setPendingInvoice(null);
      setInvoiceImage("");

      generatingRef.current = false;

    }

  };


  return (

    <div className="max-w-[1400px] mx-auto">

      {/* PRINTER ANIMATION */}

      {pendingInvoice && (

        <InvoiceAnimation
          invoice={pendingInvoice}
          image={invoiceImage}
        />

      )}

      {/* HIDDEN PREVIEW FOR PDF */}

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

      {/* BACK BUTTON */}

      <button
        type="button"
        disabled={saving}
        onClick={() => navigate("/create-invoice")}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 mb-5"
      >

        <ArrowLeft size={18} />

        Back to Companies

      </button>

      {/* PAGE HEADING */}

      <div className="mb-6">

        <h1 className="text-2xl font-bold">
          Create Invoice
        </h1>

        <p className="text-sm text-slate-500 mt-2">
          Generate a new tax invoice.
        </p>

      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >

        <CompanyHeader company={company} />

        {/* INVOICE DETAILS */}

        <section className={sectionClass}>

          <h2 className="text-lg font-semibold mb-5">
            Invoice Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">

            <Field
              label="Invoice Number"
              value={invoiceNumber}
              onChange={setInvoiceNumber}
              required
            />

            <Field
              label="Invoice Date"
              type="date"
              value={invoiceDate}
              onChange={setInvoiceDate}
              required
            />

            {detailFields.map(([label, key, type]) => (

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

            ))}

            {/* COMPANY SPECIFIC FIELDS */}

            {configuredFields.map((field) => (

              <Field
                key={field.name}
                label={field.label || field.name}
                type={
                  ["number", "date"].includes(field.type)
                    ? field.type
                    : "text"
                }
                value={customFields[field.name] || ""}
                required={Boolean(field.required)}
                onChange={(value) =>
                  setCustomFields((previous) => ({
                    ...previous,
                    [field.name]: value,
                  }))
                }
              />

            ))}

          </div>

        </section>

        {/* BUYER AND CONSIGNEE */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          <PartyForm
            title="Buyer (Bill To)"
            data={buyer}
            onChange={setBuyer}
            required
          />

          <div className="space-y-3">

            <label className="flex items-center gap-2 text-sm">

              <input
                type="checkbox"
                checked={sameAsBuyer}
                onChange={(event) =>
                  setSameAsBuyer(event.target.checked)
                }
                className="accent-blue-600 w-4 h-4"
              />

              Consignee same as buyer

            </label>

            <PartyForm
              title="Consignee (Ship To)"
              data={sameAsBuyer ? buyer : consignee}
              onChange={setConsignee}
              disabled={sameAsBuyer}
              required={!sameAsBuyer}
            />

          </div>

        </div>

        {/* GST CONFIGURATION */}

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

        {/* PRODUCT ITEMS */}

        <InvoiceItems
          items={items}
          setItems={setItems}
        />

        {/* DECLARATION AND SUMMARY */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          <section className={sectionClass}>

            <h2 className="text-lg font-semibold mb-4">
              Declaration
            </h2>

            <textarea
              rows={7}
              value={declaration}
              onChange={(event) =>
                setDeclaration(event.target.value)
              }
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-blue-500 resize-y"
            />

          </section>

          <InvoiceSummary
            summary={summary}
            taxType={taxType}
          />

        </div>

        {/* ERROR MESSAGE */}

        {error && (

          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-sm"
          >
            {error}
          </div>

        )}

        {/* ACTION BUTTONS */}

        <div className="flex justify-end gap-3">

          <button
            type="button"
            disabled={saving}
            onClick={() => navigate("/create-invoice")}
            className="px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >

            {saving ? (

              <Loader2
                size={18}
                className="animate-spin"
              />

            ) : (

              <Save size={18} />

            )}

            {saving
              ? "Generating Invoice..."
              : "Save & Generate Invoice"}

          </button>

        </div>

      </form>

    </div>

  );

}


// ==========================================
// COMPANY & INVOICE NUMBER FETCH
// ==========================================

function CreateInvoicePage({ companyId }) {

  const navigate = useNavigate();

  const [company, setCompany] = useState(null);

  const [invoiceNumber, setInvoiceNumber] =
    useState("");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);

  useEffect(() => {

    let active = true;

    const fetchData = async () => {

      setLoading(true);
      setError("");

      try {

        const [companyResponse, numberResponse] =
          await Promise.all([

            companyApi.getCompanyById(companyId),

            invoiceApi.getNextInvoiceNumber(companyId),

          ]);

        const selectedCompany =
          readCompany(companyResponse);

        if (selectedCompany.is_active === false) {

          throw new Error("Company is inactive.");

        }

        const nextNumber =
          numberResponse.invoice_number ??
          numberResponse.data?.invoice_number;

        if (!nextNumber) {
          throw new Error("Invoice number is unavailable.");
        }

        if (active) {

          setCompany(selectedCompany);

          setInvoiceNumber(nextNumber);

        }

      } catch (err) {

        if (active) {

          setError(
            getApiError(err, "Unable to load invoice form.")
          );

        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    };

    fetchData();

    return () => {
      active = false;
    };

  }, [companyId, retry]);


  if (loading) {

    return (

      <div className="min-h-[400px] flex flex-col items-center justify-center">

        <Loader2
          size={36}
          className="animate-spin text-blue-600 mb-4"
        />

        <p className="text-sm text-slate-500">
          Loading invoice form...
        </p>

      </div>

    );

  }

  if (error || !company) {

    return (

      <div className="p-8 text-center">

        <p className="text-sm text-red-500">
          {error || "Company not found."}
        </p>

        <div className="flex justify-center gap-4 mt-5">

          <button
            onClick={() => navigate("/create-invoice")}
            className="px-4 py-2 border rounded-lg text-sm"
          >
            Back to Companies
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

    <InvoiceForm
      key={company.id}
      company={company}
      initialInvoiceNumber={invoiceNumber}
    />

  );

}


export default function CreateInvoice() {

  const { companyId } = useParams();

  return (

    <CreateInvoicePage
      key={companyId}
      companyId={companyId}
    />

  );

}