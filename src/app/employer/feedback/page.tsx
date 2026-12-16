"use client";

import { useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { FeedbackConversations } from "@/components/feedback/FeedbackConversations";
import { feedbackApi, type BackendFeedback } from "@/lib/api/services/feedback-api";
import { ArrowLeft, MessageSquareText, Send } from "lucide-react";

export default function EmployerFeedbackPage() {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submittedFeedback, setSubmittedFeedback] = useState<BackendFeedback | null>(null);
  const [showResponses, setShowResponses] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();
    if (!cleanSubject || !cleanMessage) {
      setError("Please enter both an About topic and a message.");
      setSuccess("");
      return;
    }
    setIsSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const submitted = await feedbackApi.submit({
        feedback_type: "organization",
        subject: cleanSubject,
        message: cleanMessage,
      });
      setSubmittedFeedback(submitted);
      setSubject("");
      setMessage("");
      setSuccess("Your feedback was sent to the Rohobot admin team.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit feedback.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout role="employer">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <MessageSquareText className="h-6 w-6 text-primary-700" /> Feedback
            </h1>
            <p className="mt-1 text-sm text-slate-600">Send feedback about your experience to the Rohobot admin team.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => setShowResponses((visible) => !visible)}>
            {showResponses ? <><ArrowLeft className="mr-2 h-4 w-4" />Write feedback</> : <><MessageSquareText className="mr-2 h-4 w-4" />Admin response</>}
          </Button>
        </header>

        {!showResponses && <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <label className="block text-sm font-medium text-slate-700">
            About
            <input required maxLength={255} value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Message
            <textarea required rows={6} value={message} onChange={(event) => setMessage(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="text-sm text-emerald-700">{success}</p>}
          <Button type="submit" isLoading={isSubmitting}><Send className="mr-2 h-4 w-4" />Send feedback</Button>
        </form>}

        {showResponses && <FeedbackConversations feedbackType="organization" latestSubmission={submittedFeedback} />}
      </div>
    </DashboardLayout>
  );
}
