"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  feedbackApi,
  rememberFeedbackSubmission,
  rememberedFeedbackSubmissions,
  type BackendFeedback,
  type FeedbackAdminResponse,
  type SavedFeedbackSubmission,
} from "@/lib/api/services/feedback-api";
import type { FeedbackType } from "@/lib/api/services/feedback-api";
import { Clock3, MessageSquareText, RefreshCw } from "lucide-react";

type FeedbackConversationsProps = {
  feedbackType: FeedbackType;
  latestSubmission: BackendFeedback | null;
};

function withAdminResponse(submission: SavedFeedbackSubmission, response: FeedbackAdminResponse): SavedFeedbackSubmission {
  return {
    ...submission,
    admin_response: response.admin_response,
    status: response.admin_response.trim() ? "archived" : response.status ?? submission.status,
  };
}

export function FeedbackConversations({ feedbackType, latestSubmission }: FeedbackConversationsProps) {
  const [submissions, setSubmissions] = useState<SavedFeedbackSubmission[]>([]);
  const [visibleCount, setVisibleCount] = useState(2);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [refreshError, setRefreshError] = useState("");
  const [refreshErrorId, setRefreshErrorId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const saved = rememberedFeedbackSubmissions(feedbackType);
    setSubmissions(saved);
    void feedbackApi.adminResponseList().then((remote) => {
      if (!active) return;
      const savedById = new Map(saved.map((item) => [item.id, item]));
      const remoteIds = new Set(remote.map((item) => item.id));
      const conversations = [
        ...remote.map((item) => {
          const previous = savedById.get(item.id);
          const adminResponse = item.admin_response || previous?.admin_response || "";
          return {
            ...previous,
            ...item,
            subject: item.subject.startsWith("Feedback #") && previous ? previous.subject : item.subject,
            message: item.message || previous?.message || "",
            admin_response: adminResponse,
            status: adminResponse.trim() ? "archived" as const : item.status,
          };
        }),
        ...saved.filter((item) => !remoteIds.has(item.id)),
      ];
      conversations.forEach((item) => rememberFeedbackSubmission(feedbackType, item));
      setSubmissions(conversations);
    }).catch(() => { /* Saved conversations remain available if the list endpoint is unavailable. */ });
    return () => { active = false; };
  }, [feedbackType]);

  useEffect(() => {
    if (!latestSubmission) return;
    const submission: SavedFeedbackSubmission = {
      id: latestSubmission.id,
      subject: latestSubmission.subject,
      message: latestSubmission.message,
      status: latestSubmission.admin_response?.trim() ? "archived" : latestSubmission.status,
      admin_response: latestSubmission.admin_response,
    };
    rememberFeedbackSubmission(feedbackType, submission);
    setSubmissions((current) => [submission, ...current.filter((item) => item.id !== submission.id)]);
  }, [feedbackType, latestSubmission]);

  useEffect(() => {
    const pending = submissions.filter((item) => !item.admin_response?.trim());
    if (!pending.length) return;
    let active = true;

    const refreshResponses = async () => {
      const results = await Promise.all(pending.map(async (item) => {
        try {
          const response = await feedbackApi.adminResponse(item.id);
          return { id: item.id, response };
        } catch {
          return null;
        }
      }));
      if (!active) return;
      const replies = new Map(results.filter((result): result is NonNullable<typeof result> => result !== null).map(({ id, response }) => [id, response]));
      if (!replies.size) return;
      setSubmissions((current) => {
        let didChange = false;
        const updated = current.map((item) => {
          const response = replies.get(item.id);
          if (!response) return item;
          const updatedItem = withAdminResponse(item, response);
          if (updatedItem.admin_response !== item.admin_response || updatedItem.status !== item.status) {
            rememberFeedbackSubmission(feedbackType, updatedItem);
            didChange = true;
            return updatedItem;
          }
          return item;
        });
        return didChange ? updated : current;
      });
    };

    void refreshResponses();
    const timer = window.setInterval(() => void refreshResponses(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [feedbackType, submissions]);

  const checkResponse = async (item: SavedFeedbackSubmission) => {
    setCheckingId(item.id);
    setRefreshError("");
    try {
      let remote: SavedFeedbackSubmission | undefined;
      try {
        remote = (await feedbackApi.adminResponseList()).find((entry) => entry.id === item.id);
      } catch {
        // Fall back to the per-feedback response endpoint if the list request fails.
      }
      const updated = remote
        ? {
            ...item,
            ...remote,
            subject: remote.subject.startsWith("Feedback #") ? item.subject : remote.subject,
            message: remote.message || item.message,
            status: remote.admin_response?.trim() ? "archived" as const : remote.status,
          }
        : withAdminResponse(item, await feedbackApi.adminResponse(item.id));
      rememberFeedbackSubmission(feedbackType, updated);
      setSubmissions((current) => current.map((entry) => entry.id === item.id ? updated : entry));
    } catch (reason) {
      setRefreshError(reason instanceof Error ? reason.message : "Could not refresh feedback. Please try again.");
      setRefreshErrorId(item.id);
    } finally {
      setCheckingId(null);
    }
  };

  const visibleSubmissions = submissions.slice(0, visibleCount);

  return <section aria-label="Feedback conversations" className="space-y-4">
    <header className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><MessageSquareText className="h-5 w-5" /></span>
      <div><h2 className="text-lg font-semibold text-slate-900">Admin response</h2><p className="text-sm text-slate-500">Your feedback and replies from Rohobot.</p></div>
    </header>
    {!submissions.length && <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="mx-auto flex max-w-md flex-col items-center text-center"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700"><MessageSquareText className="h-6 w-6" /></span><h3 className="mt-3 font-semibold text-slate-900">No feedback yet</h3><p className="mt-1 text-sm leading-6 text-slate-500">After you submit feedback, its status and any admin response will appear here.</p></div></div>}
    {submissions.length > 0 && <div className="scrollbar-hidden max-h-[70vh] space-y-4 overflow-y-auto overscroll-contain pr-1">
    {visibleSubmissions.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
        <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Feedback topic</p><h3 className="mt-0.5 truncate font-semibold text-slate-900">{item.subject}</h3></div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${item.status === "archived" ? "bg-slate-200 text-slate-700" : item.status === "resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}><span className={`h-1.5 w-1.5 rounded-full ${item.status === "archived" ? "bg-slate-500" : item.status === "resolved" ? "bg-emerald-600" : "bg-amber-500"}`} />{item.status}</span>
      </div>
      <div className="space-y-4 bg-gradient-to-b from-white to-slate-50/70 p-5 sm:p-6">
        {item.message && <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-md border border-primary-100 bg-primary-50 p-4 text-sm text-primary-950 shadow-sm"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary-700">Your message</p><p className="whitespace-pre-wrap">{item.message}</p></div>}
        {item.admin_response?.trim() ? <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-sm"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Admin response</p><p className="whitespace-pre-wrap leading-6">{item.admin_response}</p></div> : <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-amber-100 bg-amber-50/70 p-4 text-sm text-slate-700"><p className="flex items-center gap-2 font-medium text-slate-700"><Clock3 className="h-4 w-4 text-amber-700" />Waiting for an admin response</p><p className="mt-1 text-slate-600">We’ll show the reply here when it arrives.</p><Button type="button" size="sm" variant="outline" className="mt-3 bg-white" isLoading={checkingId === item.id} onClick={() => void checkResponse(item)}><RefreshCw className="mr-2 h-4 w-4" />Check now</Button>{refreshError && refreshErrorId === item.id && checkingId === null && <p role="alert" className="mt-2 text-xs text-red-700">{refreshError}</p>}</div>}
      </div>
    </article>)}
    {visibleCount < submissions.length && <div className="flex justify-center py-2"><Button type="button" variant="outline" onClick={() => setVisibleCount((count) => count + 2)}>Show More</Button></div>}
    </div>}
  </section>;
}
