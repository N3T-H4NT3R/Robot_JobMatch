"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { candidateService, type CandidateProfile } from "@/lib/api/services/candidate";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { AlertCircle, ArrowRight, CheckCircle2, Clock, FileText } from "lucide-react";

type CandidateAccount = { account?: { name?: string } };

function isExpectedUnavailableError(message: string) {
  return /must create your professional profile first|you do not have permission to perform this action/i.test(message);
}

function isFutureInterview(application: JobApplication, now: number) {
  if (application.request_type !== "interview" || !application.interview_date) return false;
  if (!["pending", "accepted"].includes(application.status)) return false;
  const date = new Date(application.interview_date).getTime();
  return Number.isFinite(date) && date >= now;
}

function completion(profile: CandidateProfile) {
  const checks = [
    { label: "Date of birth", complete: Boolean(profile.dateOfBirth), weight: 8 },
    { label: "Gender", complete: Boolean(profile.gender), weight: 8 },
    { label: "Profile photo", complete: Boolean(profile.profilePhotoUrl), weight: 8 },
    { label: "Professional license", complete: profile.documents.some((document) => document.name === "Professional license"), weight: 8 },
    { label: "ID front", complete: profile.documents.some((document) => document.name === "ID front"), weight: 8 },
    { label: "ID back", complete: profile.documents.some((document) => document.name === "ID back"), weight: 8 },
    { label: "Crime clearance letter", complete: profile.documents.some((document) => document.name === "Crime clearance letter"), weight: 8 },
    { label: "Skills", complete: profile.skills.length > 0, weight: 8 },
    { label: "Current location", complete: Boolean(profile.currentLocation.trim()), weight: 8 },
    { label: "Professional summary", complete: Boolean(profile.professionalSummary.trim()), weight: 8 },
    { label: "Qualifications & certificates", complete: Boolean(profile.qualifications?.length || profile.certifications.trim()), weight: 20 },
  ];
  return {
    percentage: checks.reduce((total, check) => total + (check.complete ? check.weight : 0), 0),
    missing: checks.filter((check) => !check.complete).map((check) => check.label),
  };
}

