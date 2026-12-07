// import { useMutation, useQuery } from "@tanstack/react-query";
// import { apiRequest } from "../../lib/api";
// import { useState } from "react";
// import { formatNaira } from "../../lib/format";
// import { FileUp, KeyRound, Plus, Upload } from "lucide-react";

// export default function OrganizerTab({
//   token,
//   queryClient,
//   askConfirm,
//   notify,
// }) {
//   const { data: eventsData } = useQuery({
//     queryKey: ["organizer-events"],
//     queryFn: () => apiRequest("/organizers/events", { token }),
//   });

//   const { data: balancesData } = useQuery({
//     queryKey: ["organizer-balances"],
//     queryFn: () => apiRequest("/organizers/balances", { token }),
//     retry: false,
//   });

//   const [brandName, setBrandName] = useState("");
//   const [bankName, setBankName] = useState("");
//   const [accountNumber, setAccountNumber] = useState("");
//   const [accountName, setAccountName] = useState("");
//   const [kycFile, setKycFile] = useState(null);

//   const [title, setTitle] = useState("");
//   const [description, setDescription] = useState("");
//   const [category, setCategory] = useState("CONCERT");
//   const [stateName, setStateName] = useState("Benue");
//   const [city, setCity] = useState("Makurdi");
//   const [venueName, setVenueName] = useState("");
//   const [venueAddress, setVenueAddress] = useState("");
//   const [startTime, setStartTime] = useState("2026-12-20T19:00");
//   const [endTime, setEndTime] = useState("2026-12-21T02:00");
//   const [affiliateEnabled, setAffiliateEnabled] = useState(true);
//   const [affiliateCommissionPct, setAffiliateCommissionPct] = useState(10);
//   const [tier1Name, setTier1Name] = useState("Regular Single");
//   const [tier1Price, setTier1Price] = useState(10000);
//   const [tier1Qty, setTier1Qty] = useState(200);
//   const [tier2Name, setTier2Name] = useState("Gold Table for 5");
//   const [tier2Price, setTier2Price] = useState(150000);
//   const [tier2Admits, setTier2Admits] = useState(5);
//   const [tier2Qty, setTier2Qty] = useState(15);

//   const saveOrgProfileMutation = useMutation({
//     mutationFn: () => {
//       const formData = new FormData();
//       if (brandName) formData.append("brandName", brandName);
//       if (bankName) formData.append("bankName", bankName);
//       if (accountNumber) formData.append("accountNumber", accountNumber);
//       if (accountName) formData.append("accountName", accountName);
//       if (kycFile) formData.append("kycDocument", kycFile);
//       return apiRequest("/organizers/profile", {
//         method: "PUT",
//         token,
//         body: formData,
//       });
//     },
//     onSuccess: () => {
//       setKycFile(null);
//       queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
//       notify({
//         type: "ok",
//         text: "Organizer bank & verification document saved.",
//       });
//     },
//     onError: (err) => notify({ type: "err", text: err.message }),
//   });

//   const createEventMutation = useMutation({
//     mutationFn: () =>
//       apiRequest("/events", {
//         method: "POST",
//         token,
//         body: {
//           title,
//           description,
//           category,
//           state: stateName,
//           city,
//           venueName,
//           venueAddress,
//           startTime: new Date(startTime).toISOString(),
//           endTime: new Date(endTime).toISOString(),
//           affiliateEnabled,
//           affiliateCommissionPct: Number(affiliateCommissionPct),
//           status: "PUBLISHED",
//           ticketTiers: [
//             {
//               name: tier1Name,
//               tierCategory: "SINGLE",
//               priceNaira: Number(tier1Price),
//               admitsCount: 1,
//               totalQuantity: Number(tier1Qty),
//             },
//             {
//               name: tier2Name,
//               tierCategory: "GROUP_TABLE",
//               priceNaira: Number(tier2Price),
//               admitsCount: Number(tier2Admits),
//               totalQuantity: Number(tier2Qty),
//             },
//           ],
//         },
//       }),
//     onSuccess: () => {
//       setTitle("");
//       setDescription("");
//       setVenueName("");
//       setVenueAddress("");
//       queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
//       notify({
//         type: "ok",
//         text: "Event published with multiple ticket tiers!",
//       });
//     },
//     onError: (err) => notify({ type: "err", text: err.message }),
//   });

//   const pinMutation = useMutation({
//     mutationFn: (eventId) =>
//       apiRequest(`/events/${eventId}/gate-pin`, { method: "POST", token }),
//     onSuccess: (res) => {
//       queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
//       notify({
//         type: "ok",
//         text: `Gate PIN for "${res.gateAccess.title}": ${res.gateAccess.gatePin}`,
//       });
//     },
//     onError: (err) => notify({ type: "err", text: err.message }),
//   });

