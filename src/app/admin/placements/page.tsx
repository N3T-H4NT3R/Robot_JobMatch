"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { recruitmentService } from "@/lib/api/services/recruitment";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { Briefcase, CalendarDays, Search, Users, X } from "lucide-react";

type HistoryRecord = Record<string, unknown>;
type PlacementRecord = {
  id: string;
  candidateName: string;
  employerName: string;
  positionTitle: string;
  stage: string;
  employmentStartDate: string;
};
type FunnelValues = { applications: number | null; interviewed: number | null; accepted: number | null; hired: number | null };

function asRecord(value: unknown): HistoryRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as HistoryRecord : null;
}

function historyRows(payload: unknown): HistoryRecord[] {
  if (Array.isArray(payload)) return payload.map(asRecord).filter((row): row is HistoryRecord => row !== null);
  const row = asRecord(payload);
  if (!row) return [];
  if (["history_type", "history_type_display", "event_type"].some((key) => row[key] !== undefined && row[key] !== null)) return [row];
  for (const key of ["results", "professional_history", "history", "data"]) {
    if (row[key] !== undefined) {
      const rows = historyRows(row[key]);
      if (rows.length) return rows;
    }
  }
  for (const value of Object.values(row)) {
    if (value && typeof value === "object") {
      const rows = historyRows(value);
      if (rows.length) return rows;
    }
  }
  return [];
}

function valueText(row: HistoryRecord, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

function placementStage(row: HistoryRecord) {
  const raw = valueText(row, ["history_type_display", "history_type", "event_type", "employment_status", "status", "stage", "action"]);
  return raw.replaceAll("_", " ").replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Placement history";
}

function historyOutcome(row: HistoryRecord) {
  const raw = [row.history_type_display, row.history_type, row.event_type, row.status, row.employment_status, row.stage, row.action]
    .find((value) => value !== undefined && value !== null && String(value).trim());
  const record = asRecord(raw);
  const value = record
    ? valueText(record, ["label", "display", "name", "value", "history_type", "history_type_display"])
    : typeof raw === "string" || typeof raw === "number" ? String(raw) : "";
  return value.toLowerCase().replace(/[^a-z]/g, "");
}

function isHired(row: HistoryRecord) {
  const outcome = historyOutcome(row);
  return !outcome.includes("unhir") && (outcome.includes("hired") || outcome === "hire");
}

function isUnhired(row: HistoryRecord) {
  const outcome = historyOutcome(row);
  return outcome.includes("unhir") || outcome.includes("notemployed");
}

function funnelRecords(payload: unknown, records: HistoryRecord[] = []): HistoryRecord[] {
  if (Array.isArray(payload)) {
    for (const item of payload) funnelRecords(item, records);
    return records;
  }
  const row = asRecord(payload);
  if (!row) return records;
  records.push(row);
  for (const value of Object.values(row)) {
    if (Array.isArray(value) || (value !== null && typeof value === "object")) funnelRecords(value, records);
  }
  return records;
}

function numericValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  if (Array.isArray(value)) return value.length;
  const row = asRecord(value);
  if (!row) return null;
  for (const key of ["count", "total", "value"]) {
    const parsed = numericValue(row[key]);
    if (parsed !== null) return parsed;
  }
  return null;
}

function funnelCount(records: HistoryRecord[], names: string[], pattern: RegExp): number | null {
  const normalizedNames = new Set(names.map((name) => name.replaceAll("_", "").toLowerCase()));
  for (const row of records) {
    for (const [key, value] of Object.entries(row)) {
      const normalizedKey = key.replaceAll("_", "").replaceAll("-", "").toLowerCase();
      if (!/(rate|ratio|percent)/.test(normalizedKey) && (normalizedNames.has(normalizedKey) || pattern.test(normalizedKey))) {
        const count = numericValue(value);
        if (count !== null) return count;
      }
    }
    const stage = valueText(row, ["stage", "name", "label", "status"]).replaceAll("_", " ").toLowerCase();
    if (pattern.test(stage)) {
      const count = numericValue(row.count ?? row.total ?? row.value);
      if (count !== null) return count;
    }
  }
  return null;
}

