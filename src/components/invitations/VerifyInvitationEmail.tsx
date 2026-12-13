"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleX, HeartPulse, LoaderCircle } from "lucide-react";
import { invitationService } from "@/lib/api/services/invitation";

type VerificationState = "loading" | "success" | "error";

export function VerifyInvitationEmail({ initialToken = "" }: { initialToken?: string }) {
  const token = initialToken.trim();
  const requestedToken = useRef("");
  const [state, setState] = useState<VerificationState>(token ? "loading" : "error");
  const [message, setMessage] = useState(token ? "Verifying your email address…" : "This verification link is missing its token.");

  useEffect(() => {
    if (!token || requestedToken.current === token) return;
    requestedToken.current = token;
    setState("loading");
    setMessage("Verifying your email address…");

    void invitationService.verifyEmail(token)
      .then((result) => {
        setState("success");
        setMessage(result.message || "Your email address has been verified.");
      })
      .catch((error: unknown) => {
        setState("error");
        setMessage(error instanceof Error ? error.message : "This verification link could not be confirmed. It may have expired or already been used.");
      });
  }, [token]);

  const Icon = state === "success" ? CheckCircle2 : state === "error" ? CircleX : LoaderCircle;

  return (
    <main className="flex min-h-screen flex-col bg-[var(--color-background)]">
      <div className="brand-ribbon h-1.5 w-full" aria-hidden="true" />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5" aria-label="Rohobot">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-700 text-white"><HeartPulse className="h-5 w-5" /></span>
            <span className="text-lg font-bold text-primary-900">Rohobot</span>
          </div>
        </div>
      </header>

      <section className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-lg sm:p-10">
          <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${state === "error" ? "bg-red-50 text-red-600" : "bg-primary-50 text-primary-700"}`}>
            <Icon className={`h-7 w-7 ${state === "loading" ? "animate-spin" : ""}`} aria-hidden="true" />
          </div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-primary-700">Email verification</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {state === "success" ? "Email verified" : state === "error" ? "Verification unsuccessful" : "Verifying your email"}
          </h1>
          <p role={state === "error" ? "alert" : "status"} className={`mt-3 text-sm leading-6 ${state === "error" ? "text-red-700" : "text-slate-600"}`}>
            {message}
          </p>
        </div>
      </section>
    </main>
  );
}
