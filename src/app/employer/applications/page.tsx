"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, XCircle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type CandidateRejection, type JobApplication, type RecruitmentUsageHistory } from "@/lib/api/services/recruitment";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { toast } from "react-toastify";

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof BackendApiError && error.status === 400 && /^Request failed \(400\)\.?$/.test(error.message)) {
    return "Please check the request details and try again.";
  }
  return error instanceof Error ? error.message : fallback;
}

export default function EmployerApplicationsPage() {
  const [items, setItems] = useState<JobApplication[]>([]);
  const [usageHistory, setUsageHistory] = useState<RecruitmentUsageHistory[]>([]);
  const [rejections, setRejections] = useState<CandidateRejection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [applications, history, rejectionRows] = await Promise.all([
      recruitmentService.organizationApplications(),
      recruitmentService.usageHistory(),
      recruitmentService.organizationRejections(),
    ]);
    setItems(applications);
    setUsageHistory(history);
    setRejections(rejectionRows);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      recruitmentService.organizationApplications(),
      recruitmentService.usageHistory(),
      recruitmentService.organizationRejections(),
    ]).then(([applications, history, rejectionRows]) => {
      if (!active) return;
      setItems(applications);
      setUsageHistory(history);
      setRejections(rejectionRows);
    }).catch((reason: unknown) => {
      if (active) setError(errorMessage(reason, "Could not load recruitment data."));
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  const cancel = async (id: number) => {
    setBusyId(id);
    setError("");
    try {
      await recruitmentService.cancel(id);
      toast.success("Request cancelled.");
      await load();
    } catch (reason) {
      const message = errorMessage(reason, "Could not cancel request.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout role="employer">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><BriefcaseBusiness className="h-6 w-6 text-primary-700" />Recruitment requests</h1>
          <p className="mt-1 text-sm text-slate-600">Review and manage your interview requests.</p>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {isLoading ? <p role="status" className="py-8 text-sm text-slate-500">Loading recruitment requests...</p> : <>
          <section className="space-y-3">
            <h2 className="font-semibold">Your requests</h2>
            {items.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">No recruitment requests yet.</p> : items.map((item) => (
              <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div><h3 className="font-semibold capitalize">{item.request_type.replaceAll("_", " ")} · {item.professional_name}</h3><p className="text-sm text-slate-600">{item.description}</p><p className="mt-1 text-xs capitalize text-slate-500">Status: {item.status} · Deadline: {new Date(item.deadline).toLocaleString()}</p></div>
                {item.status === "pending" && <Button size="sm" variant="outline" isLoading={busyId === item.id} disabled={busyId !== null} onClick={() => void cancel(item.id)}><XCircle className="mr-1 h-4 w-4" />Cancel</Button>}
              </article>
            ))}
          </section>

          <section className="space-y-3"><h2 className="font-semibold">Recruitment usage history</h2>{usageHistory.length ? usageHistory.map((row) => <p key={row.id} className="rounded-lg border bg-white p-3 text-sm text-slate-700">{row.professional_name ?? "Professional"} · {row.hiring_count} hires · {row.interview_count} interviews · {new Date(row.request_date).toLocaleDateString()}</p>) : <p className="text-sm text-slate-500">No usage records.</p>}</section>

          <section className="space-y-3"><h2 className="font-semibold">Candidate rejections</h2>{rejections.length ? rejections.map((row) => <article key={row.id} className="rounded-lg border bg-white p-3 text-sm"><p className="font-medium">{row.professional_name} · {row.reject_type} {row.request_type}</p><p className="mt-1 text-slate-600">{row.reason || "No reason provided."}</p></article>) : <p className="text-sm text-slate-500">No rejection records.</p>}</section>

          <Link className="text-sm font-semibold text-primary-700 hover:underline" href="/employer/search">Search professionals</Link>
        </>}
      </div>
    </DashboardLayout>
  );
}
