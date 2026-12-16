"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronDown, FileText, XCircle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type CandidateRejection, type JobApplication, type RecruitmentUsageHistory } from "@/lib/api/services/recruitment";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { resolveMediaUrl } from "@/lib/api/services/media-url";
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
  const [requestPage, setRequestPage] = useState(1);
  const [hasMoreRequests, setHasMoreRequests] = useState(false);
  const [loadingMoreRequests, setLoadingMoreRequests] = useState(false);
  const [usagePage, setUsagePage] = useState(1);
  const [rejectionPage, setRejectionPage] = useState(1);
  const [hasMoreUsage, setHasMoreUsage] = useState(false);
  const [hasMoreRejections, setHasMoreRejections] = useState(false);
  const [loadingMoreUsage, setLoadingMoreUsage] = useState(false);
  const [loadingMoreRejections, setLoadingMoreRejections] = useState(false);
  const [expandedCandidates, setExpandedCandidates] = useState<number[]>([]);

  const rejectionGroups = useMemo(() => {
    const grouped = new Map<number, CandidateRejection[]>();
    for (const rejection of rejections) {
      const candidateRows = grouped.get(rejection.professional) ?? [];
      candidateRows.push(rejection);
      grouped.set(rejection.professional, candidateRows);
    }
    return [...grouped.entries()].map(([id, rows]) => {
      const history = [...rows].sort((a, b) => new Date(b.rejection_date).getTime() - new Date(a.rejection_date).getTime());
      const counts = rows.flatMap((row) => [Number(row.rejection_count), Number(row.reject_count_after)]).filter((count) => Number.isFinite(count) && count > 0);
      return {
        id,
        name: history.find((row) => row.professional_name)?.professional_name || `Professional #${id}`,
        photo: resolveMediaUrl(history.find((row) => row.professional_photo)?.professional_photo),
        count: counts.length ? Math.max(...counts) : rows.length,
        history,
      };
    }).sort((a, b) => b.count - a.count);
  }, [rejections]);

  useEffect(() => {
    let active = true;
    Promise.all([
      recruitmentService.organizationApplicationsPage(1, 2),
      recruitmentService.usageHistoryPage(1, 4),
      recruitmentService.rejectionHistoryPage(1, 4),
    ]).then(([applications, history, rejectionRows]) => {
      if (!active) return;
      setItems(applications.results);
      setRequestPage(1);
      setHasMoreRequests(applications.hasNext);
      setUsageHistory(history.results);
      setUsagePage(1);
      setHasMoreUsage(history.hasNext);
      setRejections(rejectionRows.results);
      setRejectionPage(1);
      setHasMoreRejections(rejectionRows.hasNext);
    }).catch((reason: unknown) => {
      if (active) setError(errorMessage(reason, "Could not load recruitment data."));
    }).finally(() => {
      if (active) {
        setIsLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const showMoreRequests = async () => {
    if (loadingMoreRequests || !hasMoreRequests) return;
    setLoadingMoreRequests(true);
    const nextPage = requestPage + 1;
    try {
      const result = await recruitmentService.organizationApplicationsPage(nextPage, 2);
      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        return [...current, ...result.results.filter((item) => !existingIds.has(item.id))];
      });
      setRequestPage(nextPage);
      setHasMoreRequests(result.hasNext);
    } catch (reason) {
      const message = errorMessage(reason, "Could not load more requests.");
      setError(message);
      toast.error(message);
    } finally {
      setLoadingMoreRequests(false);
    }
  };

  const showMoreUsage = async () => {
    const nextPage = usagePage + 1;
    setLoadingMoreUsage(true);
    try {
      const result = await recruitmentService.usageHistoryPage(nextPage, 4);
      setUsageHistory((current) => [...current, ...result.results]);
      setUsagePage(nextPage);
      setHasMoreUsage(result.hasNext);
    } catch (reason) {
      const message = errorMessage(reason, "Could not load more usage history.");
      setError(message);
      toast.error(message);
    } finally {
      setLoadingMoreUsage(false);
    }
  };

  const showMoreRejections = async () => {
    const nextPage = rejectionPage + 1;
    setLoadingMoreRejections(true);
    try {
      const result = await recruitmentService.rejectionHistoryPage(nextPage, 4);
      setRejections((current) => [...current, ...result.results]);
      setRejectionPage(nextPage);
      setHasMoreRejections(result.hasNext);
    } catch (reason) {
      const message = errorMessage(reason, "Could not load more candidate rejections.");
      setError(message);
      toast.error(message);
    } finally {
      setLoadingMoreRejections(false);
    }
  };

  const cancel = async (id: number) => {
    setBusyId(id);
    setError("");
    try {
      await recruitmentService.cancel(id);
      toast.success("Request cancelled.");
      setItems((current) => current.filter((item) => item.id !== id));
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
            {items.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-sm text-slate-500">No recruitment requests yet.</p> : <div className="scrollbar-hidden max-h-[70vh] space-y-3 overflow-y-auto overscroll-contain pr-1">
              {items.map((item) => (
                <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div><h3 className="font-semibold capitalize">{item.request_type.replaceAll("_", " ")} · {item.professional_name}</h3><p className="text-sm text-slate-600">{item.description}</p><p className="mt-1 text-xs capitalize text-slate-500">Status: {item.status} · Deadline: {new Date(item.deadline).toLocaleString()}</p></div>
                  {item.status === "pending" && <Button size="sm" variant="outline" isLoading={busyId === item.id} disabled={busyId !== null} onClick={() => void cancel(item.id)}><XCircle className="mr-1 h-4 w-4" />Cancel</Button>}
                </article>
              ))}
              {hasMoreRequests && <div className="flex justify-center py-2"><Button size="sm" variant="outline" isLoading={loadingMoreRequests} disabled={loadingMoreRequests} onClick={() => void showMoreRequests()}>Show 2 more</Button></div>}
            </div>}
          </section>

          <section className="space-y-3"><h2 className="font-semibold">Recruitment usage history</h2>{usageHistory.length ? usageHistory.map((row) => <p key={row.id} className="rounded-lg border bg-white p-3 text-sm text-slate-700">{row.professional_name ?? "Professional"} · {row.hiring_count} hires · {row.interview_count} interviews · {new Date(row.request_date).toLocaleDateString()}</p>) : <p className="text-sm text-slate-500">No usage records.</p>}{hasMoreUsage && <Button size="sm" variant="outline" isLoading={loadingMoreUsage} disabled={loadingMoreUsage} onClick={() => void showMoreUsage()}>See more</Button>}</section>

          <section className="space-y-3">
            <div><h2 className="font-semibold">Candidate rejections</h2><p className="text-sm text-slate-500">Review candidate rejection history by professional.</p></div>
            {rejectionGroups.length ? rejectionGroups.map((candidate) => {
              const isExpanded = expandedCandidates.includes(candidate.id);
              return <article key={candidate.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                      {candidate.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={candidate.photo} alt="" className="h-full w-full object-cover" />
                      ) : candidate.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                    </div>
                    <h3 className="font-semibold text-slate-900">{candidate.name}</h3>
                  </div>
                  <button type="button" aria-expanded={isExpanded} onClick={() => setExpandedCandidates((current) => isExpanded ? current.filter((id) => id !== candidate.id) : [...current, candidate.id])} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">{isExpanded ? "Hide History" : "View History"}<ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} /></button>
                </div>
                {isExpanded && <div className="border-t border-slate-100 bg-slate-50 p-5">
                  <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><FileText className="h-4 w-4" />Decline history</h4>
                  <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                    {candidate.history.map((row) => <div key={row.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm"><p className="text-slate-600">{row.reason || "No reason provided."}</p><time className="mt-1 block text-xs text-slate-400">{new Date(row.rejection_date).toLocaleString()}</time></div>)}
                  </div>
                </div>}
              </article>;
            }) : <p className="text-sm text-slate-500">No rejection records.</p>}
            {hasMoreRejections && <Button size="sm" variant="outline" isLoading={loadingMoreRejections} disabled={loadingMoreRejections} onClick={() => void showMoreRejections()}>See more</Button>}
          </section>

          <Link className="text-sm font-semibold text-primary-700 hover:underline" href="/employer/search">Search professionals</Link>
        </>}
      </div>
    </DashboardLayout>
  );
}
