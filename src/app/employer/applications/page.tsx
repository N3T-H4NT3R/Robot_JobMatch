"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, XCircle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type CandidateRejection, type JobApplication, type RecruitmentUsage, type RecruitmentUsageHistory } from "@/lib/api/services/recruitment";
import { professionalsService, type ProfessionalProfile } from "@/lib/api/services/professionals";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { toast } from "react-toastify";

const inputClass = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";

function recruitmentErrorMessage(error: unknown, fallback: string) {
  if (error instanceof BackendApiError && error.status === 400 && /^Request failed \(400\)\.?$/.test(error.message)) {
    return "Please check the request details and try again.";
  }
  return error instanceof Error ? error.message : fallback;
}

export default function EmployerApplicationsPage() {
  const [items, setItems] = useState<JobApplication[]>([]);
  const [usage, setUsage] = useState<RecruitmentUsage | null>(null);
  const [usageHistory, setUsageHistory] = useState<RecruitmentUsageHistory[]>([]);
  const [rejections, setRejections] = useState<CandidateRejection[]>([]);
  const [professionals, setProfessionals] = useState<ProfessionalProfile[]>([]);
  const [form, setForm] = useState({ professional_id: "", professional_name: "", description: "", deadline: "", address: "", meeting_link: "" });
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [applications, currentUsage, history, rejectionRows] = await Promise.all([recruitmentService.organizationApplications(), recruitmentService.usage(), recruitmentService.usageHistory(), recruitmentService.organizationRejections()]);
    setItems(applications); setUsage(currentUsage); setUsageHistory(history); setRejections(rejectionRows);
  };
  useEffect(() => {
    void Promise.all([recruitmentService.organizationApplications(), recruitmentService.usage(), recruitmentService.usageHistory(), recruitmentService.organizationRejections(), professionalsService.candidates()])
      .then(([applications, currentUsage, history, rejectionRows, candidateRows]) => {
        setItems(applications); setUsage(currentUsage); setUsageHistory(history); setRejections(rejectionRows);
        setProfessionals(candidateRows);
      })
      .catch((reason: unknown) => toast.error(recruitmentErrorMessage(reason, "Could not load recruitment data.")));
  }, []);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = form.address.trim();
    const meetingLink = form.meeting_link.trim();
    if (!address && !meetingLink) {
      toast.error("Meeting link or Address Must Fill");
      return;
    }
    setBusy(true);
    try {
      if (!form.professional_id) throw new Error("Select a professional by name.");
      const interviewDate = new Date(form.deadline).toISOString();
      await recruitmentService.createApplication({ professional_id: Number(form.professional_id), request_type: "interview", description: form.description, deadline: interviewDate, interview_date: interviewDate, address: address || undefined, meeting_link: meetingLink || undefined });
      toast.success("Interview request sent.");
      setForm({ professional_id: "", professional_name: "", description: "", deadline: "", address: "", meeting_link: "" }); await load();
    } catch (reason) { toast.error(recruitmentErrorMessage(reason, "Could not create the interview request.")); }
    finally { setBusy(false); }
  };
  const cancel = async (id: number) => {
    try { await recruitmentService.cancel(id); toast.success("Request cancelled."); await load(); }
    catch (reason) { toast.error(recruitmentErrorMessage(reason, "Could not cancel request.")); }
  };

  return <DashboardLayout role="employer"><div className="mx-auto max-w-5xl space-y-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><BriefcaseBusiness className="h-6 w-6 text-primary-700" /> Recruitment requests</h1><p className="mt-1 text-sm text-slate-600">Send and manage interview requests.</p></header>
    {usage && <section className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border bg-white p-4 text-sm">Hiring requests: {usage.hiring.used} used · {usage.hiring.remaining} remaining</div><div className="rounded-xl border bg-white p-4 text-sm">{usage.interview ? `Interview requests: ${usage.interview.used} used · ${usage.interview.remaining} remaining` : "Interview request usage is unavailable."}</div></section>}
    <form onSubmit={create} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">New request</h2>
      <label className="text-xs text-slate-600 sm:col-span-2">Professional name<input className={`${inputClass} mt-1`} list="professional-options" required value={form.professional_name} onChange={(e) => { const selected = professionals.find((professional) => (professional.full_name ?? `Professional #${professional.id}`) === e.target.value); setForm({ ...form, professional_name: e.target.value, professional_id: selected ? String(selected.id) : "" }); }} placeholder="Search by name" /><datalist id="professional-options">{professionals.map((professional) => <option key={professional.id} value={professional.full_name ?? `Professional #${professional.id}`} />)}</datalist></label>
      <label className="text-xs text-slate-600 sm:col-span-2">Details<textarea className={`${inputClass} mt-1`} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Deadline<input className={`${inputClass} mt-1`} type="datetime-local" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Address (optional)<input className={`${inputClass} mt-1`} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
      <label className="text-xs text-slate-600 sm:col-span-2">Meeting link (optional)<input className={`${inputClass} mt-1`} type="url" value={form.meeting_link} onChange={(e) => setForm({ ...form, meeting_link: e.target.value })} /></label>
      <p className="text-xs text-slate-500 sm:col-span-2">Provide an address or a meeting link. At least one is required. Only interview requests are available.</p>
      <div className="sm:col-span-2"><Button type="submit" isLoading={busy}>Send request</Button></div>
    </form>
    <section className="space-y-3"><h2 className="font-semibold">Your requests</h2>{items.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">No recruitment requests yet.</p> : items.map((item) => <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-white p-4"><div><h3 className="font-semibold">{item.request_type} · {item.professional_name}</h3><p className="text-sm text-slate-600">{item.description}</p><p className="mt-1 text-xs text-slate-500">Status: {item.status} · Deadline: {new Date(item.deadline).toLocaleString()}</p></div>{item.status === "pending" && <Button size="sm" variant="outline" onClick={() => void cancel(item.id)}><XCircle className="mr-1 h-4 w-4" />Cancel</Button>}</article>)}</section>
    <section className="space-y-3"><h2 className="font-semibold">Recruitment usage history</h2>{usageHistory.length ? usageHistory.map((row) => <p key={row.id} className="rounded-lg border bg-white p-3 text-sm text-slate-700">{row.professional_name ?? "Professional"} · {row.hiring_count} hires · {row.interview_count} interviews · {new Date(row.request_date).toLocaleDateString()}</p>) : <p className="text-sm text-slate-500">No usage records.</p>}</section>
    <section className="space-y-3"><h2 className="font-semibold">Candidate rejections</h2>{rejections.length ? rejections.map((row) => <article key={row.id} className="rounded-lg border bg-white p-3 text-sm"><p className="font-medium">{row.professional_name} · {row.reject_type} {row.request_type}</p><p className="mt-1 text-slate-600">{row.reason || "No reason provided."}</p></article>) : <p className="text-sm text-slate-500">No rejection records.</p>}</section>
    <Link className="text-sm font-semibold text-primary-700 hover:underline" href="/employer/search">Search professionals</Link>
  </div></DashboardLayout>;
}
