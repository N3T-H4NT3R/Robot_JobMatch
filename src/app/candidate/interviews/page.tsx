"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { resolveMediaUrl } from "@/lib/api/services/media-url";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { todayISO } from "@/lib/date";
import { toast } from "react-toastify";
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  RefreshCw,
  X,
  XCircle,
} from "lucide-react";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function isInactiveError(error: unknown) {
  return error instanceof Error && /user is inactive/i.test(error.message);
}

function isPermissionError(error: unknown) {
  return (error instanceof BackendApiError && error.status === 403)
    || (error instanceof Error && /you do not have permission to perform this action/i.test(error.message));
}

function isTrackableInterview(application: JobApplication) {
  return application.request_type === "interview"
    || application.request_type === "reschedule_requested"
    || ["accepted", "interviewed", "hired", "declined", "rejected", "expired"].includes(application.status);
}

function interviewErrorMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  if (/integrityerror/i.test(message)) {
    return "The server couldn't complete this request. Please refresh the page and try again.";
  }
  return message;
}

export default function CandidateInterviewsPage() {
  const [interviews, setInterviews] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [declineId, setDeclineId] = useState<number | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [proposedDate, setProposedDate] = useState("");
  const [proposedTime, setProposedTime] = useState("");

  const loadInterviews = useCallback(async () => {
    try {
      const applications = await recruitmentService.professionalApplications();
      setInterviews(applications.filter(isTrackableInterview));
    } catch (failure) {
      if (!isInactiveError(failure)) throw failure;
    }
  }, []);

  useEffect(() => {
    let active = true;
    recruitmentService.professionalApplications()
      .then((applications) => {
        if (active) setInterviews(applications.filter(isTrackableInterview));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (!isInactiveError(reason) && !isPermissionError(reason)) setError(interviewErrorMessage(reason, "Could not load your interviews."));
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const respond = async (id: number, action: "accepted" | "declined", reason?: string) => {
    setProcessingId(id);
    setError("");
    try {
      await recruitmentService.respond(id, { action, ...(reason ? { reason } : {}) });
      toast.success(action === "accepted" ? "Interview invitation accepted." : "Interview invitation declined.");
      setInterviews((current) => current.map((interview) => interview.id === id ? { ...interview, status: action } : interview));
      setDeclineId(null);
      setDeclineReason("");
      // The response has succeeded. A follow-up list refresh may fail independently
      // (for example, if the session expires), so it must not turn the action into an error.
      void loadInterviews().catch(() => {});
    } catch (failure) {
      if (!isInactiveError(failure)) {
        const message = interviewErrorMessage(failure, "Could not update the interview invitation.");
        setError(message);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const requestReschedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rescheduleId === null) return;
    setProcessingId(rescheduleId);
    setError("");
    try {
      await recruitmentService.requestReschedule(rescheduleId, {
        reason: rescheduleReason.trim(),
        proposed_interview_date: `${proposedDate}T${proposedTime}`,
      });
      toast.success("Reschedule request sent.");
      setInterviews((current) => current.map((interview) => interview.id === rescheduleId
        ? { ...interview, status: "reschedule_requested", request_type: "reschedule_requested", reschedule_pending: true }
        : interview));
      setRescheduleId(null);
      setRescheduleReason("");
      setProposedDate("");
      setProposedTime("");
    } catch (failure) {
      if (!isInactiveError(failure)) {
        const message = interviewErrorMessage(failure, "Could not request a reschedule.");
        setError(message);
      }
    } finally {
      setProcessingId(null);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout role="candidate">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-1/4 rounded bg-slate-200" />
          <div className="h-40 rounded-xl bg-slate-200" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">My Interviews</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your interview invitations and schedules.</p>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {interviews.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">You have no interview requests.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {interviews.map((interview) => {
              const isPending = interview.status === "pending";
              const isAccepted = interview.status === "accepted";
              const hasPendingReschedule = interview.reschedule_pending === true;
              const isRescheduleRequested = hasPendingReschedule
                || interview.request_type === "reschedule_requested"
                || interview.status === "reschedule_requested";
              const isBusy = processingId === interview.id;
              const location = interview.meeting_link || interview.address;
              const scheduledInterviewDate = interview.proposed_interview_date || interview.interview_date;
              const organizationLogo = resolveMediaUrl(interview.organazation_logo || interview.organization_logo || "");

              return (
                <article key={interview.id} className="flex flex-col gap-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6 md:flex-row">
                  <div className="flex-1 space-y-4">
                    <div>
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${isRescheduleRequested ? "bg-primary-50 text-primary-700 ring-primary-200" : isPending ? "bg-amber-50 text-amber-700 ring-amber-200" : ["accepted", "interviewed", "hired"].includes(interview.status) ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : ["declined", "rejected", "expired"].includes(interview.status) ? "bg-red-50 text-red-700 ring-red-200" : "bg-slate-50 text-slate-700 ring-slate-200"}`}>
                        {isRescheduleRequested ? "Organization reschedule requested" : interview.status}
                      </span>
                      <h2 className="mt-2 flex items-center gap-2 text-xl font-bold text-slate-900">
                        {organizationLogo ? <span role="img" aria-label={`${interview.organization_name} logo`} className="h-8 w-8 shrink-0 rounded-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${organizationLogo}")` }} /> : <Building2 className="h-5 w-5 shrink-0 text-primary-600" />}
                        {interview.organization_name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      {scheduledInterviewDate && <div className="flex items-start gap-3 rounded-xl border border-primary-100 bg-primary-50/70 p-3.5 sm:col-span-2">
                        <span className="rounded-lg bg-white p-2 text-primary-700 shadow-sm"><Calendar className="h-4 w-4" /></span>
                        <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Interview date</p><p className="mt-0.5 text-sm font-semibold text-slate-900">{formatDate(scheduledInterviewDate)}</p></div>
                      </div>}
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div><p className="text-xs font-medium text-slate-500">Requested</p><p className="mt-0.5 text-sm text-slate-700">{formatDate(interview.request_date)}</p></div></div>
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div><p className="text-xs font-medium text-slate-500">Response deadline</p><p className="mt-0.5 text-sm text-slate-700">{formatDate(interview.deadline)}</p></div></div>
                      {interview.address && <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div><p className="text-xs font-medium text-slate-500">Location</p><p className="mt-0.5 text-sm text-slate-700">{interview.address}</p></div></div>}
                      {interview.meeting_link && <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3"><MapPin className="h-4 w-4 shrink-0 text-slate-400" /><a className="text-sm font-semibold text-primary-700 underline decoration-primary-300 underline-offset-4 hover:text-primary-900" href={interview.meeting_link} target="_blank" rel="noreferrer">Open meeting link</a></div>}
                    </div>

                    {interview.description?.trim() && interview.description.trim().toLowerCase() !== "interview request" && (
                      <div className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                        <FileText className="mt-0.5 h-4 w-4 text-slate-400" />
                        <p className="text-sm text-slate-600">{interview.description}</p>
                      </div>
                    )}
                    {!location && <p className="text-sm text-slate-500">No location or meeting link provided.</p>}
                  </div>

                  <div className="flex flex-col justify-center gap-2 border-t border-slate-100 pt-4 md:w-48 md:shrink-0 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                    {isRescheduleRequested && <div className="rounded-lg bg-primary-50 p-3 text-center text-primary-800"><RefreshCw className="mx-auto mb-1 h-6 w-6" /><p className="text-sm font-medium">Organization reschedule request pending</p></div>}
                    {isPending && !isRescheduleRequested && <>
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => void respond(interview.id, "accepted")} isLoading={isBusy}><Check className="mr-2 h-4 w-4" />Accept</Button>
                      <Button variant="outline" className="w-full border-red-200 text-red-600 hover:bg-red-50" onClick={() => setDeclineId(interview.id)} disabled={isBusy}><X className="mr-2 h-4 w-4" />Decline</Button>
                      <Button variant="ghost" className="w-full text-slate-600" onClick={() => setRescheduleId(interview.id)} disabled={isBusy}><RefreshCw className="mr-2 h-4 w-4" />Reschedule</Button>
                    </>}
                    {isAccepted && <div className="rounded-lg bg-emerald-50 p-3 text-center text-emerald-700"><CheckCircle2 className="mx-auto mb-1 h-6 w-6" /><p className="text-sm font-medium">Confirmed</p></div>}
                    {interview.status === "hired" && <div className="rounded-lg bg-emerald-50 p-3 text-center text-emerald-700"><CheckCircle2 className="mx-auto mb-1 h-6 w-6" /><p className="text-sm font-medium">Hired</p></div>}
                    {["declined", "rejected", "expired"].includes(interview.status) && <div className="rounded-lg bg-red-50 p-3 text-center text-red-700"><XCircle className="mx-auto mb-1 h-6 w-6" /><p className="text-sm font-medium">{interview.status === "expired" ? "Expired" : "Declined"}</p></div>}
                    {interview.status === "interviewed" && <div className="rounded-lg bg-primary-50 p-3 text-center text-primary-700"><CheckCircle2 className="mx-auto mb-1 h-6 w-6" /><p className="text-sm font-medium">Interview completed</p></div>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {rescheduleId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <form onSubmit={requestReschedule} className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="border-b border-slate-100 p-6"><h2 className="text-lg font-bold text-slate-900">Request Reschedule</h2><p className="mt-1 text-sm text-slate-500">Provide a reason and a proposed alternative date and local time.</p></div>
            <div className="space-y-4 p-6">
              <label className="block text-sm font-medium text-slate-700">Reason for rescheduling<textarea required rows={3} value={rescheduleReason} onChange={(event) => setRescheduleReason(event.target.value)} className="mt-1 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-slate-700">Proposed date<input required type="date" min={todayISO()} value={proposedDate} onChange={(event) => setProposedDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <label className="block text-sm font-medium text-slate-700">Proposed local time<input required type="time" value={proposedTime} onChange={(event) => setProposedTime(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4">
              <Button type="button" variant="outline" disabled={processingId !== null} onClick={() => setRescheduleId(null)}>Cancel</Button>
              <Button type="submit" isLoading={processingId === rescheduleId}>Submit Request</Button>
            </div>
          </form>
        </div>
      )}

      {declineId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="border-b border-slate-100 p-6"><h2 className="text-lg font-bold text-slate-900">Decline Invitation</h2><p className="mt-1 text-sm text-slate-500">Please provide a reason for declining.</p></div>
            <div className="p-6"><label className="block text-sm font-medium text-slate-700">Reason for declining<textarea required rows={3} value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} className="mt-1 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label></div>
            <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4">
              <Button variant="outline" disabled={processingId !== null} onClick={() => setDeclineId(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => declineId !== null && void respond(declineId, "declined", declineReason.trim())} disabled={!declineReason.trim() || processingId !== null} isLoading={processingId === declineId}>Confirm Decline</Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
