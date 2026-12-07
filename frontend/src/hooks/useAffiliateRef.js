// hooks/useAffiliateRef.js
// Captures ?ref=CODE from any page URL, stores it in Zustand/localStorage,
// and notifies the backend click tracker once per code per session.
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../lib/api";
import { useAppStore } from "../store/useAppStore";

export function useAffiliateRef() {
  const { search } = useLocation();
  const setAffiliateRef = useAppStore((s) => s.setAffiliateRef);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const refCode = params.get("ref");
    if (!refCode) return;

    const normalized = refCode.trim().toUpperCase();
    setAffiliateRef(normalized);

    const sessionKey = `aff_clicked_${normalized}`;
    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, "1");
      apiRequest(`/affiliates/links/${encodeURIComponent(normalized)}/click`, {
        method: "POST",
      }).catch(() => {});
    }
  }, [search, setAffiliateRef]);
}
