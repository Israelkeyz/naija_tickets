// src/components/UserDetailModal.jsx
// Modern user inspector modal displaying user avatar, stats, roles, KYC info, and admin actions.
// import React from "react";
// import {
//   Ban,
//   CheckCircle2,
//   Mail,
//   Phone,
//   ShieldCheck,
//   Ticket,
//   ShoppingBag,
//   Calendar,
//   UserCheck,
//   X,
// } from "lucide-react";
// import { formatNaira, getUserInitials } from "../lib/format";

// export default function UserDetailModal({
//   user,
//   onClose,
//   onToggleActive,
//   onToggleVerifyOrganizer,
// }) {
//   if (!user) return null;

//   const stats = user.stats || {};
//   const ordersCount = stats.ordersCount ?? user._count?.orders ?? 0;
//   const ticketsCount = stats.ticketsCount ?? user._count?.tickets ?? 0;
//   const eventsCount =
//     stats.eventsCount ?? user.organizerProfile?._count?.events ?? 0;
//   const totalSpentKobo = stats.totalSpentKobo ?? 0n;

//   return (
//     <div
//       className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/65 p-4 backdrop-blur-xs"
//       role="dialog"
//       aria-modal="true"
//     >
//       <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-surface-200 bg-surface-0 shadow-2xl">
//         {/* Top Banner + User Avatar */}
//         <div className="relative bg-linear-to-r from-brand-800 to-ink-900 px-6 pt-6 pb-12 text-surface-0">
//           <button
//             type="button"
//             onClick={onClose}
//             aria-label="Close user modal"
//             className="absolute top-4 right-4 rounded-lg bg-surface-0/10 p-1.5 text-surface-0 transition hover:bg-surface-0/20"
//           >
//             <X className="h-5 w-5" />
//           </button>

//           <div className="flex flex-wrap items-center gap-4">
//             {user.avatarUrl ? (
//               <img
//                 src={user.avatarUrl}
//                 alt={user.fullName}
//                 className="h-20 w-20 rounded-2xl border-2 border-surface-0/30 object-cover shadow-md"
//               />
//             ) : (
//               <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-brand-400/40 bg-brand-600 text-2xl font-extrabold text-surface-0 shadow-md">
//                 {getUserInitials(user.fullName)}
//               </div>
//             )}

//             <div>
//               <div className="flex flex-wrap items-center gap-2">
//                 <h3 className="text-xl font-extrabold">{user.fullName}</h3>
//                 <span
//                   className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
//                     user.isActive
//                       ? "bg-success-100 text-success-700"
//                       : "bg-danger-100 text-danger-700"
//                   }`}
//                 >
//                   {user.isActive ? "Active" : "Disabled"}
//                 </span>
//               </div>

//               <div className="mt-1.5 flex flex-wrap gap-1.5">
//                 {(user.roles || []).map((role) => (
//                   <span
//                     key={role}
//                     className="rounded-md bg-surface-0/15 px-2 py-0.5 text-[11px] font-semibold text-brand-100"
//                   >
//                     {role}
//                   </span>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>

//         <div className="px-6 pb-6">
//           {/* User Stats Grid */}
//           <div className="-mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
//             <div className="rounded-xl border border-surface-200 bg-surface-0 p-3 shadow-xs">
//               <div className="flex items-center gap-1.5 text-xs text-ink-500">
//                 <ShoppingBag className="h-3.5 w-3.5 text-brand-600" />
//                 <span>Orders</span>
//               </div>
//               <p className="mt-1 text-lg font-extrabold text-ink-900">
//                 {ordersCount}
//               </p>
//             </div>

//             <div className="rounded-xl border border-surface-200 bg-surface-0 p-3 shadow-xs">
//               <div className="flex items-center gap-1.5 text-xs text-ink-500">
//                 <Ticket className="h-3.5 w-3.5 text-brand-600" />
//                 <span>Tickets</span>
//               </div>
//               <p className="mt-1 text-lg font-extrabold text-ink-900">
//                 {ticketsCount}
//               </p>
//             </div>

//             <div className="rounded-xl border border-surface-200 bg-surface-0 p-3 shadow-xs">
//               <div className="flex items-center gap-1.5 text-xs text-ink-500">
//                 <Calendar className="h-3.5 w-3.5 text-brand-600" />
//                 <span>Events Created</span>
//               </div>
//               <p className="mt-1 text-lg font-extrabold text-ink-900">
//                 {eventsCount}
//               </p>
//             </div>

