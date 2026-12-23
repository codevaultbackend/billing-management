import {
  NavLink,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  FilePlus2,
  Files,
  LogOut,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

/* ==========================================
   SIDEBAR MENU
========================================== */

const menuItems = [
  {
    name: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Create Invoice",
    path: "/create-invoice",
    icon: FilePlus2,
  },
  {
    name: "View Invoices",
    path: "/view-invoices",
    icon: Files,
  },
];

/* ==========================================
   SIDEBAR COMPONENT
========================================== */

export default function Sidebar() {

  const { logout } = useAuth();

  const navigate = useNavigate();

  /* ==========================================
     LOGOUT FUNCTION
  ========================================== */

  const handleLogout = () => {

    logout();

    navigate("/login", {
      replace: true,
    });

  };

  return (

    <aside className="w-full md:w-[220px] shrink-0 bg-white dark:bg-slate-900 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-700 md:sticky md:top-16 md:h-[calc(100dvh-64px)] flex flex-col p-3 md:p-4">

      {/* ==========================================
          NAVIGATION MENU
      ========================================== */}

      <nav className="flex md:flex-col gap-2 overflow-x-auto">

        {menuItems.map((item) => {

          const Icon = item.icon;

          return (

            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `
                flex items-center gap-3
                px-3 py-3
                rounded-lg
                text-sm font-medium
                whitespace-nowrap
                transition-colors
                ${
                  isActive
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }
              `}
            >

              <Icon size={18} />

              <span>{item.name}</span>

            </NavLink>

          );

        })}

      </nav>

      {/* ==========================================
          BOTTOM LOGOUT SECTION
      ========================================== */}

      <div className="md:mt-auto mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">

        <button
          type="button"
          onClick={handleLogout}
          className="
            w-full
            flex items-center gap-3
            px-3 py-3
            rounded-lg
            text-sm font-medium
            text-red-600
            dark:text-red-400
            bg-red-50
            dark:bg-red-950/20
            hover:bg-red-100
            dark:hover:bg-red-950/40
            transition-colors
          "
        >

          <LogOut size={18} />

          <span>Logout</span>

        </button>

      </div>

    </aside>

  );

}