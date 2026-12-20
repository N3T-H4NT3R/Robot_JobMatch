"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { professionalsService, type ProfessionalProfile } from "@/lib/api/services/professionals";
import { Calendar, CheckCircle2, CheckSquare, Clock, FileText, MapPin, User, Video } from "lucide-react";
import { toast } from "react-toastify";
import { useAppDialog } from "@/components/ui/useAppDialog";

type Decision = "hired" | "unhired" | "rejected" | "employment-ended";
type InterviewAction = "complete" | "accepted" | Decision | "approve-reschedule" | "reject-reschedule";
type HistoryRecord = Record<string, unknown>;

function record(value: unknown): HistoryRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as HistoryRecord : null;
}

function historyRows(value: unknown): HistoryRecord[] {
  if (Array.isArray(value)) return value.map(record).filter((row): row is HistoryRecord => row !== null);
  const row = record(value);
  if (!row) return [];
  for (const key of ["results", "professional_history", "history", "data"]) {
    if (row[key] !== undefined) return historyRows(row[key]);
  }
  return [row];
}

function matchingHistoryRecord(history: unknown, application: JobApplication, historyType: string) {
  const expectedType = historyType.toLowerCase().replace(/[^a-z]/g, "");
  return historyRows(history).find((row) => {
    const rowType = String(row.history_type_display ?? row.history_type ?? row.event_type ?? row.action ?? row.status ?? "").toLowerCase().replace(/[^a-z]/g, "");
    const sameApplication = relationId(row.application) === String(application.id);
    const samePeople = relationId(row.professional) === String(application.professional)
      && relationId(row.organization ?? row.employer) === String(application.organization);
    return (sameApplication || samePeople) && rowType.includes(expectedType);
  });
}

function relationId(value: unknown): string | null {
  if (typeof value === "number" || typeof value === "string") return String(value);
  const related = record(value);
  return related && (typeof related.id === "number" || typeof related.id === "string") ? String(related.id) : null;
}