//   const cancelEventMutation = useMutation({
//     mutationFn: (eventId) =>
//       apiRequest(`/events/${eventId}/cancel`, {
//         method: "POST",
//         token,
//         body: { reason: "Cancelled by organizer" },
//       }),
//     onSuccess: (res) => {
//       queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
//       queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
//       notify({
//         type: "ok",
//         text: `Event cancelled. ${res.refundedOrdersCount} order(s) processed for refund.`,
//       });
//     },
//     onError: (err) => notify({ type: "err", text: err.message }),
//   });

//   const payoutMutation = useMutation({
//     mutationFn: (eventId) =>
//       apiRequest("/organizers/payouts/request", {
//         method: "POST",
//         token,
//         body: { eventId },
//       }),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
//       notify({ type: "ok", text: "Payout request submitted." });
//     },
//     onError: (err) => notify({ type: "err", text: err.message }),
//   });

//   const events = eventsData?.events || [];
//   const breakdowns = balancesData?.events || [];

//   return (
//     <div className="space-y-8">
//       {balancesData && (
//         <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
//           <div className="flex flex-wrap items-center justify-between gap-2">
//             <h2 className="text-base font-bold text-ink-900">
//               Organizer Payout Balances
//             </h2>
//             <span
//               className={`rounded-full px-3 py-1 text-xs font-semibold ${
//                 balancesData.isVerified
//                   ? "bg-success-100 text-success-700"
//                   : "bg-warning-100 text-warning-700"
//               }`}
//             >
//               {balancesData.isVerified
//                 ? "Verified (Anytime Payouts)"
//                 : "Unverified (24h Post-Event Escrow)"}
//             </span>
//           </div>

//           <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
//             <div className="rounded-xl bg-surface-50 p-3.5">
//               <p className="text-xs text-ink-500">Available for Payout</p>
//               <p className="mt-1 text-lg font-extrabold text-brand-700">
//                 {formatNaira(balancesData.summary?.availableForPayoutKobo)}
//               </p>
//             </div>
//             <div className="rounded-xl bg-surface-50 p-3.5">
//               <p className="text-xs text-ink-500">Locked / Escrow</p>
//               <p className="mt-1 text-lg font-extrabold text-ink-800">
//                 {formatNaira(balancesData.summary?.lockedBalanceKobo)}
//               </p>
//             </div>
//             <div className="rounded-xl bg-surface-50 p-3.5">
//               <p className="text-xs text-ink-500">Min Payout Threshold</p>
//               <p className="mt-1 text-lg font-extrabold text-ink-800">
//                 {formatNaira(balancesData.minOrganizerPayoutKobo)}
//               </p>
//             </div>
//           </div>

//           {breakdowns.length > 0 && (
//             <div className="mt-4 space-y-2">
//               {breakdowns.map((b) => (
//                 <div
//                   key={b.eventId}
//                   className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-100 p-3 text-xs"
//                 >
//                   <div>
//                     <p className="font-bold text-ink-900">{b.eventTitle}</p>
//                     <p className="text-ink-500">{b.eligibilityReason}</p>
//                   </div>
//                   <div className="flex items-center gap-3">
//                     <span className="font-bold text-brand-700">
//                       Avail: {formatNaira(b.availableForPayoutKobo)}
//                     </span>
//                     {b.canRequestNow && (
//                       <button
//                         type="button"
//                         onClick={() =>
//                           askConfirm({
//                             title: "Request Event Payout",
//                             message: `Request payout of ${formatNaira(
//                               b.availableForPayoutKobo,
//                             )} for "${b.eventTitle}"?`,
//                             variant: "brand",
//                             action: () => payoutMutation.mutateAsync(b.eventId),
//                           })
//                         }
//                         className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-surface-0 hover:bg-brand-700"
//                       >
//                         Request Payout
//                       </button>
//                     )}
//                   </div>
//                 </div>
//               ))}
//             </div>
//           )}
//         </div>
//       )}

//       <form
//         onSubmit={(e) => {
//           e.preventDefault();
//           askConfirm({
//             title: "Save Organizer Bank & Document",
//             message:
//               "Save bank payout details and upload verification document?",
//             variant: "brand",
//             action: () => saveOrgProfileMutation.mutateAsync(),
//           });
//         }}
//         className="space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-6"
//       >
//         <div className="flex items-center gap-2">
//           <FileUp className="h-5 w-5 text-brand-600" />
//           <h2 className="text-lg font-bold text-ink-900">
//             Organizer Bank & Verification Document
//           </h2>
//         </div>

