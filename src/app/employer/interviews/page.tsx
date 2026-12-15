"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { Calendar, CheckCircle2, CheckSquare, Clock, MapPin, User } from "lucide-react";
import { toast } from "react-toastify";
import { useAppDialog } from "@/components/ui/useAppDialog";

type Decision = "hired" | "rejected";
type InterviewAction = "complete" | "accepted" | Decision | "approve-reschedule" | "reject-reschedule";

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
  const { confirm, dialog } = useAppDialog();

  const loadInterviews = useCallback(async () => {
    const rows = await recruitmentService.organizationApplications();
    setInterviews(rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested"));
  }, []);

  useEffect(() => {
    let active = true;
    recruitmentService.organizationApplications()
      .then((rows) => {
        if (active) setInterviews(rows.filter((application) => application.request_type === "interview" || application.request_type === "reschedule_requested"));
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
        toast.success(`${application.professional_name} marked as hired.`);
        try {
          await recruitmentService.professionalHistory();
        } catch {
          toast.error("The candidate was hired, but professional history could not be refreshed.");
        }
      } else {
        await recruitmentService.respond(application.id, { action: "declined" });
        setDecisions((current) => ({ ...current, [application.id]: "rejected" }));
        toast.success(`${application.professional_name} was rejected.`);
        try {
          await recruitmentService.professionalHistory();
        } catch {
          toast.error("The candidate was rejected, but professional history could not be refreshed.");
        }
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

        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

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
                        hasRescheduleRequest
                          ? "bg-primary-100 text-primary-800"
                          : interview.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : isAccepted || isInterviewed
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-700"
                      }`}>
                        {hasRescheduleRequest ? "Reschedule requested" : isAccepted ? "Accepted" : isInterviewed ? "Interviewed" : interview.status}
                      </span>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">{interview.description || "Interview request"}</h2>
                      <p className="mt-1 flex items-center gap-1 text-sm font-medium text-primary-600">
                        <User className="h-4 w-4" /> {interview.professional_name}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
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

                  <div className="flex flex-col justify-center gap-2 border-t border-slate-100 pt-4 md:w-52 md:border-l md:border-t-0 md:pl-6 md:pt-0">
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
                      <div className={`rounded-lg p-3 text-center ${decision === "hired" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                        <CheckCircle2 className="mx-auto mb-1 h-6 w-6" />
                        <p className="text-sm font-medium">{decision === "hired" ? "Hired" : "Rejected"}</p>
                      </div>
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
