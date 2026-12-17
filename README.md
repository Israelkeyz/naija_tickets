# NaijaTickets

**Full-stack event ticketing, affiliate marketing, escrow payout, and offline-capable gate check-in platform built for the Nigerian live-events market.**

NaijaTickets handles the complete event lifecycle—from multi-tier ticket publishing (singles, couples passes, VIP tables, royal cabanas, free RSVPs) and concurrency-safe Paystack checkouts, to PIN-authenticated usher gate scanning and automated Kobo-precision organizer/affiliate settlements.

---

## Overview & Problem Solved

Event organizers in Nigeria routinely juggle WhatsApp flyers, manual bank transfers, spreadsheets for VIP tables, and unreliable venue internet at the gate. NaijaTickets replaces that fragmented workflow with a single platform tailored to local realities (`+234` phone normalization, Kobo integer math, statutory ₦50 stamp duty rules, and guest checkout with no forced sign-up).

### Who Each User Role Serves

| Role                   | What They Do on NaijaTickets                                                                                                                                                                                                                               |
| :--------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Attendees & Guests** | Discover events by Nigerian state/city/category, buy multiple ticket tiers with or without an account, pay via Paystack, and receive email/wallet QR passes plus short alphanumeric codes (`NG-XXXX-XX`).                                                  |
| **Affiliates**         | Browse commission-enabled events, generate unique referral links (`?ref=CODE`), track clicks and escrowed commissions, and request bank payouts once events end.                                                                                           |
| **Event Organizers**   | Upload event flyers to Cloudinary, build custom ticket tiers from presets, submit KYC/NUBAN bank details, generate 6-digit Gate PINs, track escrow vs. available balances, request payouts, or cancel events with logged refunds.                          |
| **Gate Ushers**        | Unlock a single event with a scoped 18-hour Gate PIN token (no full account needed), download the ticket manifest for offline resilience, look up QR/manual codes, admit partial or full guest counts on group/table passes, and batch-sync offline scans. |
| **Super Admins**       | Configure global platform fee %, payout minimums, escrow hold hours, and pre-event withdrawal caps; verify/reject organizer KYC; moderate user roles/status; process payouts; and review `AuditLog` trails.                                                |

---

## Core Features & Architecture

```text
naija_tickets/
├── backend/                     # Node.js (ESM) + Express + Prisma ORM API (/api/v1)
│   ├── config/                  # db.js (Prisma singleton), env.js, cloudinary.js
│   ├── controllers/             # Domain logic (auth, users, events, orders, organizers, affiliates, gate, admin, webhooks)
│   ├── middlewares/             # auth, optionalAuth, role, gateAuth, upload (Multer), responseHelpers, errorHandler
│   ├── routes/                  # Domain routers mounted in routes/index.js
│   ├── utils/                   # jwt, phone (+234), ticketCode, payoutMath, affiliateEarnings, brevoEmail, cloudinaryUpload
│   ├── prisma/                  # schema.prisma, seed.js, and 5 structured SQL migrations
│   └── server.js                # Helmet, CORS, raw-body capture for Paystack HMAC, rate limiters, /api/v1 mount
└── frontend/                    # React + Vite SPA
    └── src/
        ├── components/          # CheckoutModal, EventCard, Navbar, ConfirmModal, DashboardSidebar, UserDetailModal
        ├── hooks/               # useAffiliateRef (captures & persists ?ref=CODE)
        ├── lib/                 # api.js (auto refresh-token rotation + retry), format.js (₦ / dates)
        ├── pages/               # Home, Events, EventDetails, Affiliates, Login/Register, OrderVerify, OrderTickets, GateCheckin
        │   └── DashboardTabs/   # MyTicketsTab, EditProfileTab, AffiliatesTab, OrganizerTab, AdminUsersTab, PlatformSettingsTab
        └── store/               # useAppStore.js (Zustand + persist for user, accessToken, refreshToken, affiliateRef)
```

### How Frontend & Backend Fit Together

