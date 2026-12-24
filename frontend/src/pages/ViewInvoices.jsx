import { useEffect, useState } from "react";

import {
  ArrowLeft,
  Search,
  Eye,
  FilePlus2,
  Files,
  Wallet,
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
  normalizeInvoice,
  fetchAllPages,
  getApiError,
} from "../utils/apiData";

import {
  formatCurrency,
} from "../utils/calculations";

import CompanyHeader from "../components/invoice/CompanyHeader";


function CompanyInvoices({ companyId }) {

  const navigate = useNavigate();

  const [company, setCompany] = useState(null);

  const [invoices, setInvoices] = useState([]);

  const [search, setSearch] = useState("");

  const [fromDate, setFromDate] = useState("");

  const [toDate, setToDate] = useState("");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);


  // ==========================================
  // FETCH COMPANY AND INVOICES
  // ==========================================

  useEffect(() => {

    let active = true;

    const fetchData = async () => {

      setLoading(true);
      setError("");

      try {

        const [companyResponse, invoiceRows] =
          await Promise.all([

            companyApi.getCompanyById(companyId),

            fetchAllPages(
              (params) =>
                invoiceApi.getInvoicesByCompany(
                  companyId,
                  params
                ),
              "invoices"
            ),

          ]);

        if (active) {

          setCompany(readCompany(companyResponse));

          setInvoices(
            invoiceRows.map(normalizeInvoice)
          );

        }

      } catch (err) {

        if (active) {

          setError(
            getApiError(err, "Unable to load company invoices.")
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


  // ==========================================
  // FILTER INVOICES
  // ==========================================

  const filteredInvoices = invoices.filter(
    (invoice) => {

      const text = [

        invoice.invoiceNumber,

        invoice.buyerDetails?.name,

        invoice.buyerDetails?.gstin,

      ].join(" ").toLowerCase();

      return (

        text.includes(search.trim().toLowerCase()) &&

        (!fromDate || invoice.invoiceDate >= fromDate) &&

        (!toDate || invoice.invoiceDate <= toDate)

      );

    }
  );

  const totalBilling = invoices.reduce(
    (total, invoice) =>
      total + Number(invoice.totalAmount || 0),
    0
  );

  const inputClass =
    "h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:border-blue-500";


  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {

    return (

      <div className="min-h-[400px] flex flex-col items-center justify-center">

        <Loader2
          size={36}
          className="animate-spin text-blue-600 mb-4"
        />

        <p className="text-sm text-slate-500">
          Loading company invoices...
        </p>

      </div>

    );

  }


  // ==========================================
  // ERROR
  // ==========================================

  if (error || !company) {

    return (

      <div className="p-8 text-center">

        <p role="alert" className="text-sm text-red-500">

          {error || "Company not found."}

        </p>

        <div className="mt-5 flex justify-center gap-3">

          <button
            onClick={() => navigate("/view-invoices")}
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

    <div className="max-w-[1400px] mx-auto space-y-6">

      <button
        onClick={() => navigate("/view-invoices")}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
      >

        <ArrowLeft size={18} />

        Back to Companies

      </button>

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold">
            View Invoices
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            Manage saved company invoices.
          </p>

        </div>

        <button
          disabled={company.is_active === false}
          onClick={() =>
            navigate(`/create-invoice/${companyId}`)
          }
          className="flex items-center gap-2 px-4 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
        >

          <FilePlus2 size={18} />

          Create Invoice

        </button>

      </div>

      <CompanyHeader company={company} />

      {/* STATISTICS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">

          <div className="flex items-center justify-between text-slate-500 text-sm mb-4">

            Total Invoices

            <Files size={19} />

          </div>

          <h2 className="text-2xl font-bold">
            {invoices.length}
          </h2>

        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">

          <div className="flex items-center justify-between text-slate-500 text-sm mb-4">

            Total Billing

            <Wallet size={19} />

          </div>

          <h2 className="text-2xl font-bold">
            {formatCurrency(totalBilling)}
          </h2>

        </div>

      </div>

      {/* FILTERS */}

      <div className="flex flex-wrap items-end gap-4">

        <div className="relative flex-1 min-w-[220px]">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            placeholder="Search invoice or buyer..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className={`${inputClass} w-full pl-10`}
          />

        </div>

        <label className="text-xs">

          <span className="block mb-2">From Date</span>

          <input
            type="date"
            value={fromDate}
            onChange={(event) =>
              setFromDate(event.target.value)
            }
            className={inputClass}
          />

        </label>

        <label className="text-xs">

          <span className="block mb-2">To Date</span>

          <input
            type="date"
            min={fromDate || undefined}
            value={toDate}
            onChange={(event) =>
              setToDate(event.target.value)
            }
            className={inputClass}
          />

        </label>

        <button
          onClick={() => {

            setSearch("");
            setFromDate("");
            setToDate("");

          }}
          className="h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
        >
          Clear Filters
        </button>

      </div>

      {/* INVOICE TABLE */}

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-x-auto">

        <table className="w-full min-w-[650px] text-left">

          <thead className="bg-slate-50 dark:bg-slate-800">

            <tr>

              {[
                "Invoice Number",
                "Date",
                "Buyer",
                "Amount",
                "Action",
              ].map((heading) => (

                <th
                  key={heading}
                  className="p-4 text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {heading}
                </th>

              ))}

            </tr>

          </thead>

          <tbody>

            {filteredInvoices.map((invoice) => (

              <tr
                key={invoice.id}
                className="border-t border-slate-200 dark:border-slate-700 text-sm"
              >

                <td className="p-4 font-medium">

                  {invoice.invoiceNumber}

                </td>

                <td className="p-4">

                  {invoice.invoiceDate}

                </td>

                <td className="p-4">

                  {invoice.buyerDetails?.name}

                </td>

                <td className="p-4 font-semibold">

                  {formatCurrency(invoice.totalAmount)}

                </td>

                <td className="p-4">

                  <button
                    onClick={() =>
                      navigate(`/invoice/${invoice.id}`)
                    }
                    className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium"
                  >

                    <Eye size={17} />

                    View

                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>

        {filteredInvoices.length === 0 && (

          <div className="flex flex-col items-center justify-center py-16 text-center">

            <Files
              size={40}
              className="text-slate-400 mb-4"
            />

            <h3 className="font-semibold">
              No invoices found
            </h3>

            <p className="text-sm text-slate-500 mt-2">
              Create an invoice or change your filters.
            </p>

          </div>

        )}

      </div>

    </div>

  );

}


export default function ViewInvoices() {

  const { companyId } = useParams();

  return (

    <CompanyInvoices
      key={companyId}
      companyId={companyId}
    />

  );

}