function mapFunnel(payload: unknown): FunnelValues {
  const records = funnelRecords(payload);
  const hired = funnelCount(records, ["hired", "total_hired", "hired_count", "commenced", "total_commenced", "commenced_employment", "placements_commenced"], /hired|commenced|employmentstarted/);
  return {
    applications: funnelCount(records, ["applications", "total_applications", "application_count", "total_database", "matched", "matched_count", "matched_candidates", "total_matched", "total_matched_candidates", "matched_professionals"], /application|matched|totaldatabase|totalcandidate/),
    interviewed: funnelCount(records, ["interviewed", "total_interviewed", "interviewed_count", "interview_count", "total_interviews"], /interview/),
    accepted: null,
    hired,
  };
}

function relatedName(value: unknown, directNames: string[]) {
  if (typeof value === "string" && value.trim()) return value.trim();
  const row = asRecord(value);
  if (!row) return "";
  const direct = valueText(row, directNames);
  if (direct) return direct;
  const user = asRecord(row.user);
  return user ? valueText(user, ["full_name", "name", "first_name"]) : "";
}

function mapHistory(history: HistoryRecord[]): PlacementRecord[] {
  return history.filter((row) => isHired(row) || isUnhired(row)).map((row, index) => {
    const professional = row.professional ?? row.candidate;
    const organization = row.organization ?? row.employer;
    const candidateName = valueText(row, ["professional_name", "candidate_name", "full_name"])
      || relatedName(professional, ["full_name", "professional_name", "name"]);
    const employerName = valueText(row, ["organization_name", "employer_name"])
      || relatedName(organization, ["organization_name", "employer_name", "name"]);
    return {
      id: String(row.id ?? row.pk ?? index),
      candidateName: candidateName || "Candidate",
      employerName: employerName || "Organization",
      positionTitle: valueText(row, ["position_title", "job_title", "position", "role", "title"]) || "Professional placement",
      stage: placementStage(row),
      employmentStartDate: valueText(row, ["employment_start_date", "start_date", "hired_at", "event_date", "created_at"]),
    };
  });
}

