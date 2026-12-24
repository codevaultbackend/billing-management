import { useState } from "react";

import {
  ReceiptText,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Moon,
  Sun,
  Loader2,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { useTheme } from "../context/ThemeContext";

import { useAuth } from "../context/AuthContext";

/* ATHRATECH LOGO */

import AthratechLogo from "../assets/Athratech Logo png.png";


export default function Login() {

  const { isDark, toggleTheme } = useTheme();

  const { login } = useAuth();

  const navigate = useNavigate();

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(false);


  /* ==========================================
     LOGIN FUNCTION
  ========================================== */

  const handleLogin = async (event) => {

    event.preventDefault();

    if (loading) return;

    setError("");

    setLoading(true);

    try {

      const result = await login(email, password);

      if (result.success) {

        navigate("/dashboard", {

          replace: true,

        });

      } else {

        setError(

          result.message ||
            "Invalid email or password."

        );

      }

    } catch {

      setError(

        "Something went wrong. Please try again."

      );

    } finally {

      setLoading(false);

    }

  };


  return (

    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-900">

      {/* NAVBAR */}

      <header className="h-20 shrink-0 px-6 md:px-12 flex items-center justify-between">

        <div className="flex items-center gap-3">

          {/* ATHRATECH LOGO */}

          <div className="w-11 h-11 shrink-0 rounded-lg bg-white flex items-center justify-center overflow-hidden">

            <img
              src={AthratechLogo}
              alt="Athratech Logo"
              className="w-full h-full object-contain"
            />

          </div>

          <h1 className="text-base md:text-lg font-semibold text-slate-900 dark:text-white">

            Billing Management

          </h1>

        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >

          {isDark ? (

            <Sun size={19} />

          ) : (

            <Moon size={19} />

          )}

        </button>

      </header>


      {/* LOGIN CONTAINER */}

      <main className="flex-1 flex items-center justify-center px-5 py-4 md:py-6">

        <div className="w-full max-w-[440px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-7 sm:p-10 shadow-sm">

          {/* HEADING */}

          <div className="flex flex-col items-center text-center mb-8">

            <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center mb-5">

              <ReceiptText
                size={28}
                className="text-white"
              />

            </div>

            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">

              Welcome back

            </h2>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">

              Sign in to manage your company invoices.

            </p>

          </div>


          {/* LOGIN FORM */}

          <form
            onSubmit={handleLogin}
            className="space-y-5"
            aria-busy={loading}
          >

            {/* EMAIL */}

            <div>

              <label
                htmlFor="email"
                className="block text-sm font-medium mb-2"
              >

                Email Address

              </label>

              <div className="relative">

                <Mail
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                  disabled={loading}
                  className="w-full h-12 pl-11 pr-4 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all disabled:opacity-70"
                />

              </div>

            </div>


            {/* PASSWORD */}

            <div>

              <label
                htmlFor="password"
                className="block text-sm font-medium mb-2"
              >

                Password

              </label>

              <div className="relative">

                <LockKeyhole
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  className="w-full h-12 pl-11 pr-12 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all disabled:opacity-70"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600"
                >

                  {showPassword ? (

                    <EyeOff size={18} />

                  ) : (

                    <Eye size={18} />

                  )}

                </button>

              </div>

            </div>


            {/* ERROR */}

            {error && (

              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400"
              >

                {error}

              </div>

            )}


            {/* LOGIN BUTTON */}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
            >

              {loading ? (

                <>

                  <Loader2
                    size={18}
                    className="animate-spin"
                  />

                  Signing in...

                </>

              ) : (

                <>

                  Sign In

                  <ArrowRight size={18} />

                </>

              )}

            </button>

          </form>


          {/* ACCOUNT INFORMATION */}

          <div className="mt-7 pt-6 border-t border-slate-200 dark:border-slate-700 text-center">

            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">

              Contact your administrator for account access.

            </p>

          </div>

        </div>

      </main>


      {/* FOOTER */}

      <footer className="py-5 px-5 text-center">

        <p className="text-xs text-slate-500 dark:text-slate-400">

          © {new Date().getFullYear()} Billing Management.
          All rights reserved.

        </p>

      </footer>

    </div>

  );

}