function historyProfessionalName(history: HistoryRecord | undefined) {
  if (!history) return "";
  const professional = record(history.professional);
  const user = record(professional?.user);
  for (const value of [history.professional_name, history.full_name, history.name, professional?.full_name, professional?.name, user?.full_name, user?.name]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  for (const person of [professional, user, history]) {
    if (!person) continue;
    const fullName = [person.first_name, person.middle_name, person.last_name]
      .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
      .join(" ");
    if (fullName) return fullName;
  }
  return "";
}

function professionalProfileName(profile: ProfessionalProfile) {
  if (profile.full_name?.trim()) return profile.full_name.trim();
  const user = typeof profile.user === "object" ? profile.user : null;
  return [profile.first_name ?? user?.first_name, user?.middle_name, profile.last_name ?? user?.last_name]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .join(" ");
}

function enrichInterviews(applications: JobApplication[], history: unknown) {
  const rows = historyRows(history);
  const historyByApplication = new Map<string, HistoryRecord>();
  const historyByProfessionalOrganization = new Map<string, HistoryRecord[]>();
  for (const row of rows) {
    const applicationId = relationId(row.application);
    if (applicationId && !historyByApplication.has(applicationId)) historyByApplication.set(applicationId, row);
    const professionalId = relationId(row.professional);
    const organizationId = relationId(row.organization ?? row.employer);
    if (professionalId && organizationId) {
      const key = `${professionalId}:${organizationId}`;
      const matchingRows = historyByProfessionalOrganization.get(key) ?? [];
      matchingRows.push(row);
      historyByProfessionalOrganization.set(key, matchingRows);
    }
  }
  const applicationsByProfessionalOrganization = new Map<string, JobApplication[]>();
  for (const application of applications) {
    const key = `${application.professional}:${application.organization}`;
    const matchingApplications = applicationsByProfessionalOrganization.get(key) ?? [];
    matchingApplications.push(application);
    applicationsByProfessionalOrganization.set(key, matchingApplications);
  }
  const decisions: Record<number, Decision> = {};
  const employmentHistoryIds: Record<number, number> = {};
  const interviews = applications.map((application) => {
    const pairKey = `${application.professional}:${application.organization}`;
    const pairApplications = applicationsByProfessionalOrganization.get(pairKey) ?? [];
    const pairHistory = historyByProfessionalOrganization.get(pairKey) ?? [];
    const event = historyByApplication.get(String(application.id))
      ?? (pairApplications.length === 1 ? pairHistory[0] : undefined);
    const eventType = String(event?.history_type_display ?? event?.history_type ?? event?.event_type ?? event?.action ?? event?.status ?? "").toLowerCase().replace(/[^a-z]/g, "");
    if (eventType.includes("unhir")) decisions[application.id] = "unhired";
    else if (eventType.includes("employmentended")) decisions[application.id] = "employment-ended";
    else if (eventType.includes("hired")) decisions[application.id] = "hired";
    const historyId = Number(event?.id);
    if (Number.isInteger(historyId) && historyId > 0 && !eventType.includes("unhir") && (eventType.includes("hired") || eventType.includes("employmentended"))) {
      employmentHistoryIds[application.id] = historyId;
    }
    const professionalName = application.professional_name || historyProfessionalName(event);
    return professionalName ? { ...application, professional_name: professionalName } : application;
  });
  return { interviews, decisions, employmentHistoryIds };
}

function isUnhiredInterview(application: JobApplication, decisions: Record<number, Decision>) {
  const status = application.status.toLowerCase().replaceAll("_", " ");
  return decisions[application.id] !== "hired"
    && decisions[application.id] !== "employment-ended"
    && status !== "hired"
    && status !== "employment ended";
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function EmployerInterviewsPage() {
  const [interviews, setInterviews] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [processingAction, setProcessingAction] = useState<InterviewAction | null>(null);
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [availabilityStatuses, setAvailabilityStatuses] = useState<Record<number, ProfessionalProfile["availability_status"]>>({});
  const [employmentHistoryIds, setEmploymentHistoryIds] = useState<Record<number, number>>({});
  const [employmentEndApplication, setEmploymentEndApplication] = useState<JobApplication | null>(null);
  const [employmentEndConfirmName, setEmploymentEndConfirmName] = useState("");
  const { confirm, dialog } = useAppDialog();

  const loadInterviews = useCallback(async () => {
    const [rows, history] = await Promise.all([
      recruitmentService.organizationApplications(),
      recruitmentService.professionalHistory(),
    ]);
    const interviewRows = rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested");
    const enriched = enrichInterviews(interviewRows, history);
    setInterviews(enriched.interviews.filter((application) => isUnhiredInterview(application, enriched.decisions)));
    setDecisions((current) => ({ ...current, ...enriched.decisions }));
    setEmploymentHistoryIds((current) => ({ ...current, ...enriched.employmentHistoryIds }));
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([recruitmentService.organizationApplications(), recruitmentService.professionalHistory()])
      .then(async ([rows, history]) => {
        if (active) {
          const interviewRows = rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested");
          const enriched = enrichInterviews(interviewRows, history);
          setInterviews(enriched.interviews.filter((application) => isUnhiredInterview(application, enriched.decisions)));
          setDecisions(enriched.decisions);
          setEmploymentHistoryIds(enriched.employmentHistoryIds);
          const profileEntries = await Promise.all(enriched.interviews
            .filter((application) => enriched.decisions[application.id] === "hired" || enriched.decisions[application.id] === "employment-ended")
            .map(async (application) => {
              try {
                const profile = await professionalsService.adminProfile(application.professional);
                return {
                  applicationId: application.id,
                  availability: profile.availability_status,
                  fullName: professionalProfileName(profile),
                };
              } catch {
                return null;
              }
            }));
          const loadedProfiles = profileEntries.flatMap((entry) => entry ? [entry] : []);
          if (!active) return;
          const profilesByApplication = new Map(loadedProfiles.map((entry) => [entry.applicationId, entry]));
          setAvailabilityStatuses(Object.fromEntries(loadedProfiles.map((entry) => [entry.applicationId, entry.availability])));
          setInterviews((current) => current.map((application) => {
            const fullName = profilesByApplication.get(application.id)?.fullName;
            return fullName ? { ...application, professional_name: fullName } : application;
          }));
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load interviews.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const submitEmploymentEnd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!employmentEndApplication) return;
    let historyId = employmentHistoryIds[employmentEndApplication.id];
    if (!historyId) {
      try {
        const activeHire = matchingHistoryRecord(
          await recruitmentService.professionalHistory(),
          employmentEndApplication,
          "hired",
        );
        const resolvedId = Number(activeHire?.id);
        if (Number.isInteger(resolvedId) && resolvedId > 0) {
          historyId = resolvedId;
          setEmploymentHistoryIds((current) => ({ ...current, [employmentEndApplication.id]: resolvedId }));
        }
      } catch {
        // The confirmation form will report the missing history record below.
      }
    }
    if (!historyId) {
      setError("Could not find the hired employment history record. Refresh the page and try again.");
      return;
    }
    const nameParts = employmentEndApplication.professional_name.trim().split(/\s+/);
    const confirmationName = [nameParts[0], nameParts.at(-1)].filter(Boolean).join(" ");
    const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    if (normalizeName(employmentEndConfirmName) !== normalizeName(confirmationName)) {
      setError("The name does not match the candidate.");
      return;
    }

    setProcessingId(employmentEndApplication.id);
    setError("");
    try {
      await recruitmentService.endEmployment(historyId);
      setAvailabilityStatuses((current) => ({ ...current, [employmentEndApplication.id]: "available" }));
      setDecisions((current) => ({ ...current, [employmentEndApplication.id]: "employment-ended" }));
      setEmploymentEndApplication(null);
      setEmploymentEndConfirmName("");
      toast.success(`Employment ended for ${employmentEndApplication.professional_name}.`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not end employment.";
      setError(message);
      toast.error(message);
    } finally {
      setProcessingId(null);
    }
  };

  const runAction = async (application: JobApplication, action: InterviewAction) => {
    const confirmation = action === "complete"
      ? "Mark this interview as complete?"
      : action === "accepted"
        ? `Accept the interview request from ${application.professional_name}?`
        : action === "approve-reschedule"
          ? `Approve the requested interview reschedule for ${application.professional_name}?`
          : action === "reject-reschedule"
            ? `Reject the requested interview reschedule for ${application.professional_name}?`
      : action === "hired"
        ? `Hire ${application.professional_name}?`
        : `Reject ${application.professional_name}?`;
    if (!await confirm({ title: action === "complete" ? "Complete interview" : action === "accepted" ? "Accept interview request" : action === "approve-reschedule" ? "Approve reschedule" : action === "reject-reschedule" ? "Reject reschedule" : action === "hired" ? "Confirm hire" : "Confirm rejection", description: confirmation, confirmLabel: action === "complete" ? "Mark complete" : action === "accepted" ? "Accept request" : action === "approve-reschedule" ? "Approve reschedule" : action === "reject-reschedule" ? "Reject reschedule" : action === "hired" ? "Hire candidate" : "Reject candidate", danger: action === "rejected" || action === "reject-reschedule" })) return;

    setProcessingId(application.id);
    setProcessingAction(action);
    setError("");
    try {
      if (action === "complete") {
        await recruitmentService.completeInterview(application.id);
        await loadInterviews();
        toast.success("Interview marked as interviewed.");
      } else if (action === "accepted") {
        await recruitmentService.respond(application.id, { action: "accepted" });
        await loadInterviews();
        toast.success(`Interview request from ${application.professional_name} accepted.`);
      } else if (action === "approve-reschedule" || action === "reject-reschedule") {
        await recruitmentService.reviewReschedule(application.id, action === "approve-reschedule" ? "approve" : "reject");
        await loadInterviews();
        toast.success(action === "approve-reschedule" ? "Reschedule request approved." : "Reschedule request rejected.");
      } else if (action === "hired") {
        const result = await recruitmentService.markHired(application.id);
        if (result.history?.id) {
          const historyId = result.history.id;
          setEmploymentHistoryIds((current) => ({ ...current, [application.id]: historyId }));
        }
        setDecisions((current) => ({ ...current, [application.id]: "hired" }));
        try {
          await loadInterviews();
        } catch {
          // The hire is saved even if history details cannot be refreshed immediately.
        }
        try {
          const profile = await professionalsService.adminProfile(application.professional);
          setAvailabilityStatuses((current) => ({ ...current, [application.id]: profile.availability_status }));
          const fullName = professionalProfileName(profile);
          if (fullName) {
            setInterviews((current) => current.map((item) => item.id === application.id ? { ...item, professional_name: fullName } : item));
          }
        } catch {
          // The hire is saved even if the availability details cannot be refreshed.
        }
        toast.success(`${application.professional_name} marked as hired.`);
      } else {
        await recruitmentService.markUnhired(application.id);
        setDecisions((current) => ({ ...current, [application.id]: "unhired" }));
        toast.success(`${application.professional_name} was rejected.`);
      }
    } catch (reason: unknown) {
      if (action === "approve-reschedule" || action === "reject-reschedule") {
        try {
          const rows = await recruitmentService.organizationApplications();
          const refreshedApplication = rows.find((item) => item.id === application.id);
          if (refreshedApplication && refreshedApplication.reschedule_pending === false) {
            const interviewRows = rows.filter((item) => item.request_type === "interview" || item.request_type === "reschedule_requested");
            const enriched = enrichInterviews(interviewRows, await recruitmentService.professionalHistory());
            setInterviews(enriched.interviews.filter((item) => isUnhiredInterview(item, enriched.decisions)));
            setDecisions((current) => ({ ...current, ...enriched.decisions }));
            toast.success(action === "approve-reschedule" ? "Reschedule request approved." : "Reschedule request rejected.");
            return;
          }
        } catch {
          // Preserve the original review error if the confirmation refresh also fails.
        }
      }
      if (action === "rejected" && reason instanceof Error && /hiring decision has already been recorded for this application/i.test(reason.message)) {
        setError("");
        try {
          await loadInterviews();
          toast.info("A hiring decision was already recorded.");
          return;
        } catch {
          // Preserve the server response if the refresh also fails.
        }
      }
      if (action === "hired" && reason instanceof Error && /already been hired by your organization/i.test(reason.message)) {
        setDecisions((current) => ({ ...current, [application.id]: "hired" }));
        setAvailabilityStatuses((current) => ({ ...current, [application.id]: "employed" }));
        setError("");
        try {
          const activeHire = matchingHistoryRecord(await recruitmentService.professionalHistory(), application, "hired");
          const historyId = Number(activeHire?.id);
          if (Number.isInteger(historyId) && historyId > 0) setEmploymentHistoryIds((current) => ({ ...current, [application.id]: historyId }));
        } catch {
          // The hire endpoint already confirmed the candidate is hired.
        }
        toast.success(`${application.professional_name} is already marked as hired.`);
        return;
      }
      const message = reason instanceof Error ? reason.message : "Could not update this interview.";
      setError(message);
      toast.error(message);
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout role="employer">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-1/4 rounded bg-slate-200" />
          <div className="h-40 rounded-xl bg-slate-200" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="employer">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Interview Management</h1>
          <p className="mt-1 text-sm text-slate-500">Track your interview requests and candidate responses.</p>
        </header>

        {error && !/you do not have permission to perform this action/i.test(error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {interviews.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No interview requests found.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {interviews.map((interview) => {
              const decision = decisions[interview.id];
              const isAccepted = interview.status === "accepted";
              const isInterviewed = interview.status === "interviewed";
              const isEmploymentEnded = decision === "employment-ended";
              const hasRescheduleRequest = interview.reschedule_pending === true || interview.request_type === "reschedule_requested" || interview.status === "reschedule_requested";
              const isBusy = processingId === interview.id;
              const actionIsBusy = (action: InterviewAction) => isBusy && processingAction === action;
              const scheduledDate = interview.proposed_interview_date || interview.interview_date;
              const hasDifferentOriginalDate = Boolean(interview.proposed_interview_date && interview.interview_date && interview.proposed_interview_date !== interview.interview_date);

              return (
                <article key={interview.id} className="group flex flex-col gap-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6 md:flex-row">
                  <div className="flex-1 space-y-4">
                    <div>
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${
                        decision === "hired"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : isEmploymentEnded
                            ? "bg-slate-50 text-slate-700 ring-slate-200"
                          : hasRescheduleRequest
                          ? "bg-primary-50 text-primary-700 ring-primary-200"
                          : interview.status === "pending"
                          ? "bg-amber-50 text-amber-700 ring-amber-200"
                          : isAccepted || isInterviewed
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-50 text-slate-700 ring-slate-200"
                      }`}>
                        {decision === "hired" ? "Hired" : decision === "unhired" ? "Unhired" : isEmploymentEnded ? "Employment ended" : hasRescheduleRequest ? "Reschedule requested" : isAccepted ? "Accepted" : isInterviewed ? "Interviewed" : interview.status}
                      </span>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">Interview request</h2>
                      <p className="mt-1 flex items-center gap-2 text-sm font-medium text-primary-700">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-50"><User className="h-4 w-4" /></span>{interview.professional_name}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      {scheduledDate && <div className="flex items-start gap-3 rounded-xl border border-primary-100 bg-primary-50/70 p-3.5 sm:col-span-2">
                        <span className="rounded-lg bg-white p-2 text-primary-700 shadow-sm"><Calendar className="h-4 w-4" /></span>
                        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{interview.proposed_interview_date ? "Proposed interview date" : "Interview date"}</p><p className="mt-0.5 text-sm font-semibold text-slate-900">{formatDate(scheduledDate)}</p>
                          {hasDifferentOriginalDate && <p className="mt-1 text-xs text-slate-500">Original date: {formatDate(interview.interview_date!)}</p>}
                        </div>
                      </div>}
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs font-medium text-slate-500">Requested</p><p className="mt-0.5 break-words text-sm text-slate-700">{formatDate(interview.request_date)}</p></div></div>
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs font-medium text-slate-500">Response deadline</p><p className="mt-0.5 break-words text-sm text-slate-700">{formatDate(interview.deadline)}</p></div></div>
                      {interview.address && <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs font-medium text-slate-500">Location</p><p className="mt-0.5 break-words text-sm text-slate-700">{interview.address}</p></div></div>}
                      {interview.meeting_link && <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3"><Video className="h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs font-medium text-slate-500">Meeting link</p><a className="mt-0.5 block break-all text-sm font-semibold text-primary-700 underline decoration-primary-300 underline-offset-4 hover:text-primary-900" href={interview.meeting_link} target="_blank" rel="noreferrer">{interview.meeting_link}</a></div></div>}
                      {interview.description?.trim() && interview.description.trim().toLowerCase() !== "interview request" && <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-white p-3 sm:col-span-2"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div className="min-w-0"><p className="text-xs font-medium text-slate-500">Request details</p><p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-700">{interview.description}</p></div></div>}
                    </div>
                  </div>

                  <div className="flex flex-col justify-center gap-2 border-t border-slate-100 pt-4 md:w-52 md:shrink-0 md:self-stretch md:border-l md:border-t-0 md:pl-6 md:pt-0">
                    {hasRescheduleRequest && !decision && <>
                      <div className="rounded-lg bg-primary-50 p-3 text-center text-primary-700">
                        <Clock className="mx-auto mb-1 h-6 w-6" />
                        <p className="text-sm font-medium">Reschedule requested</p>
                      </div>
                      <Button size="sm" onClick={() => void runAction(interview, "approve-reschedule")} isLoading={actionIsBusy("approve-reschedule")} disabled={processingId !== null} className="w-full">Approve reschedule</Button>
                      <Button size="sm" onClick={() => void runAction(interview, "reject-reschedule")} isLoading={actionIsBusy("reject-reschedule")} disabled={processingId !== null} variant="danger" className="w-full">Reject reschedule</Button>
                    </>}

                    {interview.status === "pending" && !hasRescheduleRequest && !decision && <>
                      <div className="rounded-lg bg-amber-50 p-3 text-center text-amber-700">
                        <Clock className="mx-auto mb-1 h-6 w-6" />
                        <p className="text-sm font-medium">Awaiting Review</p>
                      </div>
                    </>}

                    {isAccepted && !hasRescheduleRequest && !decision && (
                      <>
                        <div className="mb-1 rounded-lg bg-emerald-50 p-3 text-center text-emerald-700">
                          <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                          <p className="text-sm font-medium">Accepted</p>
                        </div>
                        <Button size="sm" onClick={() => void runAction(interview, "complete")} isLoading={actionIsBusy("complete")} disabled={processingId !== null} className="w-full">
                          <CheckSquare className="mr-2 h-4 w-4" /> Complete the interview
                        </Button>
                      </>
                    )}

                    {isInterviewed && !hasRescheduleRequest && !decision && (
                      <>
                        <div className="rounded-lg bg-slate-100 p-3 text-center text-slate-700">
                          <CheckSquare className="mx-auto mb-1 h-6 w-6" />
                          <p className="text-sm font-medium">Interviewed</p>
                        </div>
                        <Button size="sm" onClick={() => void runAction(interview, "hired")} isLoading={actionIsBusy("hired")} disabled={processingId !== null} variant="secondary" className="w-full">Hire</Button>
                        <Button size="sm" onClick={() => void runAction(interview, "rejected")} isLoading={actionIsBusy("rejected")} disabled={processingId !== null} variant="danger" className="w-full">Reject</Button>
                      </>
                    )}

                    {decision && (
                      <>
                        <div className={`rounded-lg p-3 text-center ${decision === "hired" ? "bg-emerald-50 text-emerald-700" : isEmploymentEnded ? "bg-slate-100 text-slate-700" : "bg-red-50 text-red-700"}`}>
                          <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                          <p className="text-sm font-medium">{decision === "hired" ? "Hired" : decision === "unhired" ? "Unhired" : isEmploymentEnded ? "Employment ended" : "Rejected"}</p>
                        </div>
                        {decision === "hired" && (availabilityStatuses[interview.id] ?? "employed") === "employed" && <Button type="button" size="sm" className="w-full" disabled={isBusy} onClick={() => { setError(""); setEmploymentEndConfirmName(""); setEmploymentEndApplication(interview); }}>Employment ended</Button>}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {employmentEndApplication && (() => {
          const nameParts = employmentEndApplication.professional_name.trim().split(/\s+/);
          const confirmationName = [nameParts[0], nameParts.at(-1)].filter(Boolean).join(" ");
          const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
          const nameMatches = normalizeName(employmentEndConfirmName) === normalizeName(confirmationName);
          return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form onSubmit={submitEmploymentEnd} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-xl sm:p-6">
              <div><h2 className="text-lg font-bold text-slate-900">End employment?</h2><p className="mt-1 text-sm text-slate-600">Enter <mark className="rounded bg-amber-100 px-1 py-0.5 text-slate-900"><strong>{confirmationName}</strong></mark> to confirm ending employment.</p></div>
              <label className="block text-sm font-medium text-slate-700">Confirmation name<input autoFocus required value={employmentEndConfirmName} onChange={(event) => setEmploymentEndConfirmName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
              <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={processingId !== null} onClick={() => setEmploymentEndApplication(null)}>Cancel</Button><Button type="submit" variant="primary" disabled={!nameMatches} isLoading={processingId === employmentEndApplication.id}>Confirm ended</Button></div>
            </form>
          </div>;
        })()}
        {dialog}
      </div>
    </DashboardLayout>
  );
}
