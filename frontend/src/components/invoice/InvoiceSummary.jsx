import {
  formatCurrency,
  amountInWords,
} from "../../utils/calculations";

export default function InvoiceSummary({
  summary,
  taxType,
}) {

  const rows = [
    ["Subtotal", summary.subtotal],
    ["Discount", -summary.discount],
    ["Taxable Amount", summary.taxableAmount],
    ...(taxType === "intra"
      ? [
          ["CGST", summary.cgst],
          ["SGST", summary.sgst],
        ]
      : [["IGST", summary.igst]]),
    ["Round Off", summary.roundOff],
  ];

  return (
    <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6">

      <h2 className="text-lg font-semibold mb-5">
        Invoice Summary
      </h2>

      <div className="space-y-4">

        {rows.map(([label, value]) => (

          <div
            key={label}
            className="flex items-center justify-between gap-4 text-sm"
          >

            <span className="text-slate-500 dark:text-slate-400">
              {label}
            </span>

            <span className="font-medium">
              {formatCurrency(value)}
            </span>

          </div>

        ))}

      </div>

      <div className="flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-700 mt-5 pt-5">

        <h3 className="font-semibold">
          Grand Total
        </h3>

        <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
          {formatCurrency(summary.totalAmount)}
        </p>

      </div>

      <div className="mt-5 rounded-lg bg-slate-50 dark:bg-slate-800 p-4">

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
          Amount in Words
        </p>

        <p className="text-sm font-medium">
          {amountInWords(summary.totalAmount)}
        </p>

      </div>

    </section>
  );
}