"use client";

import { useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { feedbackApi, type BackendFeedback } from "@/lib/api/services/feedback-api";
import { MessageSquareText, Send } from "lucide-react";

export default function CandidateFeedbackPage() {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submittedFeedback, setSubmittedFeedback] = useState<BackendFeedback | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setIsSubmitting(true); setError(""); setSuccess("");
    try {
      const submitted = await feedbackApi.submit({ feedback_type: "professional", subject: subject.trim(), message: message.trim() });
      setSubmittedFeedback(submitted);
      setSubject(""); setMessage(""); setSuccess("Your feedback was submitted to Rohobot.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not submit feedback."); }
    finally { setIsSubmitting(false); }
  };

  return <DashboardLayout role="candidate"><div className="mx-auto max-w-3xl space-y-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><MessageSquareText className="h-6 w-6 text-primary-700" /> Feedback</h1><p className="mt-1 text-sm text-slate-600">Send feedback about your experience with Rohobot.</p></header>
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <label className="block text-sm font-medium text-slate-700">About<input required maxLength={255} value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
      <label className="block text-sm font-medium text-slate-700">Message<textarea required rows={6} value={message} onChange={(event) => setMessage(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}{success && <p role="status" className="text-sm text-emerald-700">{success}</p>}
      <Button type="submit" isLoading={isSubmitting}><Send className="mr-2 h-4 w-4" />Submit feedback</Button>
    </form>
    {submittedFeedback && <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest submission</p><h2 className="mt-1 font-semibold text-slate-900">{submittedFeedback.subject}</h2></div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium capitalize text-amber-800">{submittedFeedback.status}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{submittedFeedback.message}</p>
      {submittedFeedback.admin_response && <div className="mt-4 rounded-xl bg-primary-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-primary-800">Admin response</p><p className="mt-1 whitespace-pre-wrap text-sm text-primary-950">{submittedFeedback.admin_response}</p></div>}
    </section>}
  </div></DashboardLayout>;
}
