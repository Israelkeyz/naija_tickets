// src/pages/DashboardTabs/EditProfileTab.jsx
// Only append non-empty fields to FormData and trim fullName/phone before submitting.
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Upload } from "lucide-react";
import { apiRequest } from "../../lib/api";
import { getUserInitials } from "../../lib/format";

export default function EditProfileTab({
  user,
  token,
  onProfileUpdated,
  onError,
  askConfirm,
}) {
  const [fullName, setFullName] = useState(user.fullName || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user.avatarUrl || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      const trimmedName = fullName.trim();
      if (trimmedName) {
        formData.append("fullName", trimmedName);
      }
      if (phone.trim()) {
        formData.append("phone", phone.trim());
      }
      if (avatarFile) {
        formData.append("avatar", avatarFile);
      }
      if (newPassword) {
        formData.append("currentPassword", currentPassword);
        formData.append("newPassword", newPassword);
      }
      return apiRequest("/users/me", {
        method: "PATCH",
        token,
        body: formData,
      });
    },
    onSuccess: (data) => {
      setAvatarFile(null);
      setCurrentPassword("");
      setNewPassword("");
      onProfileUpdated(data.user);
    },
    onError: (err) => onError(err.message || "Failed to update profile"),
  });

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      onError("Full name must be at least 2 characters.");
      return;
    }
    if (newPassword && newPassword.length < 8) {
      onError("New password must be at least 8 characters.");
      return;
    }
    askConfirm({
      title: "Save Profile Changes",
      message: "Apply these profile updates and upload your selected photo?",
      variant: "brand",
      action: () => saveMutation.mutateAsync(),
    });
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="max-w-xl space-y-4 rounded-2xl border border-surface-200 bg-surface-0 p-6"
    >
      <h2 className="text-lg font-bold text-ink-900">Edit Profile Details</h2>

      <div className="flex items-center gap-4">
        {avatarPreview ? (
          <img
            src={avatarPreview}
            alt="Profile preview"
            className="h-16 w-16 rounded-full object-cover ring-2 ring-brand-500/30"
          />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 text-base font-bold text-brand-800">
            {getUserInitials(fullName)}
          </span>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-surface-300 bg-surface-50 px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-surface-100">
          <Upload className="h-4 w-4 text-brand-600" />
          <span>{avatarFile ? avatarFile.name : "Upload Profile Photo"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink-700">
          Full Name
        </label>
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink-700">
          Nigerian Phone
        </label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+2348031234567"
          className="mt-1 w-full rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
        />
      </div>

      <div className="border-t border-surface-100 pt-4">
        <p className="text-xs font-semibold text-ink-500">
          Optional Password Change
        </p>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="rounded-xl border border-surface-300 px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-surface-0 hover:bg-brand-700"
      >
        Save Profile
      </button>
    </form>
  );
}
