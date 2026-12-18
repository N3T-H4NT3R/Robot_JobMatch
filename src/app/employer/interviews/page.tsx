"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { availabilityErrorMessage, professionalsService, type ProfessionalProfile } from "@/lib/api/services/professionals";
import { Calendar, CheckCircle2, CheckSquare, Clock, MapPin, User } from "lucide-react";
import { toast } from "react-toastify";
import { useAppDialog } from "@/components/ui/useAppDialog";

type Decision = "hired" | "rejected";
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
  const historyByProfessionalOrganization = new Map<string, HistoryRecord>();
  for (const row of rows) {
    const applicationId = relationId(row.application);
    if (applicationId && !historyByApplication.has(applicationId)) historyByApplication.set(applicationId, row);
    const professionalId = relationId(row.professional);
    const organizationId = relationId(row.organization ?? row.employer);
    if (professionalId && organizationId) {
      const key = `${professionalId}:${organizationId}`;
      if (!historyByProfessionalOrganization.has(key)) historyByProfessionalOrganization.set(key, row);
    }
  }
  const decisions: Record<number, Decision> = {};
  const interviews = applications.map((application) => {
    const event = historyByApplication.get(String(application.id)) ??
      historyByProfessionalOrganization.get(`${application.professional}:${application.organization}`);
    const eventType = String(event?.history_type ?? event?.event_type ?? event?.action ?? event?.status ?? "").toLowerCase();
    if (eventType.includes("hire")) decisions[application.id] = "hired";
    const professionalName = application.professional_name || historyProfessionalName(event);
    return professionalName ? { ...application, professional_name: professionalName } : application;
  });
  return { interviews, decisions };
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
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [availabilityStatuses, setAvailabilityStatuses] = useState<Record<number, ProfessionalProfile["availability_status"]>>({});
  const { confirm, prompt, dialog } = useAppDialog();

  const loadInterviews = useCallback(async () => {
    const [rows, history] = await Promise.all([
      recruitmentService.organizationApplications(),
      recruitmentService.professionalHistory(),
    ]);
    const interviewRows = rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested");
    const enriched = enrichInterviews(interviewRows, history);
    setInterviews(enriched.interviews);
    setDecisions((current) => ({ ...current, ...enriched.decisions }));
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([recruitmentService.organizationApplications(), recruitmentService.professionalHistory()])
      .then(async ([rows, history]) => {
        if (active) {
          const interviewRows = rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested");
          const enriched = enrichInterviews(interviewRows, history);
          setInterviews(enriched.interviews);
          setDecisions(enriched.decisions);
          const profileEntries = await Promise.all(enriched.interviews
            .filter((application) => enriched.decisions[application.id] === "hired")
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

  const changeCandidateAvailability = async (application: JobApplication, availability: "available") => {
    const currentAvailability = availabilityStatuses[application.id] ?? "employed";
    if (currentAvailability === availability) return;
    const typedName = await prompt({
      title: "Confirm availability change",
      description: `To change ${application.professional_name} from ${currentAvailability} to ${availability}, enter the candidate’s full name.`,
      inputLabel: `Type “${application.professional_name}” to confirm`,
      inputPlaceholder: "Candidate full name",
      confirmLabel: "Set as available",
      required: true,
    });
    const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    if (!typedName || normalizeName(typedName) !== normalizeName(application.professional_name)) {
      if (typedName !== null) toast.error("The name didn’t match. Availability was not changed.");
      return;
    }
    setProcessingId(application.id);
    setError("");
    try {
      await professionalsService.changeAvailability(application.professional, availability);
      setAvailabilityStatuses((current) => ({ ...current, [application.id]: availability }));
      toast.success(`${application.professional_name} is now ${availability}.`);
    } catch (reason) {
      const message = availabilityErrorMessage(reason, "Could not update candidate availability.");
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
        await recruitmentService.markHired(application.id);
        setDecisions((current) => ({ ...current, [application.id]: "hired" }));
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
        await recruitmentService.respond(application.id, { action: "declined" });
        setDecisions((current) => ({ ...current, [application.id]: "rejected" }));
        toast.success(`${application.professional_name} was rejected.`);
      }
    } catch (reason: unknown) {
      const message = reason instanceof Error ? reason.message : "Could not update this interview.";
      setError(message);
      toast.error(message);
    } finally {
      setProcessingId(null);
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
              const hasRescheduleRequest = interview.request_type === "reschedule_requested" || interview.status === "reschedule_requested";
              const isBusy = processingId === interview.id;

              return (
                <article key={interview.id} className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row">
                  <div className="flex-1 space-y-4">
                    <div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        decision === "hired"
                          ? "bg-emerald-100 text-emerald-700"
                          : hasRescheduleRequest
                          ? "bg-primary-100 text-primary-800"
                          : interview.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : isAccepted || isInterviewed
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-700"
                      }`}>
                        {decision === "hired" ? "Hired" : hasRescheduleRequest ? "Reschedule requested" : isAccepted ? "Accepted" : isInterviewed ? "Interviewed" : interview.status}
                      </span>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">{interview.description || "Interview request"}</h2>
                      <p className="mt-1 flex items-center gap-1 text-sm font-medium text-primary-600">
                        <User className="h-4 w-4" /> {interview.professional_name}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 pt-2">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Calendar className="h-4 w-4 text-slate-400" /> Requested {formatDate(interview.request_date)}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Clock className="h-4 w-4 text-slate-400" /> Response deadline {formatDate(interview.deadline)}
                      </div>
                      {interview.address && (
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <MapPin className="h-4 w-4 text-slate-400" /> {interview.address}
                        </div>
                      )}
                      {interview.meeting_link && (
                        <a className="text-sm font-medium text-primary-700 underline" href={interview.meeting_link} target="_blank" rel="noreferrer">Open meeting link</a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col justify-center gap-2 border-t border-slate-100 pt-4 md:w-52 md:self-stretch md:border-l md:border-t-0 md:pl-6 md:pt-0">
                    {hasRescheduleRequest && !decision && <>
                      <div className="rounded-lg bg-primary-50 p-3 text-center text-primary-700">
                        <Clock className="mx-auto mb-1 h-6 w-6" />
                        <p className="text-sm font-medium">Reschedule requested</p>
                      </div>
                      <Button size="sm" onClick={() => void runAction(interview, "approve-reschedule")} isLoading={isBusy} className="w-full">Approve reschedule</Button>
                      <Button size="sm" onClick={() => void runAction(interview, "reject-reschedule")} isLoading={isBusy} variant="danger" className="w-full">Reject reschedule</Button>
                    </>}

                    {interview.status === "pending" && !hasRescheduleRequest && !decision && <>
                      <div className="rounded-lg bg-amber-50 p-3 text-center text-amber-700">
                        <Clock className="mx-auto mb-1 h-6 w-6" />
                        <p className="text-sm font-medium">Awaiting Review</p>
                      </div>
                      <Button size="sm" onClick={() => void runAction(interview, "accepted")} isLoading={isBusy} className="w-full">Accept</Button>
                      <Button size="sm" onClick={() => void runAction(interview, "rejected")} isLoading={isBusy} variant="danger" className="w-full">Reject</Button>
                    </>}

                    {isAccepted && !hasRescheduleRequest && !decision && (
                      <>
                        <div className="mb-1 rounded-lg bg-emerald-50 p-3 text-center text-emerald-700">
                          <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                          <p className="text-sm font-medium">Accepted</p>
                        </div>
                        <Button size="sm" onClick={() => void runAction(interview, "complete")} isLoading={isBusy} className="w-full">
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
                        <Button size="sm" onClick={() => void runAction(interview, "hired")} isLoading={isBusy} variant="secondary" className="w-full">Hire</Button>
                        <Button size="sm" onClick={() => void runAction(interview, "rejected")} isLoading={isBusy} variant="danger" className="w-full">Reject</Button>
                      </>
                    )}

                    {decision && (
                      <>
                        <div className={`rounded-lg p-3 text-center ${decision === "hired" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                          <p className="text-sm font-medium">{decision === "hired" ? "Hired" : "Rejected"}</p>
                        </div>
                        {decision === "hired" && <>
                          <div className="space-y-1.5 text-left">
                            <p className="text-xs font-medium text-slate-500">Current availability</p>
                            <p className="text-sm font-semibold capitalize text-slate-800">{availabilityStatuses[interview.id] ?? "employed"}</p>
                            {availabilityStatuses[interview.id] === "employed" && <select aria-label={`Change availability for ${interview.professional_name}`} value="" disabled={isBusy} onChange={() => void changeCandidateAvailability(interview, "available")} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800">
                              <option value="" disabled>Choose a change</option>
                              <option value="available">Make available</option>
                            </select>}
                          </div>
                        </>}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {dialog}
      </div>
    </DashboardLayout>
  );
}
