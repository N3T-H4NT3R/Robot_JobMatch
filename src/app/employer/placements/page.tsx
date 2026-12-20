"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { useAppDialog } from "@/components/ui/useAppDialog";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { resolveMediaUrl } from "@/lib/api/services/media-url";
import { Briefcase, Building2, CalendarDays, CheckCircle2, Clock, MapPin, Minus } from "lucide-react";
import { toast } from "react-toastify";

type HistoryRecord = Record<string, unknown>;
type PlacementView = {
  id: number;
  historyId: number | null;
  professionalId: number;
  professionalName: string;
  professionalPhoto: string;
  organizationName: string;
  organizationLogo: string;
  position: string;
  interviewDate: string;
  location: string;
  stage: string;
  startDate: string;
  endDate: string;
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

function applicationGroupKey(application: JobApplication) {
  return `${application.professional}:${application.organization}`;
}

function historyGroupKey(row: HistoryRecord) {
  const professionalId = relatedId(row.professional);
  const organizationId = relatedId(row.organization ?? row.employer);
  return professionalId && organizationId ? `${professionalId}:${organizationId}` : "";
}

function matchHistoryToApplications(applications: JobApplication[], history: HistoryRecord[]) {
  const matches = new Map<number, HistoryRecord>();
  const usedHistory = new Set<HistoryRecord>();

  // Explicit application relationships are authoritative and must be matched first.
  for (const application of applications) {
    const event = history
      .filter((row) => relatedId(row.application) === String(application.id))
      .sort((left, right) => {
        const ended = (row: HistoryRecord) => /end/i.test(valueText(row, ["history_type", "event_type", "action", "employment_status", "status"]));
        if (ended(left) !== ended(right)) return ended(left) ? -1 : 1;
        return 0;
      })[0];
    if (event) {
      matches.set(application.id, event);
      usedHistory.add(event);
    }
  }

  // Some history responses omit the application relation. Match those rows one-to-one
  // within each candidate/organization pair so an ended event cannot be reused.
  const applicationGroups = new Map<string, JobApplication[]>();
  for (const application of applications) {
    if (matches.has(application.id)) continue;
    const key = applicationGroupKey(application);
    applicationGroups.set(key, [...(applicationGroups.get(key) ?? []), application]);
  }
  const historyGroups = new Map<string, HistoryRecord[]>();
  for (const event of history) {
    if (usedHistory.has(event)) continue;
    const key = historyGroupKey(event);
    if (key) historyGroups.set(key, [...(historyGroups.get(key) ?? []), event]);
  }

  for (const [key, groupApplications] of applicationGroups) {
    const groupHistory = historyGroups.get(key) ?? [];
    const chronologicalApplications = [...groupApplications].sort((left, right) =>
      new Date(right.interview_date ?? right.request_date).getTime() - new Date(left.interview_date ?? left.request_date).getTime()
    );
    chronologicalApplications.forEach((application, index) => {
      const event = groupHistory[index];
      if (event) matches.set(application.id, event);
    });
  }

  return matches;
}

function toPlacement(application: JobApplication, event?: HistoryRecord): PlacementView {
  const eventType = valueText(event ?? {}, ["history_type_display", "history_type", "event_type", "action", "employment_status", "status"])
    .toLowerCase().replace(/[^a-z]/g, "");
  const isUnhired = eventType.includes("unhir") || eventType.includes("notemployed");
  const isEmploymentEnded = !isUnhired && eventType.includes("end");
  const historyConfirmsHire = eventType.includes("hired") || eventType.includes("commenced") || eventType.includes("employed");
  const applicationConfirmsHire = application.status.toLowerCase().includes("hir");
  const isHired = !isUnhired && !isEmploymentEnded && (event ? historyConfirmsHire : applicationConfirmsHire);
  const description = application.description.trim();
  return {
    id: application.id,
    historyId: event && Number.isInteger(Number(event.id)) ? Number(event.id) : null,
    professionalId: application.professional,
    professionalName: application.professional_name || `Professional #${application.professional}`,
    professionalPhoto: resolveMediaUrl(valueText(event ?? {}, ["professional_profile", "professional_photo"])),
    organizationName: application.organization_name || "Organization",
    organizationLogo: resolveMediaUrl(valueText(event ?? {}, ["organization_logo", "organazation_logo"])),
    position: description && description.toLowerCase() !== "interview request" ? description : "",
    interviewDate: application.proposed_interview_date || application.interview_date || valueText(event ?? {}, ["interview_date", "scheduled_interview_date"]),
    location: application.address || application.meeting_link || valueText(event ?? {}, ["location", "address", "work_location"]),
    stage: isUnhired ? "Unhired" : isEmploymentEnded ? "Employment ended" : isHired ? "Hired" : application.status.replaceAll("_", " "),
    startDate: valueText(event ?? {}, ["employment_start_date", "start_date", "hired_at"]),
    endDate: valueText(event ?? {}, ["end_date", "employment_end_date"]),
    followUpDate: valueText(event ?? {}, ["follow_up_date", "followup_date", "follow_up_at"]),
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
    const interviewApplications = applicationsResult.value
      .filter((application) => application.request_type === "interview" && !["declined", "expired"].includes(application.status));
    const historyByApplication = matchHistoryToApplications(interviewApplications, history);
    const rows = interviewApplications
      .map((application) => toPlacement(application, historyByApplication.get(application.id)))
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

  const confirmEmploymentEnded = async (placement: PlacementView) => {
    if (placement.historyId === null || !await confirm({
      title: "Confirm employment ended",
      description: `Mark ${placement.professionalName}'s employment at ${placement.organizationName} as ended?`,
      confirmLabel: "Confirm",
    })) return;
    setProcessingId(placement.id);
    setError("");
    try {
      await recruitmentService.endEmployment(placement.historyId);
      await loadPlacements(false);
      toast.success(`Employment for ${placement.professionalName} marked as ended.`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not update the employment status.";
      setError(message);
      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  const getStageColor = (stage: string) => {
    if (/employment ended/i.test(stage)) return "bg-slate-100 text-slate-700";
    if (stage === "Unhired") return "bg-red-50 text-red-700";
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
              const isUnhired = placement.stage === "Unhired";
              const isInterviewed = placement.stage === "interviewed";
              const isEmploymentEnded = /employment ended/i.test(placement.stage);
              return <article key={placement.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-primary-200 hover:shadow-md sm:p-6">
                <div className="mb-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-50 text-sm font-semibold text-primary-800">
                      {placement.professionalPhoto ? <span role="img" aria-label={`${placement.professionalName} profile photo`} className="h-full w-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${placement.professionalPhoto}")` }} /> : placement.professionalName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0"><h2 className="text-lg font-bold text-slate-900">{placement.professionalName}</h2><p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">{placement.organizationLogo ? <span role="img" aria-label={`${placement.organizationName} logo`} className="h-5 w-5 shrink-0 rounded-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${placement.organizationLogo}")` }} /> : <Building2 className="h-4 w-4 shrink-0" />}<span>{placement.organizationName}</span>{placement.position && <><span aria-hidden="true">·</span><span>{placement.position}</span></>}</p></div>
                  </div>
                  {!isEmploymentEnded && <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${getStageColor(placement.stage)}`}>{placement.stage}</span>}
                </div>
                <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
                  {placement.interviewDate && <div><dt className="text-xs text-slate-500">Interview date</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.interviewDate)}</dd></div>}
                  {placement.location && <div><dt className="text-xs text-slate-500">Location</dt><dd className="mt-1 flex items-center gap-1 font-medium text-slate-900"><MapPin className="h-3.5 w-3.5 shrink-0" />{placement.location}</dd></div>}
                  {placement.startDate && <div><dt className="text-xs text-slate-500">Start date</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.startDate)}</dd></div>}
                  <div><dt className="text-xs text-slate-500">End date</dt><dd className="mt-1 flex items-center gap-1 font-medium text-slate-900">{placement.endDate ? formatDate(placement.endDate) : <Minus className="h-4 w-4 text-slate-400" aria-label="No end date" />}</dd></div>
                  {placement.followUpDate && <div><dt className="text-xs text-slate-500">Follow-up</dt><dd className="mt-1 font-medium text-slate-900">{formatDate(placement.followUpDate)}</dd></div>}
                </dl>
                <div className="mt-4 flex justify-stretch sm:justify-end">
                  {isInterviewed && <Button type="button" className="gap-2" isLoading={processingId === placement.id} disabled={processingId !== null} onClick={() => void confirmHire(placement)}><CheckCircle2 className="h-4 w-4" />Confirm hire</Button>}
                  {isHired && <Button type="button" variant="danger" className="w-full bg-pink-600 hover:bg-pink-700 sm:w-48" disabled={processingId !== null || placement.historyId === null} isLoading={processingId === placement.id} onClick={() => void confirmEmploymentEnded(placement)}>Employment ended</Button>}
                  {isEmploymentEnded && <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700"><CheckCircle2 className="h-4 w-4" />Employment ended</div>}
                  {isUnhired && <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Did not pass the interview</div>}
                  {!isHired && !isUnhired && !isInterviewed && !isEmploymentEnded && <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><Clock className="h-4 w-4" />Awaiting interview completion</div>}
                </div>
              </article>;
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