//             <div className="rounded-xl border border-surface-200 bg-surface-0 p-3 shadow-xs">
//               <div className="flex items-center gap-1.5 text-xs text-ink-500">
//                 <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
//                 <span>Total Spent</span>
//               </div>
//               <p className="mt-1 text-base font-extrabold text-brand-700">
//                 {formatNaira(totalSpentKobo)}
//               </p>
//             </div>
//           </div>

//           {/* Contact & Account Details */}
//           <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-surface-50 p-4 text-xs text-ink-700 sm:grid-cols-2 sm:text-sm">
//             <div className="flex items-center gap-2">
//               <Mail className="h-4 w-4 text-ink-400" />
//               <span className="truncate">{user.email}</span>
//             </div>
//             <div className="flex items-center gap-2">
//               <Phone className="h-4 w-4 text-ink-400" />
//               <span>{user.phone || "No phone provided"}</span>
//             </div>
//             <div className="text-xs text-ink-500 sm:col-span-2">
//               Joined:{" "}
//               <strong className="text-ink-700">
//                 {user.createdAt
//                   ? new Date(user.createdAt).toLocaleDateString("en-NG")
//                   : "—"}
//               </strong>{" "}
//               • User ID: <span className="font-mono text-xs">{user.id}</span>
//             </div>
//           </div>

//           {/* Organizer Profile & KYC Block */}
//           {user.organizerProfile && (
//             <div className="mt-4 rounded-xl border border-surface-200 bg-surface-50 p-4 text-xs sm:text-sm">
//               <div className="flex flex-wrap items-center justify-between gap-2">
//                 <p className="font-bold text-ink-900">
//                   Organizer Profile: {user.organizerProfile.brandName}
//                 </p>
//                 <span
//                   className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
//                     user.organizerProfile.isVerified
//                       ? "bg-success-100 text-success-700"
//                       : "bg-warning-100 text-warning-700"
//                   }`}
//                 >
//                   {user.organizerProfile.isVerified ? "Verified" : "Unverified"}
//                 </span>
//               </div>

//               <div className="mt-2 space-y-1 text-xs text-ink-600">
//                 <p>KYC Status: {user.organizerProfile.kycStatus}</p>
//                 <p>
//                   Bank: {user.organizerProfile.bankName || "—"} •{" "}
//                   {user.organizerProfile.accountNumber || "—"} (
//                   {user.organizerProfile.accountName || "—"})
//                 </p>
//               </div>

//               <button
//                 type="button"
//                 onClick={() => onToggleVerifyOrganizer(user)}
//                 className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700"
//               >
//                 <UserCheck className="h-4 w-4" />
//                 {user.organizerProfile.isVerified
//                   ? "Revoke Organizer Verification"
//                   : "Verify Organizer"}
//               </button>
//             </div>
//           )}

//           {/* Footer Actions */}
//           <div className="mt-6 flex items-center justify-end gap-3 border-t border-surface-100 pt-4">
//             <button
//               type="button"
//               onClick={onClose}
//               className="rounded-xl border border-surface-300 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-surface-100"
//             >
//               Close
//             </button>
//             <button
//               type="button"
//               onClick={() => onToggleActive(user)}
//               className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-surface-0 ${
//                 user.isActive
//                   ? "bg-danger-600 hover:bg-danger-700"
//                   : "bg-success-600 hover:bg-success-700"
//               }`}
//             >
//               {user.isActive ? (
//                 <>
//                   <Ban className="h-4 w-4" />
//                   Disable User
//                 </>
//               ) : (
//                 <>
//                   <CheckCircle2 className="h-4 w-4" />
//                   Enable User
//                 </>
//               )}
//             </button>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

// src/components/UserDetailModal.jsx
// Fixed banner spacing so the stats cards never overlap or clip under the user banner.
import React from "react";
import {
  Ban,
  Calendar,
  CheckCircle2,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  UserCheck,
  X,
} from "lucide-react";
import { formatNaira, getUserInitials } from "../lib/format";

