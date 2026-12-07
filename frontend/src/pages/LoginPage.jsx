// src/pages/LoginPage.jsx
// Authenticates user via POST /auth/login and stores session in Zustand.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { useAppStore } from "../store/useAppStore";

export default function LoginPage() {
  const navigate = useNavigate();
  // const setAuthSession = useAppStore((s) => s.setAuthSession);
  const setAuth = useAppStore((s) => s.setAuth);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loginMutation = useMutation({
    mutationFn: () =>
      apiRequest("/auth/login", {
        method: "POST",
        body: { email, password },
      }),
    onSuccess: (data) => {
      setAuth({ user: data.user, tokens: data.tokens });
      navigate("/dashboard");
    },
    onError: (err) => {
      setErrorMsg(err.message || "Sign in failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    loginMutation.mutate();
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
      <div className="rounded-2xl border border-surface-200 bg-surface-0 p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-extrabold text-ink-900">Sign In</h1>
        <p className="mt-1 text-sm text-ink-500">
          Access your tickets, profile, organizer events, or affiliate links.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-xl bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
          >
            {loginMutation.isPending ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-ink-600">
          New here?{" "}
          <Link
            to="/register"
            className="font-semibold text-brand-700 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
