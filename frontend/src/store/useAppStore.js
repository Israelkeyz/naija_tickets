// store/useAppStore.js
// Zustand client state store for authenticated user/tokens, checkout cart items,
// and active affiliate referral tracking.
// import { create } from "zustand";
// import { persist } from "zustand/middleware";

// export const useAppStore = create(
//   persist(
//     (set, get) => ({
//       // Auth session
//       user: null,
//       accessToken: null,
//       refreshToken: null,

//       setAuthSession: ({ user, tokens }) =>
//         set({
//           user,
//           accessToken: tokens?.accessToken || get().accessToken,
//           refreshToken: tokens?.refreshToken || get().refreshToken,
//         }),

//       updateUserProfile: (updatedUser) =>
//         set((state) => ({
//           user: state.user ? { ...state.user, ...updatedUser } : updatedUser,
//         })),

//       clearAuthSession: () =>
//         set({
//           user: null,
//           accessToken: null,
//           refreshToken: null,
//         }),

//       // Checkout cart state: map of ticketTierId -> { tier, quantity }
//       cartItems: {},
//       // this has the shape
//       // {
//       // tier: { id, name, priceKobo, maxPerOrder, admitsCount, ... },
//       // quantity: 2
//       //  }
//       cartEventId: null,

//       setTierQuantity: (eventId, tier, quantity) =>
//         set((state) => {
//           // Reset cart if switching to a different event
//           const baseItems =
//             state.cartEventId === eventId ? { ...state.cartItems } : {};
//           if (quantity <= 0) {
//             delete baseItems[tier.id];
//           } else {
//             const cappedQty = Math.min(quantity, tier.maxPerOrder || 10);
//             baseItems[tier.id] = { tier, quantity: cappedQty };
//           }
//           return {
//             cartEventId: eventId,
//             cartItems: baseItems,
//           };
//         }),

//       clearCart: () => set({ cartItems: {}, cartEventId: null }),

//       // Affiliate referral code captured from ?ref=CODE
//       affiliateRef: null,
//       setAffiliateRef: (code) =>
//         set({ affiliateRef: code ? code.trim().toUpperCase() : null }),
//     }),
//     {
//       name: "naija_tickets_app_state",
//       partialize: (state) => ({
//         user: state.user,
//         accessToken: state.accessToken,
//         refreshToken: state.refreshToken,
//         affiliateRef: state.affiliateRef,
//       }),
//     },
//   ),
// );

// [UPDATE]

// src/store/useAppStore.js
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAppStore = create(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      affiliateRef: null,
      cart: [],

      setAuth: ({ user, accessToken, refreshToken, tokens }) =>
        set((state) => ({
          user: user ?? state.user,
          accessToken: accessToken ?? tokens?.accessToken ?? state.accessToken,
          refreshToken:
            refreshToken ?? tokens?.refreshToken ?? state.refreshToken,
        })),

      updateUserProfile: (updatedUser) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updatedUser } : updatedUser,
        })),

      setTokens: ({ accessToken, refreshToken }) =>
        set((state) => ({
          accessToken: accessToken ?? state.accessToken,
          refreshToken: refreshToken ?? state.refreshToken,
        })),

      setUser: (user) => set({ user }),

      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
        }),

      setAffiliateRef: (code) =>
        set({ affiliateRef: code ? String(code).trim().toUpperCase() : null }),

      clearCart: () => set({ cart: [] }),
    }),
    {
      name: "naija_tickets_app_store_v1",
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        affiliateRef: state.affiliateRef,
      }),
    },
  ),
);
