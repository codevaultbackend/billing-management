import { useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Search,
  MapPin,
  FileText,
  Files,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import companies from "../data/companies";

/* ==========================================
   COMPANY LOGO COMPONENT
========================================== */

function CompanyLogo({ company }) {
  const [imageError, setImageError] = useState(false);

  const initials = company.name
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div className="w-14 h-14 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900 flex items-center justify-center overflow-hidden">

      {company.logo && !imageError ? (

        <img
          src={company.logo}
          alt={`${company.name} logo`}
          onError={() => setImageError(true)}
          className="w-full h-full object-contain p-2"
        />

      ) : (

        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
          {initials}
        </span>

      )}

    </div>
  );
}

/* ==========================================
   COMPANY SELECTION PAGE
========================================== */

export default function CompanySelection({
  mode = "create",
}) {

  const navigate = useNavigate();

  const [search, setSearch] = useState("");

  const isCreateMode = mode === "create";

  /* ==========================================
     SEARCH AND FILTER
  ========================================== */

  const searchValue = search.trim().toLowerCase();

  const filteredCompanies = companies.filter(
    (company) => {

      const searchableText = [
        company.name,
        company.company_code,
        company.gstin,
        company.address,
      ]
        .join(" ")
        .toLowerCase();

      return (
        company.is_active &&
        searchableText.includes(searchValue)
      );

    }
  );

  /* ==========================================
     SELECT COMPANY
  ========================================== */

  const handleSelectCompany = (company) => {

    if (isCreateMode) {

      navigate(`/create-invoice/${company.id}`);

    } else {

      navigate(`/view-invoices/${company.id}`);

    }

  };

  return (

    <div className="w-full max-w-[1200px] mx-auto">

      {/* ==========================================
          BACK BUTTON
      ========================================== */}

      <button
        type="button"
        onClick={() => navigate("/dashboard")}
        className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors mb-6"
      >

        <ArrowLeft size={18} />

        Back to Dashboard

      </button>

      {/* ==========================================
          PAGE HEADER
      ========================================== */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">

        <div>

          <div className="flex items-center gap-3 mb-2">

            <h1 className="text-2xl md:text-[28px] font-bold text-slate-900 dark:text-white">

              Select Company

            </h1>

          </div>

          <p className="text-sm text-slate-500 dark:text-slate-400">

            {isCreateMode
              ? "Select a company to create a new invoice."
              : "Select a company to view its saved invoices."}

          </p>

        </div>

        {/* CURRENT ACTION */}

        <div className="w-fit flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-sm font-medium">

          {isCreateMode ? (
            <FileText size={18} />
          ) : (
            <Files size={18} />
          )}

          {isCreateMode
            ? "Create Invoice"
            : "View Invoices"}

        </div>

      </div>

      {/* ==========================================
          SEARCH BAR
      ========================================== */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">

        <div className="relative w-full sm:max-w-[380px]">

          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search company..."
            aria-label="Search companies"
            className="w-full h-12 pl-12 pr-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
          />

        </div>

        <p className="text-sm text-slate-500 dark:text-slate-400">

          {filteredCompanies.length}{" "}
          {filteredCompanies.length === 1
            ? "Company"
            : "Companies"} Available

        </p>

      </div>

      {/* ==========================================
          COMPANY CARDS
      ========================================== */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">

        {filteredCompanies.map((company) => (

          <button
            key={company.id}
            type="button"
            onClick={() =>
              handleSelectCompany(company)
            }
            className="group flex flex-col text-left min-h-[230px] p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md transition-all"
          >

            {/* COMPANY LOGO AND STATUS */}

            <div className="w-full flex items-start justify-between gap-3 mb-5">

              <CompanyLogo company={company} />

              <div className="flex items-center gap-1.5 text-xs font-medium text-green-600 dark:text-green-400">

                <span className="w-2 h-2 rounded-full bg-green-500" />

                Active

              </div>

            </div>

            {/* COMPANY NAME */}

            <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-relaxed mb-2">

              {company.name}

            </h2>

            {/* COMPANY ADDRESS */}

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">

              <MapPin size={14} className="shrink-0" />

              <span>{company.address}</span>

            </div>

            {/* GSTIN */}

            {company.gstin && (

              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">

                GSTIN: {company.gstin}

              </p>

            )}

            {/* SELECT ACTION */}

            <div className="w-full mt-auto pt-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">

              <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">

                Select Company

              </span>

              <ArrowRight
                size={18}
                className="text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform"
              />

            </div>

          </button>

        ))}

      </div>

      {/* ==========================================
          EMPTY STATE
      ========================================== */}

      {filteredCompanies.length === 0 && (

        <div className="min-h-[300px] flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-center">

          <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">

            <Building2
              size={28}
              className="text-slate-400"
            />

          </div>

          <h3 className="text-lg font-semibold">

            No companies found

          </h3>

          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">

            Try searching with a different company name.

          </p>

          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-5 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >

            Clear Search

          </button>

        </div>

      )}

    </div>

  );

}