//         <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
//           <input
//             type="text"
//             value={brandName}
//             onChange={(e) => setBrandName(e.target.value)}
//             placeholder="Brand / Organiser Name"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             value={bankName}
//             onChange={(e) => setBankName(e.target.value)}
//             placeholder="Bank Name (e.g. GTBank, Access, OPay)"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             value={accountNumber}
//             onChange={(e) => setAccountNumber(e.target.value)}
//             placeholder="10-Digit NUBAN Account Number"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             value={accountName}
//             onChange={(e) => setAccountName(e.target.value)}
//             placeholder="Account Name"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//         </div>

//         <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-surface-300 bg-surface-50 px-4 py-2.5 text-xs font-semibold text-ink-800 hover:bg-surface-100">
//           <Upload className="h-4 w-4 text-brand-600" />
//           <span>
//             {kycFile
//               ? kycFile.name
//               : "Upload ID / CAC / Event Permit (JPG, PNG, WebP or PDF)"}
//           </span>
//           <input
//             type="file"
//             accept="image/jpeg,image/png,image/webp,application/pdf"
//             onChange={(e) => setKycFile(e.target.files?.[0] || null)}
//             className="hidden"
//           />
//         </label>

//         <div>
//           <button
//             type="submit"
//             className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
//           >
//             Save Organizer Details
//           </button>
//         </div>
//       </form>

//       <form
//         onSubmit={(e) => {
//           e.preventDefault();
//           askConfirm({
//             title: "Publish New Event",
//             message: `Publish "${title}" with ${tier1Name} and ${tier2Name}?`,
//             variant: "brand",
//             action: () => createEventMutation.mutateAsync(),
//           });
//         }}
//         className="space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-6"
//       >
//         <div className="flex items-center gap-2">
//           <Plus className="h-5 w-5 text-brand-600" />
//           <h2 className="text-lg font-bold text-ink-900">
//             Create Event & Ticket Tiers
//           </h2>
//         </div>

//         <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
//           <input
//             type="text"
//             required
//             value={title}
//             onChange={(e) => setTitle(e.target.value)}
//             placeholder="Event Title (e.g. Makurdi Groove Night)"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <select
//             value={category}
//             onChange={(e) => setCategory(e.target.value)}
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           >
//             <option value="CONCERT">CONCERT</option>
//             <option value="COMEDY">COMEDY</option>
//             <option value="FESTIVAL">FESTIVAL</option>
//             <option value="NIGHTLIFE">NIGHTLIFE</option>
//             <option value="TECH">TECH</option>
//           </select>
//         </div>

//         <textarea
//           required
//           rows={3}
//           value={description}
//           onChange={(e) => setDescription(e.target.value)}
//           placeholder="Event description..."
//           className="w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//         />

//         <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
//           <input
//             type="text"
//             required
//             value={stateName}
//             onChange={(e) => setStateName(e.target.value)}
//             placeholder="State (e.g. Benue)"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             required
//             value={city}
//             onChange={(e) => setCity(e.target.value)}
//             placeholder="City (e.g. Makurdi)"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             required
//             value={venueName}
//             onChange={(e) => setVenueName(e.target.value)}
//             placeholder="Venue Name"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//           <input
//             type="text"
//             required
//             value={venueAddress}
//             onChange={(e) => setVenueAddress(e.target.value)}
//             placeholder="Street Address"
//             className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
//           />
//         </div>

//         <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
//           <div>
//             <label className="block text-xs font-semibold text-ink-600">
//               Start Time
//             </label>
//             <input
//               type="datetime-local"
//               required
//               value={startTime}
//               onChange={(e) => setStartTime(e.target.value)}
//               className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2 text-sm"
//             />
//           </div>
//           <div>
//             <label className="block text-xs font-semibold text-ink-600">
//               End Time
//             </label>
//             <input
//               type="datetime-local"
//               required
//               value={endTime}
//               onChange={(e) => setEndTime(e.target.value)}
//               className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2 text-sm"
//             />
//           </div>
//         </div>

//         <div className="grid grid-cols-1 gap-4 rounded-xl bg-surface-50 p-4 sm:grid-cols-2">
//           <div className="space-y-2">
//             <p className="text-xs font-bold text-ink-800">
//               Tier 1 (Single Pass)
//             </p>
//             <input
//               type="text"
//               required
//               value={tier1Name}
//               onChange={(e) => setTier1Name(e.target.value)}
//               className="w-full rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//             />
//             <div className="grid grid-cols-2 gap-2">
//               <input
//                 type="number"
//                 min={0}
//                 required
//                 value={tier1Price}
//                 onChange={(e) => setTier1Price(e.target.value)}
//                 placeholder="Price (₦)"
//                 className="rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//               />
//               <input
//                 type="number"
//                 min={1}
//                 required
//                 value={tier1Qty}
//                 onChange={(e) => setTier1Qty(e.target.value)}
//                 placeholder="Quantity"
//                 className="rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//               />
//             </div>
//           </div>