function formatDate(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function AdminPlacementsPage() {
  const [placements, setPlacements] = useState<PlacementRecord[]>([]);
  const [funnel, setFunnel] = useState<FunnelValues>({ applications: null, interviewed: null, accepted: null, hired: null });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      recruitmentService.adminHistory(),
      recruitmentService.recruitmentFunnel(),
    ])
      .then(([historyResult, funnelResult]) => {
        if (!active) return;
        if (funnelResult.status === "fulfilled") setFunnel(mapFunnel(funnelResult.value));
        if (historyResult.status === "fulfilled") {
          const history = historyRows(historyResult.value);
          const placementHistory = mapHistory(history);
          setPlacements(placementHistory);
          setFunnel((current) => ({
            ...current,
            accepted: history.filter(isUnhired).length,
            hired: history.filter(isHired).length,
          }));
        } else {
          setError(historyResult.reason instanceof Error ? historyResult.reason.message : "Could not load placement history.");
        }
        const failedRequest = funnelResult.status === "rejected" ? funnelResult.reason : null;
        const isPermissionFailure = (failedRequest instanceof BackendApiError && failedRequest.status === 403)
          || (failedRequest instanceof Error && /you do not have permission to perform this action/i.test(failedRequest.message));
        if (failedRequest && !isPermissionFailure) setError(failedRequest instanceof Error ? failedRequest.message : "Could not load placement records.");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        const isPermissionFailure = (reason instanceof BackendApiError && reason.status === 403)
          || (reason instanceof Error && /you do not have permission to perform this action/i.test(reason.message));
        if (isPermissionFailure) {
          setError("");
          return;
        }
        setError(reason instanceof Error ? reason.message : "Could not load placement records.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const counts = [
    { label: "Applications", value: funnel.applications, caption: "Recorded applications", color: "bg-primary-600" },
    { label: "Interviewed", value: funnel.interviewed, caption: "Recorded interviews", color: "bg-pink-500" },
    { label: "Unhired", value: funnel.accepted, caption: "Accepted requests not yet hired", color: "bg-amber-500" },
    { label: "Hired", value: funnel.hired, caption: "Recorded hires", color: "bg-emerald-500" },
  ];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPlacements = normalizedQuery
    ? placements.filter((placement) => [placement.candidateName, placement.employerName, placement.positionTitle, placement.stage, placement.employmentStartDate]
      .some((value) => value.toLowerCase().includes(normalizedQuery)))
    : placements;

  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Briefcase className="h-6 w-6 text-primary-600" />Placement &amp; Employment Tracking</h1>
          <p className="mt-1 text-sm text-slate-500">Monitor placement and employment records reported by the backend.</p>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">Recruitment Funnel</h2>
          {isLoading ? <div className="h-32 animate-pulse rounded-xl bg-slate-100" /> : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {counts.map((item, index) => <div key={item.label} className="relative rounded-xl border border-slate-100 bg-slate-50 p-4 text-center">
                <span className={`mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${item.color}`}>{item.value ?? "—"}</span>
                <p className="font-semibold text-slate-800">{item.label}</p>
                <p className="mt-1 text-xs text-slate-500">{item.caption}</p>
                {index < counts.length - 1 && <span aria-hidden="true" className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-lg text-slate-300 lg:block">→</span>}
              </div>)}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3.5">
            <h2 className="font-semibold text-slate-900">Placement History</h2>
            <div className="flex items-center justify-end">
              <div className={`overflow-hidden transition-[width,opacity] duration-300 ease-out ${searchOpen ? "w-64 opacity-100" : "w-0 opacity-0"}`}>
                {searchOpen && <input
                  autoFocus
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search placements..."
                  aria-label="Search placement history"
                  className="w-60 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition-shadow placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                />}
              </div>
              {searchOpen ? <button
                type="button"
                onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                aria-label="Close placement history search"
                className="ml-1 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
              ><X className="h-4 w-4" /></button> : <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search placement history"
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
              ><Search className="h-4 w-4" /></button>}
            </div>
          </div>
          {isLoading ? <div className="space-y-3 p-5"><div className="h-10 animate-pulse rounded bg-slate-100" /><div className="h-10 animate-pulse rounded bg-slate-100" /></div> : placements.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{error ? "Placement history could not be loaded." : "No placement history records found."}</p> : filteredPlacements.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No matching placement history records found.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-white text-slate-500"><tr>
                  <th className="px-5 py-3 font-medium"><span className="inline-flex items-center gap-2"><Users className="h-4 w-4" />Candidate</span></th>
                  <th className="px-5 py-3 font-medium">Employer</th><th className="px-5 py-3 font-medium">Stage</th>
                  <th className="px-5 py-3 font-medium"><span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" />Start Date</span></th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPlacements.map((placement) => <tr key={placement.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-medium text-slate-900">{placement.candidateName}</td><td className="px-5 py-4 text-slate-600">{placement.employerName}</td>
                    <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${/unhired/i.test(placement.stage) ? "bg-red-50 text-red-700" : /commenced|hired|employed/i.test(placement.stage) && !/ended/i.test(placement.stage) ? "bg-emerald-50 text-emerald-700" : /selected|offer accepted/i.test(placement.stage) ? "bg-amber-50 text-amber-700" : /ended|discontinued/i.test(placement.stage) ? "bg-slate-100 text-slate-700" : "bg-primary-50 text-primary-700"}`}>{placement.stage}</span></td>
                    <td className="px-5 py-4 text-slate-600">{formatDate(placement.employmentStartDate)}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
