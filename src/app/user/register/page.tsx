"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HeartPulse, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FieldErrors, FormErrors } from "@/components/forms/ApiErrors";
import { normalizeApiErrors, type NormalizedApiErrors } from "@/lib/api/errors";
import { userService, UserApiError } from "@/lib/api/services/user";

function CandidateRegistrationForm() {
  const searchParams = useSearchParams();
  // Invitation URLs may include a trailing slash inside the query value; the API
  // field is a UUID, so remove URL-style trailing slashes before submitting.
  const invitationLink = (searchParams.get("invitation-link") ?? "").trim().replace(/\/+$/, "");
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<NormalizedApiErrors>({ fieldErrors: {}, formErrors: [] });
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setEmailAlreadyExists(false);
    setFieldErrors({ fieldErrors: {}, formErrors: [] });
    if (!invitationLink) {
      setErrorMessage("This registration page needs a valid invitation link.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("The passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await userService.register({
        first_name: firstName.trim(),
        middle_name: middleName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        password,
        password2: confirmPassword,
        invitation_link: invitationLink,
      });
      router.replace("/login?role=candidate");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Registration failed. Try again.";
      const duplicateEmail = /email address.*(already exists|already registered)|email.*already exists/i.test(message);
      setEmailAlreadyExists(duplicateEmail);
      setErrorMessage(duplicateEmail
        ? "An account already exists for the email address attached to this invitation. Sign in, or reset the password if you can’t access the account."
        : message);
      setFieldErrors(duplicateEmail
        ? { fieldErrors: {}, formErrors: [] }
        : error instanceof UserApiError ? error.errors : normalizeApiErrors({ non_field_errors: [message] }));
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--color-background)]">
      <div className="brand-ribbon h-1.5 w-full" aria-hidden="true" />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Rohobot home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-700 text-white"><HeartPulse className="h-5 w-5" /></span>
            <span className="text-lg font-bold text-primary-900">Rohobot</span>
          </Link>
          <Link href="/login?role=candidate" className="ml-auto text-sm font-semibold text-primary-700 hover:underline">Sign in</Link>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserRound className="h-6 w-6" /></div>
          <h1 className="mt-4 text-3xl font-bold text-slate-900">Create your candidate account</h1>
          <p className="mt-2 text-sm text-slate-600">Complete your details to accept the invitation and join Rohobot.</p>
        </div>

        {!invitationLink && <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">The invitation link is missing. Open the registration page from your invitation.</p>}
        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <section className="space-y-4">
            <h2 className="border-b border-slate-100 pb-3 font-semibold text-slate-900">Candidate details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                First name
                <input required maxLength={20} autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
                <FieldErrors errors={fieldErrors} field="first_name" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Middle name
                <input required maxLength={20} autoComplete="additional-name" value={middleName} onChange={(event) => setMiddleName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
                <FieldErrors errors={fieldErrors} field="middle_name" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Last name
                <input required maxLength={20} autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
                <FieldErrors errors={fieldErrors} field="last_name" />
              </label>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="border-b border-slate-100 pb-3 font-semibold text-slate-900">Candidate account</h2>
            <label className="block text-sm font-medium text-slate-700">
              Phone number
              <input required type="tel" maxLength={10} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
              <FieldErrors errors={fieldErrors} field="phone_number" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Password
                <input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
                <FieldErrors errors={fieldErrors} field="password" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Confirm password
                <input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
                <FieldErrors errors={fieldErrors} field="password2" />
              </label>
            </div>
          </section>

          <FormErrors errors={fieldErrors} />
          {errorMessage && fieldErrors.formErrors.length === 0 && <p role="alert" className="text-sm text-red-700">{errorMessage}</p>}
          {emailAlreadyExists && <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <Link href="/login?role=candidate" className="text-primary-700 hover:underline">Sign in</Link>
            <Link href="/forgot-password" className="text-primary-700 hover:underline">Reset password</Link>
          </div>}
          <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={isSubmitting || !invitationLink}>
            Create candidate account
          </Button>
        </form>
      </section>
    </main>
  );
}

export default function CandidateRegistrationPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[var(--color-background)]" />}><CandidateRegistrationForm /></Suspense>;
}
