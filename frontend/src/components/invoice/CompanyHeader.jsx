import { Building2 } from "lucide-react";

export default function CompanyHeader({ company }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6">

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">

        {/* COMPANY LOGO */}

        <div className="w-[180px] h-[80px] shrink-0 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-3">

          {company.logo ? (
            <img
              src={company.logo}
              alt={`${company.name} logo`}
              className="w-full h-full object-contain"
            />
          ) : (
            <Building2
              size={36}
              className="text-blue-600"
            />
          )}

        </div>

        {/* COMPANY DETAILS */}

        <div className="flex-1">

          <h2 className="text-xl font-bold">
            {company.name}
          </h2>

          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            {company.address || "Address not configured"}
          </p>

          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3 text-sm">

            <p>
              <span className="text-slate-500">
                GSTIN:
              </span>{" "}
              {company.gstin || "Not configured"}
            </p>

            <p>
              <span className="text-slate-500">
                State:
              </span>{" "}
              {company.state} ({company.state_code})
            </p>

          </div>

        </div>

      </div>

    </div>
  );
}