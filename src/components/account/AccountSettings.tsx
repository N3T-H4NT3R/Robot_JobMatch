"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FieldErrors, FormErrors } from "@/components/forms/ApiErrors";
import { normalizeApiErrors, type NormalizedApiErrors } from "@/lib/api/errors";
import { userService, UserApiError } from "@/lib/api/services/user";

const EMPTY_ERRORS: NormalizedApiErrors = { fieldErrors: {}, formErrors: [] };
type BasicProfile = {
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  email_address?: string;
  phone_number?: string;
};

function basicProfileFrom(payload: unknown): BasicProfile {
  if (!payload || typeof payload !== "object") return {};
  const value = payload as Record<string, unknown>;
  const hasProfileFields = ["first_name", "middle_name", "last_name", "email_address", "phone_number"]
    .some((field) => field in value);
  if (hasProfileFields) return value as BasicProfile;

  // The user API has returned profile fields under different wrappers over time.
  for (const key of ["data", "account", "profile", "user", "details"]) {
    const nested = value[key];
    if (nested && typeof nested === "object") {
      const profile = basicProfileFrom(nested);
      if (Object.keys(profile).length) return profile;
    }
  }
  return {};
}

export function AccountSettings() {
  const [profile, setProfile] = useState({ first_name: "", middle_name: "", last_name: "", phone_number: "" });
  const [email, setEmail] = useState("");
  const [view, setView] = useState<"profile" | "password">("profile");
  const [password, setPassword] = useState({ current_password: "", password_1: "", password_2: "" });
  const [profileErrors, setProfileErrors] = useState(EMPTY_ERRORS);
  const [passwordErrors, setPasswordErrors] = useState(EMPTY_ERRORS);
  const [profileBusy, setProfileBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const [profilePayload, accountResponse] = await Promise.all([
          userService.getProfile().catch(() => null),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);
        if (!accountResponse.ok) throw new Error("Could not load account profile.");
        const { account } = (await accountResponse.json()) as {
          account?: { name?: string; email?: string; phone?: string };
        };
        if (!active || !account) return;

        const basicProfile = basicProfileFrom(profilePayload);
        const nameParts = (account.name ?? "").trim().split(/\s+/).filter(Boolean);
        setProfile({
          first_name: basicProfile.first_name ?? nameParts[0] ?? "",
          middle_name: basicProfile.middle_name ?? (nameParts.length > 2 ? nameParts.slice(1, -1).join(" ") : ""),
          last_name: basicProfile.last_name ?? (nameParts.length > 1 ? nameParts.at(-1) ?? "" : ""),
          phone_number: basicProfile.phone_number ?? account.phone ?? "",
        });
        setEmail(basicProfile.email_address ?? account.email ?? "");
      } catch (error: unknown) {
        if (active) setProfileNotice(error instanceof Error ? error.message : "Could not load account profile.");
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, []);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileErrors(EMPTY_ERRORS);
    setProfileNotice("");
    try {
      const submittedProfile = {
        first_name: profile.first_name.trim(),
        middle_name: profile.middle_name.trim(),
        last_name: profile.last_name.trim(),
        phone_number: profile.phone_number.trim(),
      };
      const result = await userService.changeProfile(submittedProfile);
      const savedProfile = basicProfileFrom(result);
      const updatedProfile = {
        first_name: savedProfile.first_name ?? submittedProfile.first_name,
        middle_name: savedProfile.middle_name ?? submittedProfile.middle_name,
        last_name: savedProfile.last_name ?? submittedProfile.last_name,
        phone_number: savedProfile.phone_number ?? submittedProfile.phone_number,
      };
      setProfile(updatedProfile);
      window.dispatchEvent(new CustomEvent("rohobot:profile-updated", { detail: updatedProfile }));
      setProfileNotice("Account profile updated.");
    } catch (error) {
      setProfileErrors(error instanceof UserApiError ? error.errors : normalizeApiErrors({ non_field_errors: [error instanceof Error ? error.message : "Could not update profile."] }));
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordBusy(true);
    setPasswordErrors(EMPTY_ERRORS);
    setPasswordNotice("");
    try {
      await userService.changePassword(password);
      setPassword({ current_password: "", password_1: "", password_2: "" });
      setPasswordNotice("Password changed. You can continue using this session.");
    } catch (error) {
      setPasswordErrors(error instanceof UserApiError ? error.errors : normalizeApiErrors({ non_field_errors: [error instanceof Error ? error.message : "Could not change password."] }));
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Account settings</h2>
        <p className="mt-1 text-sm text-slate-600">Review and update the name and phone number associated with your account.</p>
      </div>
      {view === "profile" ? (
      <form onSubmit={saveProfile} className="space-y-4">
        <h3 className="font-semibold text-slate-800">Basic account profile</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["first_name", "middle_name", "last_name", "phone_number"] as const).map((field) => (
            <label key={field} className="block text-sm font-medium text-slate-700">
              {field === "first_name" ? "First name" : field === "middle_name" ? "Middle name" : field === "last_name" ? "Last name" : "Phone number"}
              <input required={field !== "middle_name"} maxLength={field === "phone_number" ? 10 : 20} type="text" value={profile[field]} onChange={(event) => setProfile((current) => ({ ...current, [field]: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
              <FieldErrors errors={profileErrors} field={field} />
            </label>
          ))}
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Email address
          <input disabled value={email} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600 disabled:cursor-not-allowed" />
        </label>
        <FormErrors errors={profileErrors} />
        {profileNotice && <p role="status" className="text-sm text-emerald-700">{profileNotice}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" isLoading={profileBusy} disabled={profileBusy}>Save account profile</Button>
          <Button type="button" variant="outline" onClick={() => setView("password")}>Change password</Button>
        </div>
      </form>
      ) : (
      <form onSubmit={changePassword} className="space-y-4">
        <h3 className="font-semibold text-slate-800">Change password</h3>
        {(["current_password", "password_1", "password_2"] as const).map((field) => (
          <label key={field} className="block text-sm font-medium text-slate-700">
            {field === "current_password" ? "Current password" : field === "password_1" ? "New password" : "Confirm new password"}
            <input required type="password" autoComplete={field === "current_password" ? "current-password" : "new-password"} value={password[field]} onChange={(event) => setPassword((current) => ({ ...current, [field]: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
            <FieldErrors errors={passwordErrors} field={field} />
          </label>
        ))}
        <FormErrors errors={passwordErrors} />
        {passwordNotice && <p role="status" className="text-sm text-emerald-700">{passwordNotice}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" isLoading={passwordBusy} disabled={passwordBusy}>Change password</Button>
          <Button type="button" variant="outline" onClick={() => setView("profile")}>Back to account profile</Button>
        </div>
      </form>
      )}
    </section>
  );
}
