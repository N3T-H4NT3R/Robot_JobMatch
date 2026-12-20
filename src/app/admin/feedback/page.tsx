"use client";

import { useEffect, useState } from "react";
import { Lock, MessageSquareText, Send } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { feedbackApi, type BackendFeedback } from "@/lib/api/services/feedback-api";
import { professionalsService, type ProfessionalProfile } from "@/lib/api/services/professionals";

function candidateName(profile?: ProfessionalProfile, fallback?: string) {
  if (!profile) return fallback || "Professional";
  const user = typeof profile.user === "object" ? profile.user : undefined;
  const firstName = profile.first_name || user?.first_name || "";
  const lastName = profile.last_name || user?.last_name || "";
  const fullName = profile.full_name?.trim();
  if (fullName && !/^professional\s*#\d+$/i.test(fullName)) return fullName;
  return [firstName, lastName].filter(Boolean).join(" ") || fallback || "";
}

function candidateInitials(profile?: ProfessionalProfile) {
  const user = profile && typeof profile.user === "object" ? profile.user : undefined;
  const firstName = profile?.first_name || user?.first_name || "";
  const lastName = profile?.last_name || user?.last_name || "";
  const initials = [firstName, lastName].filter(Boolean).map((name) => name[0]).join("");
  if (initials) return initials.toUpperCase();
  const parts = candidateName(profile, "").trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0].slice(0, 2)).toUpperCase();
}

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<BackendFeedback[]>([]);
  const [candidateProfiles, setCandidateProfiles] = useState<Record<number, ProfessionalProfile>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [expandedResponses, setExpandedResponses] = useState<number[]>([]);
  const [visibleCount, setVisibleCount] = useState(4);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const load = async () => {
    const rows = await feedbackApi.adminList();
    const reviewedRows = await Promise.all(rows.map((item) =>
      item.status === "pending" ? feedbackApi.markReviewed(item.id, item.admin_response ?? "") : Promise.resolve(item)
    ));
    const profiles = await Promise.all(reviewedRows.map(async (item) => {
      if (item.feedback_type !== "professional" || !item.professional) return null;
      try {
        return { feedbackId: item.id, profile: await professionalsService.adminProfile(item.professional) };
      } catch {
        return null;
      }
    }));
    setItems(reviewedRows);
    setCandidateProfiles(Object.fromEntries(profiles.filter((entry): entry is NonNullable<typeof entry> => entry !== null).map(({ feedbackId, profile }) => [feedbackId, profile])));
    setDrafts(Object.fromEntries(reviewedRows.map((item) => [item.id, item.admin_response ?? ""])));
  };
  useEffect(() => {
    void load()
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load feedback."))
      .finally(() => setLoading(false));
  }, []);
  const save = async (id: number) => {
    const draft = drafts[id]; if (draft === undefined) return;
    setBusyId(id); setError("");
    try { await feedbackApi.adminUpdate(id, draft); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update feedback."); }
    finally { setBusyId(null); }
  };

  return <DashboardLayout role="admin"><div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
    <header className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"><h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl"><MessageSquareText className="h-6 w-6 shrink-0 text-primary-700" /> Feedback review</h1><p className="mt-2 flex items-start gap-2 text-sm text-slate-600"><Lock className="mt-0.5 h-4 w-4 shrink-0" /> Admin-only feedback submitted by professionals and organizations.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading feedback…</p> : items.length ? <div className="scrollbar-hidden max-h-[75vh] space-y-4 overflow-y-auto overscroll-contain pr-1">{items.slice(0, visibleCount).map((item) => <article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3">
        {item.feedback_type === "professional" && <div title={item.submitted_by_email || undefined} aria-label={item.submitted_by_email ? `Candidate email: ${item.submitted_by_email}` : "Candidate profile picture"} role="img" style={candidateProfiles[item.id]?.profile_picture ? { backgroundImage: `url("${candidateProfiles[item.id].profile_picture}")` } : undefined} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 bg-cover bg-center text-sm font-semibold text-primary-800">{!candidateProfiles[item.id]?.profile_picture && candidateInitials(candidateProfiles[item.id])}</div>}
        <div className="min-w-0"><span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{item.feedback_type === "professional" ? candidateName(candidateProfiles[item.id], "") : `Organization · #${item.id}`}</span><h2 className="mt-1 break-words text-base font-semibold text-slate-900 sm:text-lg">{item.subject}</h2>{item.feedback_type !== "professional" && <p className="mt-1 text-xs text-slate-500">From {item.submitted_by_email ?? `user ${item.submitted_by ?? "unknown"}`} · {new Date(item.created_at).toLocaleString()}</p>}</div>
      </div><div className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">{item.status}</span><Button type="button" size="sm" variant="outline" onClick={() => setExpandedResponses((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}>{expandedResponses.includes(item.id) ? "Hide response" : "Response"}</Button></div></div>
      <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{item.message}</p>
      {expandedResponses.includes(item.id) && (item.status === "archived" || item.status === "resolved" ? <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs font-medium text-slate-600">Admin response</p>{item.admin_response ? <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{item.admin_response}</p> : <p className="mt-1 text-sm text-slate-500">This feedback is closed. Admin responses can’t be changed.</p>}</div> : <div className="mt-5 grid min-w-0 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="min-w-0 text-xs font-medium text-slate-600">Admin response<textarea rows={3} className="mt-1 w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm" value={drafts[item.id] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))} /><span className="mt-1 block text-xs font-normal text-slate-500">Submitted {new Date(item.created_at).toLocaleString()}</span></label>
        <div className="flex items-end sm:pb-5"><Button className="w-full sm:w-auto" isLoading={busyId === item.id} onClick={() => void save(item.id)}><Send className="mr-2 h-4 w-4" />Send response</Button></div>
      </div>)}
    </article>)}{visibleCount < items.length && <div className="flex justify-center py-2"><Button type="button" variant="outline" onClick={() => setVisibleCount((count) => count + 5)}>Show 5 more</Button></div>}</div> : <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No feedback submissions.</p>}
  </div></DashboardLayout>;
}
