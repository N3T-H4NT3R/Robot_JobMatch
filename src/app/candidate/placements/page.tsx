"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { recruitmentService } from "@/lib/api/services/recruitment";
import { Building2, CheckCircle2, Clock, MapPin } from "lucide-react";

type HistoryRecord = Record<string, unknown>;
type PlacementView = {
  id: string;
  title: string;
  employer: string;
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
      for (const nestedKey of ["name", "title", "organization_name", "full_name"]) {
        const nestedValue = nested[nestedKey];
        if (typeof nestedValue === "string" && nestedValue.trim()) return nestedValue.trim();
      }
    }
  }
  return "";
}

function organizationName(record: HistoryRecord) {
  const directName = recordText(record, ["organization_name", "company_name", "hospital_name", "facility_name"]);
  if (directName) return directName;
  for (const key of ["organization", "employer", "company", "facility"]) {
    const related = asRecord(record[key]);
    if (!related) continue;
    const relatedName = recordText(related, ["organization_name", "company_name", "hospital_name", "facility_name"]);
    if (relatedName) return relatedName;
  }
  return "Organization name";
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

function mapHistory(payload: unknown): PlacementView[] {
  return getHistoryRows(payload).map((row, index) => {
    const status = recordText(row, ["status", "employment_status", "stage", "action"]);
    return {
      id: String(row.id ?? row.pk ?? index),
      title: recordText(row, ["position_title", "job_title", "position", "role", "title"]) || "Professional placement",
      employer: organizationName(row),
      location: recordText(row, ["location", "address", "work_location", "city"]),
      status: formatStatus(status),
      startDate: recordText(row, ["employment_start_date", "start_date", "hired_at", "created_at"]),
    };
  });
}

export default function CandidatePlacementsPage() {
  const [placements, setPlacements] = useState<PlacementView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    recruitmentService.professionalHistory()
      .then((history) => { if (active) setPlacements(mapHistory(history)); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load your placements.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">My Placements</h1>
          <p className="mt-1 text-sm text-slate-500">Confirm your employment status to complete the process.</p>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {isLoading ? <p role="status" className="py-8 text-sm text-slate-500">Loading placements...</p> : placements.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No placement history found.</p> : (
          <div className="space-y-4">
            {placements.map((placement) => {
              const isHired = /hired|commenced|confirmed|employed/i.test(placement.status);
              return (
                <article key={placement.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{placement.title}</h2>
                      <p className="mt-1 flex items-center gap-1 text-sm font-medium text-primary-600"><Building2 className="h-4 w-4" />{placement.employer}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${isHired ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{placement.status}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                    {placement.location && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{placement.location}</span>}
                    {placement.startDate && <span className="flex items-center gap-1"><Clock className="h-4 w-4" />Start: {formatDate(placement.startDate)}</span>}
                  </div>
                  {isHired && <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"><CheckCircle2 className="h-5 w-5 text-emerald-600" />Employment confirmed.</div>}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