//           <div className="space-y-2">
//             <p className="text-xs font-bold text-ink-800">
//               Tier 2 (Table / Group Pass)
//             </p>
//             <input
//               type="text"
//               required
//               value={tier2Name}
//               onChange={(e) => setTier2Name(e.target.value)}
//               className="w-full rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//             />
//             <div className="grid grid-cols-3 gap-2">
//               <input
//                 type="number"
//                 min={0}
//                 required
//                 value={tier2Price}
//                 onChange={(e) => setTier2Price(e.target.value)}
//                 placeholder="Price (₦)"
//                 className="rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//               />
//               <input
//                 type="number"
//                 min={1}
//                 required
//                 value={tier2Admits}
//                 onChange={(e) => setTier2Admits(e.target.value)}
//                 placeholder="Admits"
//                 className="rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//               />
//               <input
//                 type="number"
//                 min={1}
//                 required
//                 value={tier2Qty}
//                 onChange={(e) => setTier2Qty(e.target.value)}
//                 placeholder="Qty"
//                 className="rounded-lg border border-surface-300 bg-surface-0 px-3 py-2 text-xs"
//               />
//             </div>
//           </div>
//         </div>

//         <div className="flex flex-wrap items-center gap-4 text-xs">
//           <label className="flex items-center gap-2 font-medium text-ink-700">
//             <input
//               type="checkbox"
//               checked={affiliateEnabled}
//               onChange={(e) => setAffiliateEnabled(e.target.checked)}
//             />
//             Enable Affiliate Links
//           </label>
//           {affiliateEnabled && (
//             <label className="flex items-center gap-2 font-medium text-ink-700">
//               Commission %:
//               <input
//                 type="number"
//                 min={1}
//                 max={50}
//                 value={affiliateCommissionPct}
//                 onChange={(e) => setAffiliateCommissionPct(e.target.value)}
//                 className="w-20 rounded-lg border border-surface-300 px-2 py-1"
//               />
//             </label>
//           )}
//         </div>

//         <button
//           type="submit"
//           className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
//         >
//           Create & Publish Event
//         </button>
//       </form>

//       <div className="space-y-3">
//         <h3 className="text-base font-bold text-ink-900">
//           Your Events ({events.length})
//         </h3>
//         {events.map((ev) => (
//           <div
//             key={ev.id}
//             className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4"
//           >
//             <div>
//               <div className="flex items-center gap-2">
//                 <p className="font-bold text-ink-900">{ev.title}</p>
//                 <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">
//                   {ev.status}
//                 </span>
//               </div>
//               <p className="text-xs text-ink-500">
//                 Slug: <span className="font-mono">{ev.slug}</span> • Orders:{" "}
//                 {ev._count?.orders ?? 0} • Tickets: {ev._count?.tickets ?? 0}
//                 {ev.gatePin ? ` • Gate PIN: ${ev.gatePin}` : ""}
//               </p>
//             </div>

//             <div className="flex flex-wrap items-center gap-2">
//               <button
//                 type="button"
//                 onClick={() => pinMutation.mutate(ev.id)}
//                 className="inline-flex items-center gap-1 rounded-lg border border-surface-300 px-3 py-1.5 text-xs font-semibold text-ink-800 hover:bg-surface-100"
//               >
//                 <KeyRound className="h-3.5 w-3.5" />
//                 Gate PIN
//               </button>

//               {ev.status !== "CANCELLED" && (
//                 <button
//                   type="button"
//                   onClick={() =>
//                     askConfirm({
//                       title: "Cancel Event & Refund Tickets",
//                       message: `Cancel "${ev.title}" and process refunds for paid ticket orders?`,
//                       variant: "danger",
//                       action: () => cancelEventMutation.mutateAsync(ev.id),
//                     })
//                   }
//                   className="rounded-lg bg-danger-600 px-3 py-1.5 text-xs font-semibold text-surface-0 hover:bg-danger-700"
//                 >
//                   Cancel Event
//                 </button>
//               )}
//             </div>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// }

