import {
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

/* PAGES */

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import CompanySelection from "./pages/CompanySelection";
import CreateInvoice from "./pages/CreateInvoice";
import ViewInvoices from "./pages/ViewInvoices";
import InvoicePreview from "./pages/InvoicePreview";

/* LAYOUT */

import DashboardLayout from "./components/layout/DashboardLayout";

/* AUTHENTICATION */

import { useAuth } from "./context/AuthContext";

/* PROTECTED ROUTE */

function ProtectedRoute() {

  const { isAuthenticated } = useAuth();

  return isAuthenticated
    ? <Outlet />
    : <Navigate to="/login" replace />;
}

/* PUBLIC ROUTE */

function PublicRoute() {

  const { isAuthenticated } = useAuth();

  return isAuthenticated
    ? <Navigate to="/dashboard" replace />
    : <Outlet />;
}

/* APPLICATION ROUTES */

export default function App() {

  return (

    <Routes>

      {/* DEFAULT ROUTE */}

      <Route
        path="/"
        element={<Navigate to="/login" replace />}
      />

      {/* PUBLIC ROUTES */}

      <Route element={<PublicRoute />}>

        <Route
          path="/login"
          element={<Login />}
        />

      </Route>

      {/* PROTECTED ROUTES */}

      <Route element={<ProtectedRoute />}>

        <Route element={<DashboardLayout />}>

          {/* DASHBOARD */}

          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          {/* CREATE INVOICE */}

          <Route
            path="/create-invoice"
            element={
              <CompanySelection mode="create" />
            }
          />

          <Route
            path="/create-invoice/:companyId"
            element={<CreateInvoice />}
          />

          {/* VIEW INVOICES */}

          <Route
            path="/view-invoices"
            element={
              <CompanySelection mode="view" />
            }
          />

          <Route
            path="/view-invoices/:companyId"
            element={<ViewInvoices />}
          />

          {/* INVOICE PREVIEW */}

          <Route
            path="/invoice/:invoiceId"
            element={<InvoicePreview />}
          />

        </Route>

      </Route>

      {/* FALLBACK */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>

  );
}