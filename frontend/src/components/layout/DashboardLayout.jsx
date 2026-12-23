import { Outlet } from "react-router-dom";

import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function DashboardLayout() {

  return (

    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">

      {/* NAVBAR */}

      <Navbar />

      <div className="flex flex-col md:flex-row">

        {/* SIDEBAR */}

        <Sidebar />

        {/* MAIN CONTENT */}

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">

          <Outlet />

        </main>

      </div>

    </div>

  );
}