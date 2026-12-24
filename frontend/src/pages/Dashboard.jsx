import {
  useEffect,
  useState,
} from "react";

import {
  Building2,
  Files,
  Wallet,
  CalendarDays,
  FilePlus2,
  Copy,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import dashboardApi from "../api/dashboardApi";

import {
  formatCurrency,
} from "../utils/calculations";


export default function Dashboard() {

  const navigate = useNavigate();


  // ==========================================
  // STATE MANAGEMENT
  // ==========================================

  const [dashboard, setDashboard] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retryCount, setRetryCount] = useState(0);


  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================

  useEffect(() => {

    let active = true;

    const fetchDashboard = async () => {

      setLoading(true);

      setError("");

      try {

        const response =
          await dashboardApi.getDashboard();

        if (
          !response.success ||
          !Array.isArray(response.recent_invoices)
        ) {

          throw new Error(
            "Invalid dashboard response"
          );

        }

        if (active) {

          setDashboard(response);

        }

      } catch (error) {

        if (active) {

          setDashboard(null);

          setError(

            error.code === "ECONNABORTED"

              ? "Server is taking longer than expected."

              : "Unable to load dashboard data."

          );

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    };

    fetchDashboard();

    return () => {

      active = false;

    };

  }, [retryCount]);


  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const stats = [

    {
      title: "Total Companies",

      value: dashboard
        ? String(
            dashboard.total_companies ?? 0
          ).padStart(2, "0")
        : "—",

      icon: Building2,
    },

    {
      title: "Total Invoices",

      value: dashboard
        ? dashboard.total_invoices ?? 0
        : "—",

      icon: Files,
    },

    {
      title: "Total Billing",

      value: dashboard
        ? formatCurrency(
            Number(dashboard.total_billing ?? 0)
          )
        : "—",

      icon: Wallet,
    },

    {
      title: "This Month",

      value: dashboard
        ? `${dashboard.this_month ?? 0} Invoices`
        : "—",

      icon: CalendarDays,
    },

  ];


  // ==========================================
  // RECENT INVOICES
  // ==========================================

  const recentInvoices =
    dashboard?.recent_invoices || [];


  return (

    <div className="w-full max-w-[1200px] mx-auto">

      <div className="mb-7">

        <h1 className="text-2xl md:text-[28px] font-bold">

          Dashboard

        </h1>

        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">

          Manage all your company invoices.

        </p>

      </div>


      {/* ERROR MESSAGE */}

      {error && (

        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900"
        >

          <p className="text-sm text-red-600 dark:text-red-400">

            {error}

          </p>

          <button
            type="button"
            onClick={() =>
              setRetryCount((previous) => previous + 1)
            }
            className="flex items-center gap-2 text-sm font-medium text-red-600 dark:text-red-400"
          >

            <RefreshCw size={16} />

            Retry

          </button>

        </div>

      )}


      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {stats.map((stat) => {

          const Icon = stat.icon;

          return (

            <div
              key={stat.title}
              className="min-h-[120px] p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >

              <div className="flex items-center justify-between gap-3 mb-5">

                <p className="text-sm text-slate-500 dark:text-slate-400">

                  {stat.title}

                </p>

                <Icon
                  size={19}
                  className="text-slate-500"
                />

              </div>

              {loading ? (

                <div className="h-7 w-24 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />

              ) : (

                <h2 className="text-2xl font-semibold">

                  {stat.value}

                </h2>

              )}

            </div>

          );

        })}

      </div>


      {/* MAIN ACTIONS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">

        <button
          onClick={() => navigate("/create-invoice")}
          className="min-h-[170px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex flex-col items-center justify-center p-6 transition-colors"
        >

          <FilePlus2
            size={34}
            className="mb-4"
          />

          <h3 className="text-lg font-semibold">

            Create Invoice

          </h3>

          <p className="text-sm text-blue-100 mt-2">

            Generate a new invoice

          </p>

        </button>

        <button
          onClick={() => navigate("/view-invoices")}
          className="min-h-[170px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 flex flex-col items-center justify-center p-6 transition-colors"
        >

          <Copy
            size={34}
            className="text-blue-600 mb-4"
          />

          <h3 className="text-lg font-semibold">

            View Invoices

          </h3>

          <p className="text-sm text-slate-500 mt-2">

            Access saved invoices

          </p>

        </button>

      </div>


      {/* RECENT INVOICES */}

      <section className="mt-8">

        <h2 className="text-lg font-semibold mb-4">

          Recent Invoices

        </h2>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-x-auto">

          <table className="w-full min-w-[450px] text-left">

            <thead className="bg-slate-50 dark:bg-slate-800">

              <tr>

                {["Company", "Invoice", "Amount"].map(

                  (heading) => (

                    <th
                      key={heading}
                      className="px-5 py-4 text-xs font-medium text-slate-500"
                    >

                      {heading}

                    </th>

                  )

                )}

              </tr>

            </thead>


            <tbody>

              {!loading &&

                recentInvoices.map((invoice) => (

                  <tr
                    key={invoice.id}
                    className="border-t border-slate-200 dark:border-slate-700 text-sm"
                  >

                    <td className="px-5 py-4 font-medium">

                      {invoice.company_details?.name ||
                        "Company"}

                    </td>

                    <td className="px-5 py-4">

                      <button
                        onClick={() =>
                          navigate(`/invoice/${invoice.id}`)
                        }
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >

                        {invoice.invoice_number}

                      </button>

                    </td>

                    <td className="px-5 py-4 font-semibold">

                      {formatCurrency(
                        Number(invoice.total_amount || 0)
                      )}

                    </td>

                  </tr>

                ))}

            </tbody>

          </table>


          {/* LOADING STATE */}

          {loading && (

            <div className="py-12 text-center">

              <Loader2
                size={32}
                className="mx-auto text-blue-600 animate-spin mb-3"
              />

              <p className="text-sm text-slate-500">

                Loading invoices...

              </p>

            </div>

          )}


          {/* ERROR STATE */}

          {!loading && error && (

            <div className="py-12 text-center">

              <p className="text-sm text-slate-500">

                Unable to fetch recent invoices.

              </p>

            </div>

          )}


          {/* EMPTY STATE */}

          {!loading &&
            !error &&
            recentInvoices.length === 0 && (

              <div className="py-12 text-center">

                <Files
                  size={32}
                  className="mx-auto text-slate-400 mb-3"
                />

                <p className="text-sm text-slate-500">

                  No invoices created yet.

                </p>

              </div>

            )}

        </div>

      </section>

    </div>

  );

}