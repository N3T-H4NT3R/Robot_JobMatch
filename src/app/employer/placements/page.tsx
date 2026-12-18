"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { useAppDialog } from "@/components/ui/useAppDialog";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { Briefcase, Building2, CalendarDays, CheckCircle2, Clock, MapPin } from "lucide-react";
import { toast } from "react-toastify";

type HistoryRecord = Record<string, unknown>;
type PlacementView = {
  id: number;
  professionalId: number;
  professionalName: string;
  organizationName: string;
  position: string;
  interviewDate: string;
  location: string;
  stage: string;
  startDate: string;
  followUpDate: string;
};

function asRecord(value: unknown): HistoryRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as HistoryRecord : null;
}

function historyRows(payload: unknown): HistoryRecord[] {
  if (Array.isArray(payload)) return payload.map(asRecord).filter((row): row is HistoryRecord => row !== null);
  const row = asRecord(payload);
  if (!row) return [];
  for (const key of ["results", "professional_history", "history", "data"]) {
    if (row[key] !== undefined) return historyRows(row[key]);
  }
  return [row];
}

function valueText(record: HistoryRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

function relatedId(value: unknown) {
  if (typeof value === "number" || typeof value === "string") return String(value);
  const record = asRecord(value);
  return record && (typeof record.id === "number" || typeof record.id === "string") ? String(record.id) : "";
}

function historyForApplication(application: JobApplication, history: HistoryRecord[]) {
  const directMatch = history.find((row) => relatedId(row.application) === String(application.id));
  if (directMatch) return directMatch;
  return history.find((row) =>
    relatedId(row.professional) === String(application.professional) &&
    relatedId(row.organization ?? row.employer) === String(application.organization)
  );
}

function toPlacement(application: JobApplication, history: HistoryRecord[]): PlacementView {
  const event = historyForApplication(application, history);
  const eventType = valueText(event ?? {}, ["history_type", "event_type", "action", "employment_status", "status"]).toLowerCase();
  const isHired = eventType.includes("hir") || eventType.includes("employ") || application.status.toLowerCase().includes("hir");
  const description = application.description.trim();
  return {
    id: application.id,
    professionalId: application.professional,
    professionalName: application.professional_name || `Professional #${application.professional}`,
    organizationName: application.organization_name || "Organization",
    position: description && description.toLowerCase() !== "interview request" ? description : "Position not specified",
    interviewDate: application.interview_date ?? "",
    location: application.address || application.meeting_link || "",
    stage: isHired ? "Hired" : application.status.replaceAll("_", " "),
    startDate: valueText(event ?? {}, ["employment_start_date", "start_date", "hired_at"]),
    followUpDate: valueText(event ?? {}, ["follow_up_date", "followup_date"]),
  };
}

function formatDate(value: string) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function EmployerPlacementsPage() {
  const [placements, setPlacements] = useState<PlacementView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);
  const { confirm, dialog } = useAppDialog();

  const loadPlacements = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setError("");
    const [applicationsResult, historyResult] = await Promise.allSettled([
      recruitmentService.organizationApplications(),
      recruitmentService.professionalHistory(),
    ]);
    if (applicationsResult.status === "rejected") {
      setError(applicationsResult.reason instanceof Error ? applicationsResult.reason.message : "Could not load placement records.");
      setIsLoading(false);
      return;
    }
    const history = historyResult.status === "fulfilled" ? historyRows(historyResult.value) : [];
    const rows = applicationsResult.value
      .filter((application) => application.request_type === "interview" && !["declined", "expired"].includes(application.status))
      .map((application) => toPlacement(application, history))
      .sort((left, right) => new Date(right.interviewDate).getTime() - new Date(left.interviewDate).getTime());
    setPlacements(rows);
    if (historyResult.status === "rejected") console.error("Could not load placement history details.", historyResult.reason);
    setIsLoading(false);
  }, []);

  useEffect(() => { void loadPlacements(); }, [loadPlacements]);

  const confirmHire = async (placement: PlacementView) => {
    if (!await confirm({
      title: "Confirm hiring decision",
      description: `Mark ${placement.professionalName} as hired by ${placement.organizationName}? This updates the recruitment record and can notify the candidate.`,
      confirmLabel: "Confirm hire",
    })) return;
    setProcessingId(placement.id);
    setError("");
    try {
      await recruitmentService.markHired(placement.id);
      await loadPlacements(false);
      toast.success(`${placement.professionalName} marked as hired.`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not confirm this hire.";
      setError(message);
      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  const getStageColor = (stage: string) => {
    if (stage === "Hired") return "bg-emerald-50 text-emerald-700";
    if (stage === "interviewed") return "bg-primary-50 text-primary-800";
    if (stage === "accepted") return "bg-blue-50 text-blue-700";
    return "bg-amber-50 text-amber-700";
  };

  if (isLoading) return <DashboardLayout role="employer"><div className="mx-auto max-w-5xl animate-pulse space-y-4"><div className="h-8 w-1/3 rounded bg-slate-200" /><div className="h-40 rounded-xl bg-slate-200" /></div></DashboardLayout>;

  return (
    <DashboardLayout role="employer">
      {dialog}
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Briefcase className="h-6 w-6 text-primary-600" />Placement Tracking</h1>
          <p className="mt-1 text-sm text-slate-500">Review interview outcomes and confirm hiring decisions.</p>
        </header>

        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><span>{error}</span><Button type="button" size="sm" variant="outline" onClick={() => void loadPlacements()}>Retry</Button></div>}
        {!error && placements.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No interview or placement records found.</p> : (
          <div className="space-y-4">
            {placements.map((placement) => {
              const isHired = placement.stage === "Hired";
              const isInterviewed = placement.stage === "interviewed";
              return <article key={placement.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-6">
                <div className="mb-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0"><h2 className="text-lg font-bold text-slate-900">{placement.professionalName}</h2><p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-500"><Building2 className="h-4 w-4 shrink-0" /><span>{placement.organizationName}</span><span aria-hidden="true">·</span><span>{placement.position}</span></p></div>
                  <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${getStageColor(placement.stage)}`}>{placement.stage}</span>
                </div>
                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm sm:grid-cols-4 sm:p-4">
                  <div><dt className="text-xs text-slate-500">Interview date</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.interviewDate)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Location</dt><dd className="mt-1 flex items-center gap-1 font-medium text-slate-900">{placement.location ? <><MapPin className="h-3.5 w-3.5 shrink-0" />{placement.location}</> : "Not provided"}</dd></div>
                  <div><dt className="text-xs text-slate-500">Start date</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.startDate)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Follow-up</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.followUpDate)}</dd></div>
                </dl>
                <div className="mt-4 flex justify-end">
                  {isInterviewed && <Button type="button" className="gap-2" isLoading={processingId === placement.id} disabled={processingId !== null} onClick={() => void confirmHire(placement)}><CheckCircle2 className="h-4 w-4" />Confirm hire</Button>}
                  {isHired && <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"><CheckCircle2 className="h-4 w-4" />Hired</div>}
                  {!isHired && !isInterviewed && <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><Clock className="h-4 w-4" />Awaiting interview completion</div>}
                </div>
              </article>;
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
