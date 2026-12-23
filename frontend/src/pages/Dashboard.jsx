import {
  Building2,
  Files,
  Wallet,
  CalendarDays,
  FilePlus2,
  Copy,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import companies from "../data/companies";

import { getInvoices } from "../data/invoices";

import {
  formatCurrency,
} from "../utils/calculations";

export default function Dashboard() {

  const navigate = useNavigate();

  const invoices = getInvoices();

  const activeCompanies = companies.filter(
    (company) => company.is_active
  );

  const totalBilling = invoices.reduce(
    (total, invoice) =>
      total + Number(invoice.totalAmount || 0),
    0
  );

  const now = new Date();

  const currentMonth =
    `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, "0")}`;

  const monthlyInvoices = invoices.filter(
    (invoice) =>
      invoice.invoiceDate?.startsWith(currentMonth)
  );

  const stats = [
    {
      title: "Total Companies",
      value: String(activeCompanies.length).padStart(2, "0"),
      icon: Building2,
    },
    {
      title: "Total Invoices",
      value: invoices.length,
      icon: Files,
    },
    {
      title: "Total Billing",
      value: formatCurrency(totalBilling),
      icon: Wallet,
    },
    {
      title: "This Month",
      value: `${monthlyInvoices.length} Invoices`,
      icon: CalendarDays,
    },
  ];

  const recentInvoices = invoices.slice(0, 5);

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

              <h2 className="text-2xl font-semibold">
                {stat.value}
              </h2>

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

          <FilePlus2 size={34} className="mb-4" />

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

              {recentInvoices.map((invoice) => (

                <tr
                  key={invoice.id}
                  className="border-t border-slate-200 dark:border-slate-700 text-sm"
                >

                  <td className="px-5 py-4 font-medium">
                    {invoice.companyDetails?.name}
                  </td>

                  <td className="px-5 py-4">

                    <button
                      onClick={() =>
                        navigate(`/invoice/${invoice.id}`)
                      }
                      className="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {invoice.invoiceNumber}
                    </button>

                  </td>

                  <td className="px-5 py-4 font-semibold">
                    {formatCurrency(invoice.totalAmount)}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

          {recentInvoices.length === 0 && (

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