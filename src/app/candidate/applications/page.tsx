"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type CandidateRejection, type JobApplication } from "@/lib/api/services/recruitment";
import { BackendApiError } from "@/lib/api/services/backend-request";

function friendlyRequestError(reason: unknown) {
  const message = reason instanceof Error ? reason.message : "Could not load requests.";
  const details = reason instanceof BackendApiError ? JSON.stringify(reason.data) : "";
  if (/you do not have permission to perform this action|permission denied/i.test(`${message} ${details}`)) {
    return "";
  }
  if (/connectionerror|127\.0\.0\.1:6379/i.test(`${message} ${details}`)) {
    return "Could not load requests. Please try again.";
  }
  return message;
}

export default function CandidateApplicationsPage() {
  const [items, setItems] = useState<JobApplication[]>([]);
  const [rejections, setRejections] = useState<CandidateRejection[]>([]);
  const [requestError, setRequestError] = useState("");
  const [rejectionError, setRejectionError] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadRequests = useCallback(async () => {
    setRequestError("");
    try {
      setItems(await recruitmentService.professionalApplications());
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "";
      if (/must create your professional profile first|relatedobjectdoesnotexist/i.test(message)) {
        setNeedsProfile(true);
      } else {
        setRequestError(friendlyRequestError(reason));
      }
    }
  }, []);

  const loadRejections = useCallback(async () => {
    setRejectionError("");
    try {
      setRejections(await recruitmentService.professionalRejections());
    } catch (reason) {
      setRejectionError(friendlyRequestError(reason));
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadRequests(), loadRejections()]).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [loadRequests, loadRejections]);

  const respond = async (id: number, action: "accepted" | "declined") => {
    setBusyId(id);
    setRequestError("");
    try {
      await recruitmentService.respond(id, { action });
      await loadRequests();
    } catch (reason) {
      setRequestError(friendlyRequestError(reason));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><BriefcaseBusiness className="h-6 w-6 text-primary-700" />Recruitment requests</h1>
          <p className="mt-1 text-sm text-slate-600">Review interview and hiring requests from organizations.</p>
        </header>

        {isLoading ? <p role="status" className="py-8 text-sm text-slate-500">Loading recruitment requests...</p> : <>
          {needsProfile ? <section className="rounded-xl border border-amber-200 bg-amber-50 p-6" role="status">
            <h2 className="font-semibold text-amber-950">Complete your professional profile first</h2>
            <p className="mt-1 text-sm text-amber-900">Recruitment requests will appear here after you submit your profile.</p>
            <Link href="/candidate/onboarding" className="mt-4 inline-flex rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800">Complete profile</Link>
          </section> : requestError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{requestError}</p> : items.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">There are no pending requests.</p> : <div className="space-y-3">
            {items.map((item) => <article key={item.id} className="rounded-xl border bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs uppercase text-slate-500">{item.request_type.replaceAll("_", " ")}</p><h2 className="mt-1 font-semibold text-slate-900">{item.organization_name}</h2><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.description}</p><p className="mt-2 text-xs text-slate-500">Deadline: {new Date(item.deadline).toLocaleString()}</p>{item.address && <p className="mt-1 text-xs text-slate-500">Location: {item.address}</p>}{item.meeting_link && <a className="mt-1 block text-xs text-primary-700 underline" href={item.meeting_link} target="_blank" rel="noreferrer">Open meeting link</a>}</div>{item.status === "pending" && <div className="flex gap-2"><Button size="sm" isLoading={busyId === item.id} disabled={busyId !== null} onClick={() => void respond(item.id, "accepted")}>Accept</Button><Button size="sm" variant="outline" isLoading={busyId === item.id} disabled={busyId !== null} onClick={() => void respond(item.id, "declined")}>Decline</Button></div>}</div></article>)}
          </div>}

          <section className="space-y-3"><h2 className="font-semibold text-slate-900">Past rejections</h2>{rejectionError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{rejectionError}</p> : rejections.length ? rejections.map((row) => <article key={row.id} className="rounded-lg border bg-white p-4 text-sm"><p className="font-medium">{row.request_type} · {row.reject_type}</p><p className="mt-1 text-slate-600">{row.reason || "No reason provided."}</p><p className="mt-1 text-xs text-slate-500">{new Date(row.rejection_date).toLocaleString()}</p></article>) : <p className="text-sm text-slate-500">No rejection records.</p>}</section>
        </>}
      </div>
    </DashboardLayout>
  );
}
