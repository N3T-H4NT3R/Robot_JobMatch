"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService } from "@/lib/api/services/recruitment";
import { resolveMediaUrl } from "@/lib/api/services/media-url";
import { Building2, CalendarDays, CheckCircle2, Clock, MapPin } from "lucide-react";

type HistoryRecord = Record<string, unknown>;
type PlacementView = {
  id: string;
  title: string;
  employer: string;
  organizationLogo: string;
  location: string;
  status: string;
  startDate: string;
};

function asRecord(value: unknown): HistoryRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as HistoryRecord
    : null;
}

function recordText(record: HistoryRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    const nested = asRecord(value);
    if (nested) {
      for (const nestedKey of ["name", "title", "organization_name", "full_name", "url", "image_url", "path"]) {
        const nestedValue = nested[nestedKey];
        if (typeof nestedValue === "string" && nestedValue.trim()) return nestedValue.trim();
      }
    }
  }
  return "";
}

function organizationName(record: HistoryRecord) {
  const directName = recordText(record, ["organization_name", "company_name", "hospital_name", "facility_name", "employer_name"]);
  if (directName) return directName;
  for (const key of ["organization", "employer", "company", "facility"]) {
    const related = asRecord(record[key]);
    if (!related) continue;
    const relatedName = recordText(related, ["organization_name", "company_name", "hospital_name", "facility_name", "employer_name", "name"]);
    if (relatedName) return relatedName;
  }
  return "Organization name";
}

function organizationLogo(record: HistoryRecord) {
  const directLogo = recordText(record, ["organization_logo", "organization_logo_url", "employer_logo", "company_logo", "logo"]);
  if (directLogo) return resolveMediaUrl(directLogo);
  for (const key of ["organization", "employer", "company", "facility"]) {
    const related = asRecord(record[key]);
    if (!related) continue;
    const logo = recordText(related, ["organization_logo", "organization_logo_url", "employer_logo", "company_logo", "logo", "logo_url", "image", "image_url"]);
    if (logo) return resolveMediaUrl(logo);
  }
  return "";
}

function getHistoryRows(payload: unknown): HistoryRecord[] {
  if (Array.isArray(payload)) return payload.map(asRecord).filter((row): row is HistoryRecord => row !== null);
  const record = asRecord(payload);
  if (!record) return [];
  for (const key of ["results", "professional_history", "history", "data"]) {
    if (record[key] !== undefined) return getHistoryRows(record[key]);
  }
  return [record];
}

function formatStatus(value: string) {
  return value.replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Employment history";
}

function formatDate(value: string) {
  const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (dateOnly) return dateOnly;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}

function mapHistory(payload: unknown, offset = 0): PlacementView[] {
  return getHistoryRows(payload).map((row, index) => {
    const status = recordText(row, ["history_type", "history_type_display", "event_type", "status", "employment_status", "stage", "action"]);
    return {
      id: String(row.id ?? row.pk ?? offset + index),
      title: recordText(row, ["position_title", "job_title", "position", "role", "title"]) || "Professional placement",
      employer: organizationName(row),
      organizationLogo: organizationLogo(row),
      location: recordText(row, ["location", "address", "work_location", "city"]),
      status: formatStatus(status),
      startDate: recordText(row, ["event_date", "employment_start_date", "start_date", "hired_at", "created_at"]),
    };
  });
}

export default function CandidatePlacementsPage() {
  const [placements, setPlacements] = useState<PlacementView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");

  useEffect(() => {
    let active = true;
    recruitmentService.professionalHistoryPage(1, 2)
      .then((history) => {
        if (!active) return;
        setPlacements(mapHistory(history.results));
        setHasNextPage(history.hasNext);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load your placements.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const loadMore = async () => {
    if (isLoadingMore || !hasNextPage) return;
    setIsLoadingMore(true);
    setLoadMoreError("");
    const nextPage = page + 1;
    try {
      const history = await recruitmentService.professionalHistoryPage(nextPage, 2);
      const nextPlacements = mapHistory(history.results, (nextPage - 1) * 2);
      setPlacements((current) => {
        const existingIds = new Set(current.map((placement) => placement.id));
        return [...current, ...nextPlacements.filter((placement) => !existingIds.has(placement.id))];
      });
      setPage(nextPage);
      setHasNextPage(history.hasNext);
    } catch (reason) {
      setLoadMoreError(reason instanceof Error ? reason.message : "Could not load more placements.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto max-w-4xl space-y-7">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary-700">Career activity</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">My Placements</h1>
          <p className="mt-2 text-sm text-slate-600">Your hiring and interview history, reported by organizations.</p>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {isLoading ? <p role="status" className="py-8 text-sm text-slate-500">Loading placements...</p> : placements.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No placement history found.</p> : (
          <div className="scrollbar-hidden max-h-[75vh] space-y-5 overflow-y-auto overscroll-contain pr-1">
            {placements.map((placement) => {
              const isUnhired = /unhired|not employed/i.test(placement.status);
              const isHired = !isUnhired && /hired|commenced|confirmed|employed/i.test(placement.status);
              const isInterview = /interview/i.test(placement.status);
              return (
                <article key={placement.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-primary-200 hover:shadow-md">
                  <div className="bg-gradient-to-r from-primary-50/80 via-white to-white p-5 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-4">
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white text-primary-700 shadow-sm sm:h-20 sm:w-20">
                          {placement.organizationLogo ? <span role="img" aria-label={`${placement.employer} logo`} className="h-full w-full rounded-2xl bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${placement.organizationLogo}")` }} /> : <Building2 className="h-7 w-7" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{placement.title}</p>
                          <h2 className="mt-1 truncate text-xl font-bold text-slate-950">{placement.employer}</h2>
                          {placement.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-4 w-4 shrink-0" />{placement.location}</p>}
                        </div>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${isUnhired ? "bg-red-100 text-red-800" : isHired ? "bg-emerald-100 text-emerald-800" : isInterview ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800"}`}>
                        {isHired ? <CheckCircle2 className="h-3.5 w-3.5" /> : isInterview ? <CalendarDays className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        {placement.status}
                      </span>
                    </div>
                  </div>
                  <div className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-1 sm:p-6">
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">History date</p>
                      <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800"><CalendarDays className="h-4 w-4 text-primary-700" />{placement.startDate ? formatDate(placement.startDate) : "Not provided"}</p>
                    </div>
                  </div>
                </article>
              );
            })}
            {hasNextPage && <div className="flex flex-col items-center gap-2 py-2">{loadMoreError && <p role="alert" className="text-sm text-red-700">{loadMoreError}</p>}<Button type="button" variant="outline" isLoading={isLoadingMore} onClick={() => void loadMore()}>Show 2 more</Button></div>}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