1. **Uniform API Contract:** Every Express response uses `responseHelpers.js` (`res.ok` / `res.created`) returning `{ success, message, data }`, while `errorHandler.js` normalizes Zod validation errors, Prisma constraint errors, and custom `AppError` exceptions.
2. **Checkout & Payment Webhooks:**
   - `CheckoutModal` submits `POST /api/v1/orders/checkout` with optional Bearer auth (guest checkout supported) and any captured `affiliateCode`.
   - The backend reserves stock for 12 minutes, computes platform/affiliate/organizer splits in Kobo, and returns a Paystack `authorization_url` (or issues tickets immediately for `₦0` RSVPs).
   - Both the redirect callback (`GET /api/v1/orders/:orderRef/verify`) and Paystack webhook (`POST /api/v1/webhooks/paystack`, verified via HMAC-SHA512 over raw body) idempotently transition `PENDING` → `PAID`, issue `Ticket` rows, record `AffiliateEarning`, and send passes via Brevo.
3. **Ticket Codes & Gate Check-In:**
   - Paid orders generate human-readable codes (`NG-XXXX-XX`) paired with signed QR payloads (`NT1.<ticketId>.<code>.<sig>`).
   - Ushers unlock `/gate` via `POST /api/v1/gate/auth`, load the manifest (`GET /api/v1/gate/manifest`), inspect remaining capacity (`POST /api/v1/gate/lookup`), and commit single or offline-queued batch admissions (`POST /api/v1/gate/sync`).
4. **Escrow, Payouts & Affiliates:**
   - Unverified organizers face a configurable post-event escrow hold (default `24h`). Verified organizers can withdraw up to `verifiedPreEventCapPct` (default `70%`) pre-event.
   - Affiliate commissions stay in `PENDING_EVENT` until `event.endTime` passes, then auto-promote to `AVAILABLE` when the affiliate dashboard loads.

---

## Tech Stack

### Frontend

- **Core:** React, Vite, React Router
- **State & Data Fetching:** Zustand (with `persist` middleware for auth tokens & referral codes), TanStack Query
- **UI & Icons:** Tailwind CSS, Lucide React

### Backend

- **Core:** Node.js (ES Modules), Express
- **Database & ORM:** PostgreSQL, Prisma ORM (`prisma-client-js`) with versioned SQL migrations
- **Auth & Security:** JWT (separate Access, Refresh with `tokenVersion` revocation, and 18h Usher Gate tokens), Role-Based Access Control (RBAC), Helmet, CORS, rate limiting, Zod validation
- **Integrations:** Paystack (checkout initialization, verify & HMAC-SHA512 webhooks), Cloudinary (flyer banners, avatars & KYC documents via Multer), Brevo SMTP (transactional ticket & notification emails)

---

## Database & Migration Progression

The PostgreSQL schema (`backend/prisma/schema.prisma`) consists of **12 models** and evolved across **5 structured SQL migrations**, paired with `backend/prisma/seed.js` for bootstrapping default `PlatformSettings` and the initial Super Admin account:

1. **`20261125141522_init_phase_1`** — Core identity and governance: `User`, `OrganizerProfile` (KYC + bank details), singleton `PlatformSettings` (5% fee default, payout minimums, escrow rules), and `AuditLog`.
2. **`20261126002509_add_events_tiers_orders_tickets_phase2`** — Ticketing engine: `Event`, `TicketTier` (singles, couples, tables, cabanas, free passes), `Order` (nullable `userId` for guest checkout), `Ticket`, and `AffiliateEarning`.
3. **`20261126184953_add_gate_checkin_logs_phase3`** — Gate auditability: `GateCheckinLog` recording every QR/manual scan, usher name, admitted quantity, outcome, and offline `scannedAt` vs `syncedAt` timestamps.
4. **`20261126231641_add_payouts_and_refund_logs_phase4`** — Settlement & cancellation ledger: `Payout` (organizer disbursements with transfer fee & stamp duty columns) and `RefundLog`.
5. **`20261128004826_add_affiliate_links_and_payouts`** — Affiliate marketing engine: `AffiliateLink` (unique `(affiliateId, eventId)` referral codes + click tracking) and `AffiliatePayout`.

---

## Local Setup Guide

### Prerequisites

- Node.js (v18+ recommended)
- PostgreSQL database (local or hosted e.g. Neon/Supabase/Render)
- Optional keys for full integration: Paystack test secret key, Cloudinary credentials, Brevo SMTP credentials

### 1. Clone & Configure Backend

```bash
cd naija_tickets/backend
npm install
```

Create a `.env` file in `naija_tickets/backend/` with your local configuration:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DATABASE_URL=postgresql://username:password@localhost:5432/naija_tickets?schema=public

JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
JWT_ACCESS_EXPIRES_IN=30m
JWT_REFRESH_EXPIRES_IN=7d


