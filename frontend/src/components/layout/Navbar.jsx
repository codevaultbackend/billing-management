import { useState } from "react";

import {
  Moon,
  Sun,
  CircleUserRound,
  LogOut,
  ChevronDown,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";

/* ATHRATECH LOGO */

import AthratechLogo from "../../assets/Athratech Logo png.png";


export default function Navbar() {

  const { isDark, toggleTheme } = useTheme();

  const { user, logout } = useAuth();

  const navigate = useNavigate();

  const [showProfile, setShowProfile] =
    useState(false);

  const handleLogout = () => {

    logout();

    navigate("/login", { replace: true });

  };


  return (

    <header className="sticky top-0 z-40 h-16 flex items-center justify-between px-4 md:px-7 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">

      {/* BRAND */}

      <div className="flex items-center gap-3">

        {/* ATHRATECH LOGO */}

        <div className="w-11 h-11 shrink-0 rounded-lg bg-white flex items-center justify-center overflow-hidden">

          <img
            src={AthratechLogo}
            alt="Athratech Logo"
            className="w-full h-full object-contain"
          />

        </div>

        <h1 className="text-sm md:text-base font-semibold text-slate-900 dark:text-white">

          Billing Management

        </h1>

      </div>


      {/* RIGHT SIDE */}

      <div className="flex items-center gap-3">

        {/* THEME TOGGLE */}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >

          {isDark ? (

            <Sun size={18} />

          ) : (

            <Moon size={18} />

          )}

        </button>


        {/* PROFILE */}

        <div className="relative">

          <button
            type="button"
            onClick={() => setShowProfile(!showProfile)}
            aria-label="Open profile menu"
            aria-expanded={showProfile}
            className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >

            <CircleUserRound size={22} />

            <ChevronDown
              size={14}
              className="hidden sm:block"
            />

          </button>


          {/* PROFILE DROPDOWN */}

          {showProfile && (

            <div className="absolute right-0 top-12 w-60 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg overflow-hidden">

              <div className="p-4 border-b border-slate-200 dark:border-slate-700">

                <p className="font-semibold text-sm">

                  {user?.name || "User"}

                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-all">

                  {user?.email}

                </p>

              </div>

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >

                <LogOut size={17} />

                Logout

              </button>

            </div>

          )}

        </div>

      </div>

    </header>

  );

}