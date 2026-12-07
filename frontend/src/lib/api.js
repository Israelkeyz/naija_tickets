// lib/api.js
// Centralized fetch wrapper talking to the Node.js backend, attaching Bearer tokens,
// and returning normalized API payloads or throwing clean error objects.
// [update] Handles both JSON payloads and multipart/form-data file uploads seamlessly.
// const API_BASE_URL =
//   import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";

// export async function apiRequest(
//   endpoint,
//   { method = "GET", body, token, params } = {},
// ) {
//   const url = new URL(`${API_BASE_URL}${endpoint}`);

//   if (params && typeof params === "object") {
//     Object.entries(params).forEach(([key, value]) => {
//       if (value !== undefined && value !== null && value !== "") {
//         url.searchParams.set(key, String(value));
//       }
//     });
//   }

//   const isFormData =
//     typeof FormData !== "undefined" && body instanceof FormData;
//   const headers = {};

//   if (!isFormData && body !== undefined) {
//     headers["Content-Type"] = "application/json";
//   }
//   // const headers = {
//   //   "Content-Type": "application/json",
//   // };

//   if (token) headers.Authorization = `Bearer ${token}`;

//   const response = await fetch(url.toString(), {
//     method,
//     headers,
//     body:
//       body !== undefined
//         ? isFormData
//           ? body
//           : JSON.stringify(body)
//         : undefined,
//   });

//   const payload = await response.json().catch(() => ({
//     success: false,
//     message: "Unexpected server response",
//   }));

//   if (!response.ok || payload.success === false) {
//     const error = new Error(payload.message || "Request failed");
//     error.status = response.status;
//     error.code = payload.error?.code || "API_ERROR";
//     error.details = payload.error?.details || null;
//     throw error;
//   }

//   return payload.data;
// }

// src/lib/api.js
import { useAppStore } from "../store/useAppStore";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";

let refreshPromise = null;

async function refreshAccessTokenOnce() {
  const { refreshToken, setTokens, logout } = useAppStore.getState();
  if (!refreshToken) {
    logout();
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });

        const payload = await res.json().catch(() => ({}));
        const nextTokens = payload?.data?.tokens || payload?.tokens;

        if (!res.ok || !nextTokens?.accessToken) {
          logout();
          return null;
        }

        setTokens({
          accessToken: nextTokens.accessToken,
          refreshToken: nextTokens.refreshToken || refreshToken,
        });

        return nextTokens.accessToken;
      } catch {
        logout();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest(
  path,
  { method = "GET", body, token, params, skipAuthRefresh = false } = {},
) {
  const url = new URL(
    path.startsWith("http") ? path : `${API_BASE_URL}${path}`,
  );

  if (params && typeof params === "object") {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const executeFetch = async (bearerToken) => {
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;
    const headers = {};

    if (!isFormData && body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }

    return fetch(url.toString(), {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    });
  };

  const storeToken = useAppStore.getState().accessToken;
  const activeToken = token !== undefined ? token : storeToken;
  const isUserSessionRequest =
    Boolean(activeToken) && (!token || token === storeToken);

  let response = await executeFetch(activeToken);

  // If user access token expired (401), rotate via /auth/refresh and retry once
  if (
    response.status === 401 &&
    isUserSessionRequest &&
    !skipAuthRefresh &&
    !path.includes("/auth/refresh") &&
    !path.includes("/auth/login")
  ) {
    const freshAccessToken = await refreshAccessTokenOnce();
    if (freshAccessToken) {
      response = await executeFetch(freshAccessToken);
    }
  }

  const json = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      json?.message || `Request failed with status ${response.status}`,
    );
    err.status = response.status;
    err.code = json?.code || "API_ERROR";
    err.errors = json?.errors;
    throw err;
  }

  return json?.data !== undefined ? json.data : json;
}