function formatInterviewDate(value?: string | null) {
  if (!value) return "Date not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not set" : date.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function CandidateOverviewPage() {
  const [candidateName, setCandidateName] = useState("");
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [activityError, setActivityError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch("/api/auth/me", { cache: "no-store" }).then(async (response) => {
        if (!response.ok) throw new Error("Could not load candidate account.");
        return await response.json() as CandidateAccount;
      }),
      candidateService.getMyProfile(),
      recruitmentService.professionalApplications(),
    ]).then(([accountResult, profileResult, applicationsResult]) => {
      if (!active) return;
      if (accountResult.status === "fulfilled") setCandidateName(accountResult.value.account?.name?.trim() ?? "");
      if (profileResult.status === "fulfilled") setProfile(profileResult.value);
      else setProfileError(profileResult.reason instanceof Error ? profileResult.reason.message : "Could not load your profile.");
      if (applicationsResult.status === "fulfilled") setApplications(applicationsResult.value);
      else setActivityError(applicationsResult.reason instanceof Error ? applicationsResult.reason.message : "Could not load recruitment activity.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const now = Date.now();
  const upcomingInterviews = applications
    .filter((application) => isFutureInterview(application, now))
    .sort((left, right) => new Date(left.interview_date!).getTime() - new Date(right.interview_date!).getTime());
  const latestActivity = [...applications]
    .sort((left, right) => new Date(right.created_at ?? right.request_date).getTime() - new Date(left.created_at ?? left.request_date).getTime())
    .slice(0, 3);
  const profileCompletion = profile ? completion(profile) : null;
  const nextInterview = upcomingInterviews[0];
  const verificationTone = profile?.status === "Pending Review"
    ? { icon: "bg-amber-50 text-amber-600", description: "text-amber-700" }
    : profile?.status === "Rejected"
      ? { icon: "bg-red-50 text-red-600", description: "text-red-700" }
      : profile?.status === "Verified"
        ? { icon: "bg-emerald-50 text-emerald-600", description: "text-emerald-700" }
        : { icon: "bg-slate-100 text-slate-500", description: "text-slate-500" };

  return (
    <DashboardLayout role="candidate">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome{candidateName ? `, ${candidateName}` : ""}</h1>
          <p className="mt-1 text-slate-500">Review your profile and recruitment activity.</p>
        </div>

        {isLoading ? <div className="grid gap-4 sm:grid-cols-3" aria-label="Loading candidate overview"><div className="h-28 animate-pulse rounded-xl bg-slate-200" /><div className="h-28 animate-pulse rounded-xl bg-slate-200" /><div className="h-28 animate-pulse rounded-xl bg-slate-200" /></div> : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="flex items-start gap-4 p-5">
                <div className={`rounded-lg p-3 ${profileCompletion?.percentage === 100 ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>{profileCompletion?.percentage === 100 ? <CheckCircle2 className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}</div>
                <div><p className="text-sm font-medium text-slate-500">Profile Completion</p>
                  {profileCompletion ? <><p className="text-2xl font-bold text-slate-900">{profileCompletion.percentage}%</p><p className={`mt-1 text-xs ${profileCompletion.percentage === 100 ? "text-emerald-700" : "text-amber-700"}`}>{profileCompletion.missing.length ? `Missing: ${profileCompletion.missing.slice(0, 2).join(", ")}${profileCompletion.missing.length > 2 ? "…" : ""}` : "Profile complete"}</p></> : <p className="mt-1 text-sm text-slate-500">Not started</p>}
                </div>
              </Card>

              <Card className="flex items-start gap-4 p-5">
                <div className="rounded-lg bg-primary-50 p-3 text-primary-600"><Clock className="h-6 w-6" /></div>
                <div><p className="text-sm font-medium text-slate-500">Upcoming Interviews</p><p className="text-2xl font-bold text-slate-900">{upcomingInterviews.length}</p><p className="mt-1 text-xs text-primary-700">{nextInterview ? `Next: ${formatInterviewDate(nextInterview.interview_date)}` : "No upcoming interviews"}</p></div>
              </Card>

              <Card className="flex items-start gap-4 p-5">
                <div className={`rounded-lg p-3 ${verificationTone.icon}`}>{profile?.status === "Pending Review" ? <Clock className="h-6 w-6" /> : profile?.status === "Rejected" ? <AlertCircle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}</div>
                <div><p className="text-sm font-medium text-slate-500">Verification Status</p><p className="text-2xl font-bold text-slate-900">{profile?.status ?? "Not started"}</p><p className={`mt-1 text-xs ${verificationTone.description}`}>{profile?.status === "Verified" ? "Your profile is verified" : profile?.status === "Rejected" ? "Review your profile documents" : profile?.status === "Pending Review" ? "Under review by Rohobot" : profile ? "Complete your profile for review" : "Create a profile to begin verification"}</p></div>
              </Card>
            </div>

            {profileError && !isExpectedUnavailableError(profileError) && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{profileError} <Link href="/candidate/profile" className="ml-1 font-semibold underline">Open profile</Link></p>}
            {activityError && !isExpectedUnavailableError(activityError) && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{activityError}</p>}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900"><FileText className="h-5 w-5 text-primary-600" />Action Required</h2>
                <div className="space-y-3">
                  {profileCompletion?.missing.length ? profileCompletion.missing.slice(0, 4).map((item) => <div key={item} className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"><div><p className="font-medium text-amber-900">{item.startsWith("ID") ? `Upload ${item}` : `Add ${item}`}</p><p className="text-sm text-amber-700">Required to complete your profile.</p></div><Link href="/candidate/profile" className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Update</Link></div>) : !profile && <Link href="/candidate/profile" className="inline-flex rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-slate-50">Open profile</Link>}
                  {profile && <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"><div><p className="font-medium text-slate-900">Update Availability</p><p className="text-sm text-slate-500">Current status: {profile.availability}</p></div><Link href="/candidate/profile" className="shrink-0 rounded-lg bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-800 hover:bg-primary-100">Update</Link></div>}
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="text-lg font-semibold text-slate-900">Recent Activity</h2>
                {latestActivity.length ? <div className="mt-2 divide-y divide-slate-100">{latestActivity.map((application) => <div key={application.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-900">{application.request_type === "interview" ? "Interview Invitation" : application.request_type.replaceAll("_", " ")}</p><p className="truncate text-xs text-slate-500">{application.organization_name} · {formatInterviewDate(application.created_at ?? application.request_date)}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium capitalize ${application.status === "pending" ? "bg-amber-100 text-amber-700" : application.status === "accepted" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>{application.status.replaceAll("_", " ")}</span></div>)}</div> : <p className="py-8 text-sm text-slate-500">No recent recruitment activity.</p>}
                <Link href="/candidate/interviews" className="mt-2 inline-flex w-full items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50">View all activity <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Card>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