export default function UserDetailModal({
  user,
  onClose,
  onToggleActive,
  onToggleVerifyOrganizer,
}) {
  if (!user) return null;

  const stats = user.stats || {};
  const ordersCount = stats.ordersCount ?? user._count?.orders ?? 0;
  const ticketsCount = stats.ticketsCount ?? 0;
  const eventsCount =
    stats.eventsCount ?? user.organizerProfile?._count?.events ?? 0;
  const totalSpentKobo = stats.totalSpentKobo ?? 0n;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-surface-200 bg-surface-0 shadow-2xl">
        {/* Clean Banner Header */}
        <div className="relative bg-linear-to-r from-brand-800 to-ink-900 px-6 py-6 text-surface-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user modal"
            className="absolute top-4 right-4 rounded-lg bg-surface-0/10 p-1.5 text-surface-0 transition hover:bg-surface-0/20"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-wrap items-center gap-4 pr-8">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-20 w-20 rounded-2xl border-2 border-surface-0/30 object-cover shadow-md"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-brand-400/40 bg-brand-600 text-2xl font-extrabold text-surface-0 shadow-md">
                {getUserInitials(user.fullName)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-xl font-extrabold">
                  {user.fullName}
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    user.isActive
                      ? "bg-success-100 text-success-700"
                      : "bg-danger-100 text-danger-700"
                  }`}
                >
                  {user.isActive ? "Active" : "Disabled"}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(user.roles || []).map((role) => (
                  <span
                    key={role}
                    className="rounded-md bg-surface-0/15 px-2 py-0.5 text-[11px] font-semibold text-brand-100"
                  >
                    {role}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Body Content (No negative margin overlap) */}
        <div className="relative z-10 px-6 pt-5 pb-6">
          {/* User Stats Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-surface-200 bg-surface-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-ink-500">
                <ShoppingBag className="h-3.5 w-3.5 text-brand-600" />
                <span>Orders</span>
              </div>
              <p className="mt-1 text-lg font-extrabold text-ink-900">
                {ordersCount}
              </p>
            </div>

            <div className="rounded-xl border border-surface-200 bg-surface-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-ink-500">
                <Ticket className="h-3.5 w-3.5 text-brand-600" />
                <span>Tickets</span>
              </div>
              <p className="mt-1 text-lg font-extrabold text-ink-900">
                {ticketsCount}
              </p>
            </div>

            <div className="rounded-xl border border-surface-200 bg-surface-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-ink-500">
                <Calendar className="h-3.5 w-3.5 text-brand-600" />
                <span>Events Created</span>
              </div>
              <p className="mt-1 text-lg font-extrabold text-ink-900">
                {eventsCount}
              </p>
            </div>

            <div className="rounded-xl border border-surface-200 bg-surface-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-ink-500">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                <span>Total Spent</span>
              </div>
              <p className="mt-1 text-base font-extrabold text-brand-700">
                {formatNaira(totalSpentKobo)}
              </p>
            </div>
          </div>

          {/* Contact & Account Details */}
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-surface-50 p-4 text-xs text-ink-700 sm:grid-cols-2 sm:text-sm">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-ink-400" />
              <span className="truncate">{user.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-ink-400" />
              <span>{user.phone || "No phone provided"}</span>
            </div>
            <div className="text-xs text-ink-500 sm:col-span-2">
              Joined:{" "}
              <strong className="text-ink-700">
                {user.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("en-NG")
                  : "—"}
              </strong>{" "}
              • User ID: <span className="font-mono text-xs">{user.id}</span>
            </div>
          </div>

          {/* Organizer Profile & KYC Block */}
          {user.organizerProfile && (
            <div className="mt-4 rounded-xl border border-surface-200 bg-surface-50 p-4 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-ink-900">
                  Organizer Profile: {user.organizerProfile.brandName}
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    user.organizerProfile.isVerified
                      ? "bg-success-100 text-success-700"
                      : "bg-warning-100 text-warning-700"
                  }`}
                >
                  {user.organizerProfile.isVerified ? "Verified" : "Unverified"}
                </span>
              </div>

              <div className="mt-2 space-y-1 text-xs text-ink-600">
                <p>KYC Status: {user.organizerProfile.kycStatus}</p>
                <p>
                  Bank: {user.organizerProfile.bankName || "—"} •{" "}
                  {user.organizerProfile.accountNumber || "—"} (
                  {user.organizerProfile.accountName || "—"})
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleVerifyOrganizer(user)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700"
              >
                <UserCheck className="h-4 w-4" />
                {user.organizerProfile.isVerified
                  ? "Revoke Organizer Verification"
                  : "Verify Organizer"}
              </button>
            </div>
          )}

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-surface-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-surface-300 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-surface-100"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onToggleActive(user)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-surface-0 ${
                user.isActive
                  ? "bg-danger-600 hover:bg-danger-700"
                  : "bg-success-600 hover:bg-success-700"
              }`}
            >
              {user.isActive ? (
                <>
                  <Ban className="h-4 w-4" />
                  Disable User
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Enable User
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