QR_SIGNING_SECRET=...

CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...


BREVO_API_KEY=....
BREVO_SENDER_EMAIL=...
BREVO_SENDER_NAME=...

PAYSTACK_SECRET_KEY=sk_test_....
PAYSTACK_WEBHOOK_SECRET=....

SUPER_ADMIN_EMAIL=....
SUPER_ADMIN_PASSWORD=....
```

### 2. Generate Prisma Client, Run Migrations & Seed

```bash
npx prisma generate
npx prisma migrate deploy
node prisma/seed.js
```

### 3. Start Backend Server

```bash
npm run dev
# API available at http://localhost:5000/api/v1
# Health check:  http://localhost:5000/api/v1/health
```

### 4. Configure & Start Frontend Dev Server

```bash
cd ../frontend
npm install
```

Create a `.env` file in `naija_tickets/frontend/`:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_ENVIRONMENT=development
```

Run the Vite dev server:

```bash
npm run dev
# Frontend available at http://localhost:5173
```

---

## App Screenshots

### 1. Event Discovery & Ticket Tiers

![Events and Ticket Tiers](docs/screenshots/01-events-and-tiers.png)

### 2. Checkout & Order Flow

![Checkout and Order Flow](docs/screenshots/02-checkout-and-order.png)

### 3. Admin Views

![Admin Dashboard](docs/screenshots/03-admin-dashboard.png)

### 4. Organizer Tab

![Organizer Tab](docs/screenshots/04-organizer-tab-flow.gif)

### 5. Gate Check-In

![Gate Check-In Flow](docs/screenshots/05-gate-checkin.png)

### 6. Affiliate Dashboard

![Affiliate Dashboard Tab](docs/screenshots/06-affiliate-dashboard.png)

### 7. Attendee Tickets

![Attendee Tickets](docs/screenshots/07-attendee-tickets.png)

---

## Engineering Highlights & Challenges Solved

### 1. Concurrency-Safe Ticket Reservations & Idempotent Webhook Fulfillment

- **Problem:** High-demand concert tiers can be oversold during concurrent checkouts, and buyers may trigger both the Paystack redirect callback and the asynchronous webhook for the same payment.
- **Solution:** `createCheckoutOrder` wraps inventory checks in a Prisma `$transaction` using PostgreSQL row-level locking (`SELECT ... FROM ticket_tiers WHERE id = ... FOR UPDATE`), reserving stock for 12 minutes (`reservedQuantity`). Payment completion (`verify` and `POST /api/v1/webhooks/paystack`) checks the current order state idempotently, verifies Paystack's HMAC-SHA512 signature against the raw request body, and uses `upsert` on the unique `orderId` constraint in `affiliate_earnings` so duplicate callbacks never double-issue tickets or double-credit commissions.

### 2. Scoped Auth Separation & Offline-Capable Group Gate Check-In

- **Problem:** Ushers need fast gate scanning with poor venue connectivity—without holding organizer account credentials—and table/cabana passes admit multiple guests who may arrive separately.
- **Solution:** Gate routes (`/api/v1/gate/*`) use a dedicated `gateAuthMiddleware` that verifies 18-hour scoped `usher_gate` JWTs issued via 6-digit event PINs (`signUsherToken`), completely isolated from user `authMiddleware` and `roleMiddleware`. Group tickets track `checkedInCount` vs `admitsCount` for partial admissions, and `POST /api/v1/gate/sync` processes queued offline scans with `clientScanId` and writes immutable `GateCheckinLog` audit entries.

### 3. Kobo Integer Precision, Escrow Math & Automatic Token Rotation

- **Problem:** Floating-point arithmetic introduces rounding drift on percentage splits (platform fee, affiliate commission, organizer net) and bank disbursement fees; short-lived access tokens also disrupt multi-step dashboard workflows if not refreshed transparently.
- **Solution:** All monetary fields are stored as PostgreSQL `BIGINT` in Kobo (`₦1 = 100 kobo`), and `utils/payoutMath.js` cleanly applies transfer fees and Nigeria's statutory ₦50 (`5,000 kobo`) stamp duty on transfers ≥ ₦10,000. On the frontend, `src/lib/api.js` intercepts `401` responses with a shared in-flight refresh promise (`POST /api/v1/auth/refresh`), rotates tokens in Zustand, and retries the original request seamlessly—while `tokenVersion` checks on the backend allow instant session revocation on password change or account suspension.
