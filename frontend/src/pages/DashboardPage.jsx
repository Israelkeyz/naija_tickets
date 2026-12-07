// src/pages/DashboardPage.jsx
// Role-aware dashboard with Profile editing, My Tickets, Organizer tools,
// Affiliate links/earnings, Super Admin controls, and ConfirmModal action gating.

// src/pages/DashboardPage.jsx
// Role-aware dashboard with dark desktop sidebar, scrollable mobile/tablet top tabs,
// file uploads (avatar & organizer document), and ConfirmModal action gating.

// src/pages/DashboardPage.jsx
// Dashboard with refactored sidebar component, independent scrolling tab contents on desktop,
// separated Admin Users (paginated max 10/page + UserDetailModal) and Platform Settings tabs.
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FileUp,
  KeyRound,
  Plus,
  Search,
  Settings,
  Ticket,
  Upload,
  UserCog,
  User,
  Users,
  Wallet,
  X,
  UserRoundIcon,
  User2,
  UserCircle2,
  Users2,
} from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatEventDate, formatNaira, getUserInitials } from "../lib/format";
import { useAppStore } from "../store/useAppStore";
import ConfirmModal from "../components/ConfirmModal";
import DashboardSidebar from "../components/DashboardSidebar";
import UserDetailModal from "../components/UserDetailModal";
import PlatformSettingsTab from "./DashboardTabs/PlatformSettingsTab";
import AdminUsersTab from "./DashboardTabs/AdminUsersTab";
import AffiliatesTab from "./DashboardTabs/AffiliatesTab";
import OrganizerTab from "./DashboardTabs/OrganizerTab";
import EditProfileTab from "./DashboardTabs/EditProfileTab";
import MyTicketsTab from "./DashboardTabs/MyTicketsTab";

export default function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAppStore((s) => s.user);
  const accessToken = useAppStore((s) => s.accessToken);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);
  const logout = useAppStore((s) => s.logout);

  const [activeTab, setActiveTab] = useState("tickets");
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    message: "",
    variant: "brand",
    onConfirmAction: null,
  });

  useEffect(() => {
    if (!user || !accessToken) {
      navigate("/login");
    }
  }, [user, accessToken, navigate]);

  if (!user || !accessToken) return null;

  const isSuperAdmin =
    Array.isArray(user.roles) && user.roles.includes("SUPER_ADMIN");

  const askConfirm = ({ title, message, variant = "brand", action }) => {
    setConfirmState({
      open: true,
      title,
      message,
      variant,
      onConfirmAction: action,
    });
  };

  const closeConfirm = () => {
    setConfirmState((prev) => ({
      ...prev,
      open: false,
      onConfirmAction: null,
    }));
  };

  const handleConfirmOk = async () => {
    if (!confirmState.onConfirmAction) return;
    try {
      await confirmState.onConfirmAction();
      closeConfirm();
    } catch (err) {
      setFeedbackBanner({ type: "err", text: err.message || "Action failed" });
      closeConfirm();
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST", token: accessToken });
    } catch {
      // Ignore network errors on logout
    }
    logout();
    navigate("/login");
  };

  const tabs = [
    { id: "tickets", label: "My Tickets", icon: Ticket },
    { id: "profile", label: "Edit Profile", icon: User2 },
    { id: "organizer", label: "Organizer", icon: Wallet },
    { id: "affiliates", label: "Affiliates", icon: Copy },
    ...(isSuperAdmin
      ? [
          { id: "admin-users", label: "All Users", icon: Users2 },
          {
            id: "platform-settings",
            label: "Platform Settings",
            icon: Settings,
          },
        ]
      : []),
  ];

  // <Users2

  return (
    <div className="lg:h-[calc(100vh-4rem)] lg:overflow-hidden">
      <DashboardSidebar
        user={user}
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={(id) => {
          setFeedbackBanner(null);
          setActiveTab(id);
        }}
        onRequestLogout={() =>
          askConfirm({
            title: "Sign Out",
            message: "Are you sure you want to sign out of your session?",
            variant: "danger",
            action: handleLogout,
          })
        }
      />

      {/* Scrollable Tab Contents Area */}
      <div className="min-w-0 px-4 py-6 sm:px-6 lg:ml-64 lg:h-full lg:overflow-y-auto lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          {feedbackBanner && (
            <div
              className={`mb-5 flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium sm:text-sm ${
                feedbackBanner.type === "ok"
                  ? "bg-success-100 text-success-700"
                  : "bg-danger-100 text-danger-700"
              }`}
            >
              <span>{feedbackBanner.text}</span>
              <button type="button" onClick={() => setFeedbackBanner(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {activeTab === "tickets" && <MyTicketsTab token={accessToken} />}
          {activeTab === "profile" && (
            <EditProfileTab
              user={user}
              token={accessToken}
              onProfileUpdated={(updated) => {
                updateUserProfile(updated);
                setFeedbackBanner({
                  type: "ok",
                  text: "Profile updated successfully.",
                });
              }}
              onError={(msg) => setFeedbackBanner({ type: "err", text: msg })}
              askConfirm={askConfirm}
            />
          )}
          {activeTab === "organizer" && (
            <OrganizerTab
              token={accessToken}
              queryClient={queryClient}
              askConfirm={askConfirm}
              notify={setFeedbackBanner}
            />
          )}
          {activeTab === "affiliates" && (
            <AffiliatesTab
              token={accessToken}
              queryClient={queryClient}
              askConfirm={askConfirm}
              notify={setFeedbackBanner}
            />
          )}
          {activeTab === "admin-users" && isSuperAdmin && (
            <AdminUsersTab
              token={accessToken}
              queryClient={queryClient}
              askConfirm={askConfirm}
              notify={setFeedbackBanner}
            />
          )}
          {activeTab === "platform-settings" && isSuperAdmin && (
            <PlatformSettingsTab
              token={accessToken}
              queryClient={queryClient}
              askConfirm={askConfirm}
              notify={setFeedbackBanner}
            />
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        variant={confirmState.variant}
        confirmText="OK"
        cancelText="Cancel"
        onConfirm={handleConfirmOk}
        onCancel={closeConfirm}
      />
    </div>
  );
}

/* ---------------- 1. MY TICKETS TAB ---------------- */

/* ---------------- 2. EDIT PROFILE TAB ---------------- */

/* ---------------- 3. ORGANIZER TAB ---------------- */

/* ---------------- 4. AFFILIATES TAB ---------------- */

/* ---------------- 5A. ADMIN USERS TAB (MAX 10/PAGE + PAGINATION + USER MODAL) ---------------- */

/* ---------------- 5B. PLATFORM SETTINGS TAB (ALL platform_settings FIELDS) ---------------- */
