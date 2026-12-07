// src/pages/DashboardTabs/AdminUsersTab.jsx
// Paginated Super Admin user management tab (max 10 users per page) with UserDetailModal.
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Eye, Search } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { getUserInitials } from "../../lib/format";
import UserDetailModal from "../../components/UserDetailModal";

const USERS_PER_PAGE = 10;

export default function AdminUsersTab({ token, askConfirm, notify }) {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState(null);

  const {
    data: usersData,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-users", search, roleFilter, page],
    queryFn: () =>
      apiRequest("/admin/users", {
        token,
        params: {
          search: search.trim(),
          role: roleFilter,
          page,
          limit: USERS_PER_PAGE,
        },
      }),
  });

  const { data: userDetailData } = useQuery({
    queryKey: ["admin-user-detail", selectedUserId],
    queryFn: () => apiRequest(`/admin/users/${selectedUserId}`, { token }),
    enabled: Boolean(selectedUserId),
  });

  const toggleUserActiveMutation = useMutation({
    mutationFn: ({ userId, isActive }) =>
      apiRequest(`/admin/users/${userId}/status`, {
        method: "PATCH",
        token,
        body: {
          isActive,
          reason: isActive
            ? "Re-enabled by Super Admin"
            : "Disabled due to policy/fraud review",
        },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-user-detail", selectedUserId],
      });
      notify({
        type: "ok",
        text: res?.user?.isActive ? "User enabled." : "User disabled.",
      });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const verifyOrganizerMutation = useMutation({
    mutationFn: ({ userId, isVerified }) =>
      apiRequest(`/admin/organizers/${userId}/verify`, {
        method: "PATCH",
        token,
        body: { isVerified },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({
        queryKey: ["admin-user-detail", selectedUserId],
      });
      notify({ type: "ok", text: "Organizer verification status updated." });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const rawUsers = Array.isArray(usersData)
    ? usersData
    : Array.isArray(usersData?.users)
      ? usersData.users
      : [];

  // const filteredAdmin = usersData?.filter(
  //   (u) => !(u.roles || []).includes("SUPER_ADMIN"),
  // );

  const totalUsers =
    (usersData?.pagination?.total ?? usersData?.count ?? rawUsers.length) - 1; // minus SUPER_ADMIN
  const totalPages = Math.max(1, Math.ceil(totalUsers / USERS_PER_PAGE));

  // Enforce at most 10 users per page
  const pagedUsers =
    usersData?.pagination?.total !== undefined
      ? rawUsers.slice(0, USERS_PER_PAGE)
      : rawUsers.slice((page - 1) * USERS_PER_PAGE, page * USERS_PER_PAGE);

  const modalUser = userDetailData?.user || null;

  return (
    <div className="space-y-5 rounded-2xl border border-surface-200 bg-surface-0 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink-900">User Management</h2>
          {import.meta.env.VITE_ENVIRONMENT === "development" && (
            <p className="text-xs text-ink-500">
              Showing up to {USERS_PER_PAGE} users per page ({totalUsers} total)
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-3 left-3 h-4 w-4 text-ink-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by name, email, or phone..."
            className="w-full rounded-xl border border-surface-300 py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-surface-300 px-3.5 py-2 text-sm"
        >
          <option value="ALL">All Roles</option>
          <option value="ATTENDEE">ATTENDEE</option>
          <option value="ORGANIZER">ORGANIZER</option>
          <option value="AFFILIATE">AFFILIATE</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
        </select>
      </div>

      {/* Error State */}
      {isError && (
        <div className="rounded-xl bg-danger-100 px-4 py-3 text-xs font-medium text-danger-700 sm:text-sm">
          Failed to load users: {error?.message || "Unknown error"}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-surface-200 text-ink-500">
              <th className="py-2.5 pr-3">User</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Roles</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-100">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-ink-500">
                  Loading users...
                </td>
              </tr>
            ) : pagedUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-ink-500">
                  No users match this filter.
                </td>
              </tr>
            ) : (
              pagedUsers
                .filter((u) => !(u.roles || []).includes("SUPER_ADMIN"))
                .map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className="cursor-pointer transition hover:bg-surface-50"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.fullName}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                            {getUserInitials(u.fullName)}
                          </span>
                        )}
                        <span className="font-semibold text-ink-900">
                          {u.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-ink-600">{u.email}</td>
                    <td className="py-3 px-3">
                      <span className="font-mono text-xs">
                        {(u.roles || []).join(", ")}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? "bg-success-100 text-success-700"
                            : "bg-danger-100 text-danger-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUserId(u.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-surface-100 px-2.5 py-1 text-xs font-semibold text-ink-800 hover:bg-brand-50 hover:text-brand-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-100 pt-4 text-xs sm:text-sm">
        <span className="text-ink-500">
          Page <strong>{page}</strong> of <strong>{totalPages}</strong>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-surface-300 px-3 py-1.5 font-semibold text-ink-700 hover:bg-surface-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-surface-300 px-3 py-1.5 font-semibold text-ink-700 hover:bg-surface-100 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* User Details Modal */}
      {selectedUserId && modalUser && (
        <UserDetailModal
          user={modalUser}
          onClose={() => setSelectedUserId(null)}
          onToggleActive={(targetUser) =>
            askConfirm({
              title: targetUser.isActive
                ? "Disable User Account"
                : "Enable User Account",
              message: targetUser.isActive
                ? `Disable ${targetUser.fullName} (${targetUser.email}) and revoke active sessions?`
                : `Re-enable ${targetUser.fullName}'s account?`,
              variant: targetUser.isActive ? "danger" : "brand",
              action: () =>
                toggleUserActiveMutation.mutateAsync({
                  userId: targetUser.id,
                  isActive: !targetUser.isActive,
                }),
            })
          }
          onToggleVerifyOrganizer={(targetUser) => {
            const currentlyVerified = Boolean(
              targetUser.organizerProfile?.isVerified,
            );
            askConfirm({
              title: currentlyVerified
                ? "Revoke Organizer Verification"
                : "Verify Organizer",
              message: currentlyVerified
                ? `Revoke anytime payout verification for ${targetUser.organizerProfile?.brandName}?`
                : `Verify ${targetUser.organizerProfile?.brandName} so they can request payouts anytime?`,
              variant: "brand",
              action: () =>
                verifyOrganizerMutation.mutateAsync({
                  userId: targetUser.id,
                  isVerified: !currentlyVerified,
                }),
            });
          }}
        />
      )}
    </div>
  );
}
