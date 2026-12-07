// components/DashboardLayout.jsx
// Dashboard layout: Navbar ONLY (no footer, per requirements).
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function DashboardLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-50 text-ink-900">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