// [update]
// src/components/dashboard/OrganizerTab.jsx
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api";
import { useState } from "react";
import { formatNaira } from "../../lib/format";
import {
  FileUp,
  ImagePlus,
  KeyRound,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";

const TIER_PRESETS = [
  {
    key: "EARLY_BIRD",
    label: "Early Bird Single",
    name: "Early Bird Single",
    tierCategory: "SINGLE",
    description:
      "Discounted early access pass for 1 guest. Limited slots available.",
    priceNaira: 5000,
    admitsCount: 1,
    totalQuantity: 100,
    maxPerOrder: 5,
  },
  {
    key: "REGULAR_SINGLE",
    label: "Regular Single",
    name: "Regular Single",
    tierCategory: "SINGLE",
    description: "Standard general admission pass for 1 guest.",
    priceNaira: 10000,
    admitsCount: 1,
    totalQuantity: 300,
    maxPerOrder: 10,
  },
  {
    key: "COUPLES_PASS",
    label: "Couples Pass (2 Guests)",
    name: "Couples Pass",
    tierCategory: "COUPLES",
    description: "Admits 2 guests together at a discounted rate.",
    priceNaira: 18000,
    admitsCount: 2,
    totalQuantity: 50,
    maxPerOrder: 4,
  },
  {
    key: "VIP_SINGLE",
    label: "VIP Single",
    name: "VIP Single",
    tierCategory: "VIP_TABLE",
    description: "Fast-track gate entry + access to the elevated VIP lounge.",
    priceNaira: 25000,
    admitsCount: 1,
    totalQuantity: 80,
    maxPerOrder: 6,
  },
  {
    key: "GOLD_TABLE_5",
    label: "Gold Table for 5",
    name: "Gold Table for 5",
    tierCategory: "GROUP_TABLE",
    description:
      "Reserved VIP table for 5 guests + 1 complimentary bottle & mixers.",
    priceNaira: 150000,
    admitsCount: 5,
    totalQuantity: 20,
    maxPerOrder: 2,
  },
  {
    key: "ROYAL_CABANA_10",
    label: "Royal Cabana (10 Guests)",
    name: "Royal Cabana (10 Guests)",
    tierCategory: "VIP_TABLE",
    description:
      "Private poolside cabana admitting up to 10 guests with dedicated host.",
    priceNaira: 500000,
    admitsCount: 10,
    totalQuantity: 8,
    maxPerOrder: 1,
  },
  {
    key: "FREE_RSVP",
    label: "Free RSVP Pass",
    name: "Free General RSVP",
    tierCategory: "FREE",
    description: "Complimentary entry pass for 1 guest.",
    priceNaira: 0,
    admitsCount: 1,
    totalQuantity: 200,
    maxPerOrder: 4,
  },
];

function createTierFromPreset(presetKey) {
  const found =
    TIER_PRESETS.find((p) => p.key === presetKey) || TIER_PRESETS[1];
  return {
    id: `tier-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: found.name,
    tierCategory: found.tierCategory,
    description: found.description,
    priceNaira: found.priceNaira,
    admitsCount: found.admitsCount,
    totalQuantity: found.totalQuantity,
    maxPerOrder: found.maxPerOrder,
    salesStart: "",
    salesEnd: "",
  };
}

function fileToBase64DataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read banner image"));
    reader.readAsDataURL(file);
  });
}

export default function OrganizerTab({
  token,
  queryClient,
  askConfirm,
  notify,
}) {
  const { data: eventsData } = useQuery({
    queryKey: ["organizer-events"],
    queryFn: () => apiRequest("/organizers/events", { token }),
  });

  const { data: balancesData } = useQuery({
    queryKey: ["organizer-balances"],
    queryFn: () => apiRequest("/organizers/balances", { token }),
    retry: false,
  });

  const [brandName, setBrandName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [kycFile, setKycFile] = useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("CONCERT");
  const [stateName, setStateName] = useState("Benue");
  const [city, setCity] = useState("Makurdi");
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [startTime, setStartTime] = useState("2026-12-20T19:00");
  const [endTime, setEndTime] = useState("2026-12-21T02:00");
  const [affiliateEnabled, setAffiliateEnabled] = useState(true);
  const [affiliateCommissionPct, setAffiliateCommissionPct] = useState(10);

  // Banner image upload state
  const [bannerFileName, setBannerFileName] = useState("");
  const [bannerBase64, setBannerBase64] = useState("");

  // Dynamic pre-arranged ticket tiers state
  const [selectedPresetKey, setSelectedPresetKey] = useState("REGULAR_SINGLE");
  const [ticketTiers, setTicketTiers] = useState(() => [
    createTierFromPreset("REGULAR_SINGLE"),
  ]);

  const handleBannerChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify({
        type: "err",
        text: "Event banner must be 5MB or smaller (JPG, PNG, or WebP).",
      });
      return;
    }
    try {
      const dataUrl = await fileToBase64DataUrl(file);
      setBannerBase64(dataUrl);
      setBannerFileName(file.name);
    } catch (err) {
      notify({ type: "err", text: err.message });
    }
  };

  const handleAddPresetTier = () => {
    setTicketTiers((prev) => [
      ...prev,
      createTierFromPreset(selectedPresetKey),
    ]);
  };

  const updateTierField = (id, field, value) => {
    setTicketTiers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    );
  };

  const removeTier = (id) => {
    setTicketTiers((prev) =>
      prev.length > 1 ? prev.filter((t) => t.id !== id) : prev,
    );
  };

  const saveOrgProfileMutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      if (brandName) formData.append("brandName", brandName);
      if (bankName) formData.append("bankName", bankName);
      if (accountNumber) formData.append("accountNumber", accountNumber);
      if (accountName) formData.append("accountName", accountName);
      if (kycFile) formData.append("kycDocument", kycFile);
      return apiRequest("/organizers/profile", {
        method: "PUT",
        token,
        body: formData,
      });
    },
    onSuccess: () => {
      setKycFile(null);
      queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
      notify({
        type: "ok",
        text: "Organizer bank & verification document saved.",
      });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const createEventMutation = useMutation({
    mutationFn: () =>
      apiRequest("/events", {
        method: "POST",
        token,
        body: {
          title,
          description,
          category,
          state: stateName,
          city,
          venueName,
          venueAddress,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          affiliateEnabled,
          affiliateCommissionPct: Number(affiliateCommissionPct),
          status: "PUBLISHED",
          ...(bannerBase64 ? { bannerImage: bannerBase64 } : {}),
          ticketTiers: ticketTiers.map((tier) => ({
            name: tier.name.trim(),
            tierCategory: tier.tierCategory,
            ...(tier.description?.trim()
              ? { description: tier.description.trim() }
              : {}),
            priceNaira: Number(tier.priceNaira) || 0,
            admitsCount: Math.max(1, Number(tier.admitsCount) || 1),
            totalQuantity: Math.max(1, Number(tier.totalQuantity) || 1),
            maxPerOrder: Math.max(1, Number(tier.maxPerOrder) || 10),
            ...(tier.salesStart
              ? { salesStart: new Date(tier.salesStart).toISOString() }
              : {}),
            ...(tier.salesEnd
              ? { salesEnd: new Date(tier.salesEnd).toISOString() }
              : {}),
          })),
        },
      }),
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setVenueName("");
      setVenueAddress("");
      setBannerBase64("");
      setBannerFileName("");
      setTicketTiers([createTierFromPreset("REGULAR_SINGLE")]);
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
      notify({
        type: "ok",
        text: "Event published with banner and ticket tiers!",
      });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const pinMutation = useMutation({
    mutationFn: (eventId) =>
      apiRequest(`/events/${eventId}/gate-pin`, { method: "POST", token }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
      notify({
        type: "ok",
        text: `Gate PIN for "${res.gateAccess.title}": ${res.gateAccess.gatePin}`,
      });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const cancelEventMutation = useMutation({
    mutationFn: (eventId) =>
      apiRequest(`/events/${eventId}/cancel`, {
        method: "POST",
        token,
        body: { reason: "Cancelled by organizer" },
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
      queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
      notify({
        type: "ok",
        text: `Event cancelled. ${res.refundedOrdersCount} order(s) processed for refund.`,
      });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const payoutMutation = useMutation({
    mutationFn: (eventId) =>
      apiRequest("/organizers/payouts/request", {
        method: "POST",
        token,
        body: { eventId },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizer-balances"] });
      notify({ type: "ok", text: "Payout request submitted." });
    },
    onError: (err) => notify({ type: "err", text: err.message }),
  });

  const events = eventsData?.events || [];
  const breakdowns = balancesData?.events || [];

  return (
    <div className="space-y-8">
      {balancesData && (
        <div className="rounded-2xl border border-surface-200 bg-surface-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink-900">
              Organizer Payout Balances
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                balancesData.isVerified
                  ? "bg-success-100 text-success-700"
                  : "bg-warning-100 text-warning-700"
              }`}
            >
              {balancesData.isVerified
                ? "Verified (Anytime Payouts)"
                : "Unverified (24h Post-Event Escrow)"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-surface-50 p-3.5">
              <p className="text-xs text-ink-500">Available for Payout</p>
              <p className="mt-1 text-lg font-extrabold text-brand-700">
                {formatNaira(balancesData.summary?.availableForPayoutKobo)}
              </p>
            </div>
            <div className="rounded-xl bg-surface-50 p-3.5">
              <p className="text-xs text-ink-500">Locked / Escrow</p>
              <p className="mt-1 text-lg font-extrabold text-ink-800">
                {formatNaira(balancesData.summary?.lockedBalanceKobo)}
              </p>
            </div>
            <div className="rounded-xl bg-surface-50 p-3.5">
              <p className="text-xs text-ink-500">Min Payout Threshold</p>
              <p className="mt-1 text-lg font-extrabold text-ink-800">
                {formatNaira(balancesData.minOrganizerPayoutKobo)}
              </p>
            </div>
          </div>

          {breakdowns.length > 0 && (
            <div className="mt-4 space-y-2">
              {breakdowns.map((b) => (
                <div
                  key={b.eventId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-100 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-ink-900">{b.eventTitle}</p>
                    <p className="text-ink-500">{b.eligibilityReason}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-brand-700">
                      Avail: {formatNaira(b.availableForPayoutKobo)}
                    </span>
                    {b.canRequestNow && (
                      <button
                        type="button"
                        onClick={() =>
                          askConfirm({
                            title: "Request Event Payout",
                            message: `Request payout of ${formatNaira(
                              b.availableForPayoutKobo,
                            )} for "${b.eventTitle}"?`,
                            variant: "brand",
                            action: () => payoutMutation.mutateAsync(b.eventId),
                          })
                        }
                        className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-surface-0 hover:bg-brand-700"
                      >
                        Request Payout
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Organizer Bank & KYC Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askConfirm({
            title: "Save Organizer Bank & Document",
            message:
              "Save bank payout details and upload verification document?",
            variant: "brand",
            action: () => saveOrgProfileMutation.mutateAsync(),
          });
        }}
        className="space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-6"
      >
        <div className="flex items-center gap-2">
          <FileUp className="h-5 w-5 text-brand-600" />
          <h2 className="text-lg font-bold text-ink-900">
            Organizer Bank & Verification Document
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand / Organiser Name"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Bank Name (e.g. GTBank, Access, OPay)"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="10-Digit NUBAN Account Number"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Account Name"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-surface-300 bg-surface-50 px-4 py-2.5 text-xs font-semibold text-ink-800 hover:bg-surface-100">
          <Upload className="h-4 w-4 text-brand-600" />
          <span>
            {kycFile
              ? kycFile.name
              : "Upload ID / CAC / Event Permit (JPG, PNG, WebP or PDF)"}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => setKycFile(e.target.files?.[0] || null)}
            className="hidden"
          />
        </label>

        <div>
          <button
            type="submit"
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
          >
            Save Organizer Details
          </button>
        </div>
      </form>

      {/* Create Event + Banner Upload + Multi-Tier Preset Builder */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askConfirm({
            title: "Publish New Event",
            message: `Publish "${title}" with ${ticketTiers.length} ticket tier(s)?`,
            variant: "brand",
            action: () => createEventMutation.mutateAsync(),
          });
        }}
        className="space-y-5 rounded-2xl border border-surface-200 bg-surface-0 p-6"
      >
        <div className="flex items-center gap-2">
          <Plus className="h-5 w-5 text-brand-600" />
          <h2 className="text-lg font-bold text-ink-900">
            Create Event & Ticket Tiers
          </h2>
        </div>

        {/* Event Banner Upload & Preview */}
        <div className="space-y-2 rounded-xl border border-dashed border-surface-300 bg-surface-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-ink-900">
                Event Flyer / Banner Image
              </p>
              <p className="text-[11px] text-ink-500">
                Recommended 16:9 or 4:5 flyer (JPG, PNG, WebP • max 5MB)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700">
                <ImagePlus className="h-4 w-4" />
                <span>
                  {bannerFileName ? "Change Banner" : "Upload Banner"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleBannerChange}
                  className="hidden"
                />
              </label>

              {bannerBase64 && (
                <button
                  type="button"
                  onClick={() => {
                    setBannerBase64("");
                    setBannerFileName("");
                  }}
                  className="rounded-xl border border-surface-300 bg-surface-0 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-surface-100"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {bannerBase64 && (
            <div className="mt-3 overflow-hidden rounded-xl border border-surface-200 bg-ink-950">
              <img
                src={bannerBase64}
                alt="Event flyer preview"
                className="max-h-56 w-full object-contain"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event Title (e.g. Makurdi Groove Night)"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          >
            <option value="CONCERT">CONCERT</option>
            <option value="COMEDY">COMEDY</option>
            <option value="FESTIVAL">FESTIVAL</option>
            <option value="NIGHTLIFE">NIGHTLIFE</option>
            <option value="OWAMBE_GALA">OWAMBE_GALA</option>
            <option value="TECH">TECH</option>
            <option value="CHURCH_GOSPEL">CHURCH_GOSPEL</option>
          </select>
        </div>

        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Event description..."
          className="w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <input
            type="text"
            required
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            placeholder="State (e.g. Benue)"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (e.g. Makurdi)"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            required
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            placeholder="Venue Name"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            required
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            placeholder="Street Address"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink-600">
              Start Time
            </label>
            <input
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-600">
              End Time
            </label>
            <input
              type="datetime-local"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        {/* Pre-Arranged Ticket Tiers Builder */}
        <div className="space-y-4 rounded-2xl border border-surface-200 bg-surface-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-ink-900">
                Ticket Tiers ({ticketTiers.length})
              </h3>
              <p className="text-xs text-ink-500">
                Choose a pre-arranged tier template, add it, and customize its
                name, price, admits count, or stock.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choose pre-arranged ticket tier"
                value={selectedPresetKey}
                onChange={(e) => setSelectedPresetKey(e.target.value)}
                className="rounded-xl border border-surface-300 bg-surface-0 px-3 py-2 text-xs font-semibold text-ink-900"
              >
                {TIER_PRESETS.map((preset) => (
                  <option key={preset.key} value={preset.key}>
                    {preset.label} (₦{preset.priceNaira.toLocaleString()} •
                    Admits {preset.admitsCount})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddPresetTier}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-surface-0 hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Tier
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {ticketTiers.map((tier, index) => (
              <div
                key={tier.id}
                className="space-y-3 rounded-xl border border-surface-200 bg-surface-0 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-brand-700">
                    Tier #{index + 1} • {tier.tierCategory}
                  </span>

                  {ticketTiers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTier(tier.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-danger-600 hover:bg-danger-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Tier Name
                    </label>
                    <input
                      type="text"
                      required
                      value={tier.name}
                      onChange={(e) =>
                        updateTierField(tier.id, "name", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Tier Category
                    </label>
                    <select
                      value={tier.tierCategory}
                      onChange={(e) =>
                        updateTierField(tier.id, "tierCategory", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    >
                      <option value="SINGLE">SINGLE</option>
                      <option value="COUPLES">COUPLES</option>
                      <option value="GROUP_TABLE">GROUP_TABLE</option>
                      <option value="VIP_TABLE">VIP_TABLE</option>
                      <option value="BACKSTAGE">BACKSTAGE</option>
                      <option value="FREE">FREE</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-ink-600">
                    Tier Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={tier.description}
                    onChange={(e) =>
                      updateTierField(tier.id, "description", e.target.value)
                    }
                    placeholder="Perks, bottle service, gate access notes..."
                    className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Price (₦ Naira)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={tier.priceNaira}
                      onChange={(e) =>
                        updateTierField(tier.id, "priceNaira", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Admits Count
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={tier.admitsCount}
                      onChange={(e) =>
                        updateTierField(tier.id, "admitsCount", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Total Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={tier.totalQuantity}
                      onChange={(e) =>
                        updateTierField(
                          tier.id,
                          "totalQuantity",
                          e.target.value,
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Max Per Order
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={tier.maxPerOrder}
                      onChange={(e) =>
                        updateTierField(tier.id, "maxPerOrder", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Sales Start (Optional — e.g. Early Bird window)
                    </label>
                    <input
                      type="datetime-local"
                      value={tier.salesStart}
                      onChange={(e) =>
                        updateTierField(tier.id, "salesStart", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink-600">
                      Sales End (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={tier.salesEnd}
                      onChange={(e) =>
                        updateTierField(tier.id, "salesEnd", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-surface-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2 font-medium text-ink-700">
            <input
              type="checkbox"
              checked={affiliateEnabled}
              onChange={(e) => setAffiliateEnabled(e.target.checked)}
            />
            Enable Affiliate Links
          </label>
          {affiliateEnabled && (
            <label className="flex items-center gap-2 font-medium text-ink-700">
              Commission %:
              <input
                type="number"
                min={1}
                max={50}
                value={affiliateCommissionPct}
                onChange={(e) => setAffiliateCommissionPct(e.target.value)}
                className="w-20 rounded-lg border border-surface-300 px-2 py-1"
              />
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={createEventMutation.isPending}
          className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
        >
          {createEventMutation.isPending
            ? "Publishing Event..."
            : "Create & Publish Event"}
        </button>
      </form>

      {/* Existing Organizer Events List */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-ink-900">
          Your Events ({events.length})
        </h3>
        {events.map((ev) => (
          <div
            key={ev.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="font-bold text-ink-900">{ev.title}</p>
                <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">
                  {ev.status}
                </span>
              </div>
              <p className="text-xs text-ink-500">
                Slug: <span className="font-mono">{ev.slug}</span> • Orders:{" "}
                {ev._count?.orders ?? 0} • Tickets: {ev._count?.tickets ?? 0}
                {ev.gatePin ? ` • Gate PIN: ${ev.gatePin}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => pinMutation.mutate(ev.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-surface-300 px-3 py-1.5 text-xs font-semibold text-ink-800 hover:bg-surface-100"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Gate PIN
              </button>

              {ev.status !== "CANCELLED" && (
                <button
                  type="button"
                  onClick={() =>
                    askConfirm({
                      title: "Cancel Event & Refund Tickets",
                      message: `Cancel "${ev.title}" and process refunds for paid ticket orders?`,
                      variant: "danger",
                      action: () => cancelEventMutation.mutateAsync(ev.id),
                    })
                  }
                  className="rounded-lg bg-danger-600 px-3 py-1.5 text-xs font-semibold text-surface-0 hover:bg-danger-700"
                >
                  Cancel Event
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
