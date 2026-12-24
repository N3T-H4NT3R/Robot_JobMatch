"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bot, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

type AssistantQuestion = { id: number; question: string; answer?: string };
type QuestionPayload = AssistantQuestion[] | { questions?: AssistantQuestion[]; results?: AssistantQuestion[] };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/voice${path}`, {
    ...init,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string; message?: string; error?: string } | null;
    throw new Error(body?.detail || body?.message || body?.error || `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function normalize(payload: QuestionPayload): AssistantQuestion[] {
  if (Array.isArray(payload)) return payload;
  return payload.questions ?? payload.results ?? [];
}

export default function AssistantManagementPage() {
  const [questions, setQuestions] = useState<AssistantQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AssistantQuestion | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AssistantQuestion | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setQuestions(normalize(await request<QuestionPayload>("/questions/"))); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load assistant questions."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const startCreate = () => { setEditing(null); setQuestion(""); setAnswer(""); setFormOpen(true); setError(""); };
  const startEdit = (item: AssistantQuestion) => { setEditing(item); setQuestion(item.question); setAnswer(item.answer ?? ""); setFormOpen(true); setError(""); };
  const closeForm = () => { setEditing(null); setQuestion(""); setAnswer(""); setFormOpen(false); setReviewOpen(false); };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!question.trim()) { setError("Enter a quick question first."); return; }
    setError("");
    setReviewOpen(true);
  };

  const confirmSave = async () => {
    setBusy(true); setError("");
    try {
      const payload = { question: question.trim(), ...(answer.trim() ? { answer: answer.trim() } : {}) };
      await request(editing ? `/support/manage/${editing.id}/` : "/support/manage/", {
        method: editing ? "PATCH" : "POST", body: JSON.stringify(payload),
      });
      setReviewOpen(false);
      closeForm();
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this question."); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!deleteTarget || deleteConfirmation.trim() !== deleteTarget.question) return;
    setBusy(true); setError("");
    try { await request(`/support/manage/${deleteTarget.id}/`, { method: "DELETE" }); setDeleteTarget(null); setDeleteConfirmation(""); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete this question."); }
    finally { setBusy(false); }
  };

  return <DashboardLayout role="admin">
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><Bot className="h-6 w-6" /></div>
          <div><h1 className="text-2xl font-bold text-slate-900">Rohobot Assistant</h1><p className="mt-1 text-sm text-slate-600">Manage the quick questions shown in the assistant.</p></div>
        </div>
        <button type="button" onClick={startCreate} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#315e46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#264a37]"><Plus className="h-4 w-4" /> Add question</button>
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {formOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="assistant-form-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/70 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-slate-950/20 sm:rounded-2xl sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Rohobot Assistant</p><h2 id="assistant-form-title" className="mt-1 text-xl font-semibold text-slate-900 sm:text-2xl">{editing ? "Edit quick question" : "Add a quick question"}</h2><p className="mt-1 text-sm leading-5 text-slate-500">This appears in the assistant’s quick questions list.</p></div><button type="button" aria-label="Close form" onClick={closeForm} className="-mr-2 -mt-2 shrink-0 rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button></div>
          <div className="space-y-4 sm:space-y-5"><label className="block text-sm font-medium text-slate-700">Question<textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={3} maxLength={500} required placeholder="e.g. How do I prepare for an interview?" className="mt-1.5 block min-h-28 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label><label className="block text-sm font-medium text-slate-700">Answer guidance <span className="font-normal text-slate-500">(optional)</span><textarea value={answer} onChange={(event) => setAnswer(event.target.value)} rows={3} placeholder="Optional guidance for the assistant" className="mt-1.5 block min-h-28 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label></div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={closeForm} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:w-auto sm:py-2.5">Cancel</button><button className="w-full rounded-xl bg-[#315e46] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#264a37] sm:w-auto sm:py-2.5">Review {editing ? "changes" : "question"}</button></div>
        </form>
      </div>}

      {reviewOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"><section role="dialog" aria-modal="true" aria-labelledby="review-title" className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6"><div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800"><Bot className="h-5 w-5" /></div><h2 id="review-title" className="text-lg font-semibold text-slate-900">Confirm {editing ? "your changes" : "new question"}</h2><p className="mt-1 text-sm text-slate-600">Review the details before saving them to Rohobot Assistant.</p><div className="mt-4 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="whitespace-pre-wrap break-words text-sm font-medium text-slate-900">{question}</p>{answer.trim() && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{answer}</p>}</div><div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setReviewOpen(false)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2.5">Go back</button><button type="button" onClick={() => void confirmSave()} disabled={busy} className="w-full rounded-xl bg-[#315e46] px-4 py-3 text-sm font-semibold text-white hover:bg-[#264a37] disabled:opacity-60 sm:w-auto sm:py-2.5">{busy ? "Saving…" : editing ? "Confirm update" : "Confirm and add"}</button></div></section></div>}

      {deleteTarget && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"><section role="dialog" aria-modal="true" aria-labelledby="delete-title" className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6"><div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><Trash2 className="h-5 w-5" /></div><h2 id="delete-title" className="text-lg font-semibold text-slate-900">Delete this question?</h2><p className="mt-1 text-sm text-slate-600">Type the question exactly as shown to confirm deletion.</p><div className="mt-4 max-h-32 overflow-y-auto break-words rounded-xl border border-rose-100 bg-rose-50/70 p-3 text-sm font-medium text-slate-800">{deleteTarget.question}</div><input autoFocus value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} aria-label="Type the question to confirm deletion" className="mt-3 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-100" placeholder="Type question to confirm" /><div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => { setDeleteTarget(null); setDeleteConfirmation(""); }} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2.5">Cancel</button><button type="button" disabled={busy || deleteConfirmation.trim() !== deleteTarget.question} onClick={() => void remove()} className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:py-2.5">{busy ? "Deleting…" : "Confirm delete"}</button></div></section></div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Quick questions</h2><p className="mt-0.5 text-sm text-slate-500">{questions.length} {questions.length === 1 ? "question" : "questions"}</p></div><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button></div>
        {loading ? <div className="p-8 text-center text-sm text-slate-500">Loading questions…</div> : questions.length ? <ul className="divide-y divide-slate-100">{questions.map((item) => <li key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-medium text-slate-900">{item.question}</p>{item.answer && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.answer}</p>}</div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => startEdit(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Pencil className="h-4 w-4" /> Edit</button><button type="button" disabled={busy} onClick={() => { setDeleteTarget(item); setDeleteConfirmation(""); setError(""); }} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 className="h-4 w-4" /> Delete</button></div></li>)}</ul> : <div className="px-5 py-12 text-center"><Bot className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-medium text-slate-700">No quick questions yet</p><p className="mt-1 text-sm text-slate-500">Add a question to show it in Rohobot Assistant.</p></div>}
      </section>
    </div>
  </DashboardLayout>;
}
