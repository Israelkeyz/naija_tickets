// App.jsx
// Defines routes using PublicLayout (with Footer) and DashboardLayout (Navbar only, no Footer).
import { Navigate, Route, Routes } from "react-router-dom";
import { useAffiliateRef } from "./hooks/useAffiliateRef";
import PublicLayout from "./components/PublicLayout";
import DashboardLayout from "./components/DashboardLayout";
import HomePage from "./pages/HomePage";
import EventDetailsPage from "./pages/EventDetailsPage";
import OrderVerifyPage from "./pages/OrderVerifyPage";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import OrderTicketsPage from "./pages/OrderTicketsPage";
import DashboardPage from "./pages/DashboardPage";
import GateCheckinPage from "./pages/GateCheckinPage";
import EventsPage from "./pages/EventsPage";
import AffiliatesPage from "./pages/AffiliatesPage";

// Placeholder pages wired up in detail in Frontend Phases 6 & 7
function SimplePlaceholderPage({ title, description }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
      <h1 className="text-2xl font-bold text-ink-900">{title}</h1>
      <p className="mt-2 text-sm text-ink-600">{description}</p>
    </div>
  );
}

export default function App() {
  useAffiliateRef();

  return (
    <Routes>
      {/* Public & Discovery Pages (Navbar + Footer) */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:slug" element={<EventDetailsPage />} />
        <Route path="/orders/:orderRef/verify" element={<OrderVerifyPage />} />
        <Route
          path="/orders/:orderRef/tickets"
          element={<OrderTicketsPage />}
        />
        <Route path="/affiliates" element={<AffiliatesPage />} />
        <Route path="/gate" element={<GateCheckinPage />} />
        <Route
          path="/orders/:orderRef/tickets"
          element={<OrderTicketsPage />}
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Dashboard Route (Navbar ONLY — no Footer) */}
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
