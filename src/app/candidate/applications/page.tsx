"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Building2, CalendarClock, FileText, Minus, Plus } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type CandidateRejection } from "@/lib/api/services/recruitment";
import { resolveMediaUrl } from "@/lib/api/services/media-url";
import { BackendApiError } from "@/lib/api/services/backend-request";

function isPermissionError(reason: unknown) {
  return (reason instanceof BackendApiError && reason.status === 403)
    || (reason instanceof Error && /you do not have permission to perform this action/i.test(reason.message));
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function CandidateApplicationsPage() {
  const [rejections, setRejections] = useState<CandidateRejection[]>([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadedPage, setLoadedPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    recruitmentService.rejectionHistoryPage(1, 4)
      .then(({ results, hasNext }) => {
        if (!active) return;
        setRejections(results);
        setHasNextPage(hasNext);
      })
      .catch((reason: unknown) => {
        if (active && !isPermissionError(reason)) setError(reason instanceof Error ? reason.message : "Could not load past rejections.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const loadMore = async () => {
    if (isLoadingMore || !hasNextPage) return;
    setIsLoadingMore(true);
    setLoadMoreError("");
    const page = loadedPage + 1;
    try {
      const result = await recruitmentService.rejectionHistoryPage(page, 4);
      setRejections((current) => {
        const existingIds = new Set(current.map((row) => row.id));
        return [...current, ...result.results.filter((row) => !existingIds.has(row.id))];
      });
      setLoadedPage(page);
      setHasNextPage(result.hasNext);
    } catch (reason) {
      if (!isPermissionError(reason)) setLoadMoreError(reason instanceof Error ? reason.message : "Could not load more rejections.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const organizationName = rejections.find((row) => row.organization_name)?.organization_name || "Organization";
  const organizationLogo = resolveMediaUrl(rejections.find((row) => row.organization_logo || row.organazation_logo)?.organization_logo || rejections.find((row) => row.organization_logo || row.organazation_logo)?.organazation_logo || "");

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><AlertTriangle className="h-6 w-6 text-red-500" />Past rejections</h1>
          <p className="mt-1 text-sm text-slate-500">Review the full history of declined and expired recruitment requests.</p>
        </header>

        {isLoading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading past rejections…</p> : error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p> : rejections.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">You have no past rejections.</p> : (
          <article className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-800">
                  {organizationLogo ? <span role="img" aria-label={`${organizationName} logo`} className="h-full w-full rounded-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${organizationLogo}")` }} /> : <Building2 className="h-5 w-5" aria-hidden="true" />}
                </div>
                <div><h2 className="font-semibold text-slate-900">{organizationName}</h2></div>
              </div>
              <button
                type="button"
                aria-expanded={isHistoryExpanded}
                aria-controls="rejection-history"
                onClick={() => setIsHistoryExpanded((expanded) => !expanded)}
                className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                Full history {isHistoryExpanded ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              </button>
            </header>

            {isHistoryExpanded && <div id="rejection-history" className="bg-slate-50/70 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><FileText className="h-4 w-4" />Rejection history</h3>
              <div className="scrollbar-hidden mt-3 max-h-[65vh] space-y-3 overflow-y-auto overscroll-contain pr-1">
              {rejections.map((row) => (
                <article key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="flex items-center gap-2 font-medium text-slate-900"><Building2 className="h-4 w-4 shrink-0 text-primary-700" />{row.organization_name || (row.organization === null ? "Organization" : `Organization #${row.organization}`)} · {row.request_type}</p>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{row.reject_type}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{row.reason?.trim() || "No reason provided."}</p>
                  <div className="mt-3 flex flex-col gap-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />Requested {formatDate(row.request_date)}</span>
                    <span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />Rejected {formatDate(row.rejection_date)}</span>
                  </div>
                </article>
              ))}
              {hasNextPage && <div className="flex flex-col items-center gap-2 py-2">{loadMoreError && <p role="alert" className="text-sm text-red-700">{loadMoreError}</p>}<Button type="button" variant="outline" isLoading={isLoadingMore} onClick={() => void loadMore()}>Show 4 more</Button></div>}
              </div>
            </div>}
          </article>
        )}
      </div>
    </DashboardLayout>
  );
}
