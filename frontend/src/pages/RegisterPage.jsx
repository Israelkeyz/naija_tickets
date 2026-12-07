// src/pages/RegisterPage.jsx
// Registers a new user via POST /auth/register and opens /dashboard.
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { useAppStore } from "../store/useAppStore";

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAppStore((s) => s.setAuth);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [joinAsAffiliate, setJoinAsAffiliate] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const registerMutation = useMutation({
    mutationFn: () =>
      apiRequest("/auth/register", {
        method: "POST",
        body: {
          fullName,
          email,
          phone: phone || undefined,
          password,
          joinAsAffiliate,
        },
      }),
    onSuccess: (data) => {
      setAuth({ user: data.user, tokens: data.tokens });
      navigate("/dashboard");
    },
    onError: (err) => {
      setErrorMsg(err.message || "Registration failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    registerMutation.mutate();
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-surface-200 bg-surface-0 p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-extrabold text-ink-900">Create Account</h1>
        <p className="mt-1 text-sm text-ink-500">
          Keep your tickets in one place, organize events, or earn affiliate
          commissions.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-xl bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Amina Bello"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amina@example.com"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Nigerian Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08031234567"
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700">
              Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-ink-700">
            <input
              type="checkbox"
              checked={joinAsAffiliate}
              onChange={(e) => setJoinAsAffiliate(e.target.checked)}
              className="h-4 w-4 rounded border-surface-300 text-brand-600"
            />
            Also enable Affiliate / Promoter access right away
          </label>

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-surface-0 hover:bg-brand-700 disabled:opacity-50"
          >
            {registerMutation.isPending
              ? "Creating Account..."
              : "Create Account"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-ink-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
