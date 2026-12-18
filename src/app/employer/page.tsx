"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  CreditCard,
  Search,
  ShieldCheck,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card } from "@/components/ui/Card";
import { DEFAULT_SEARCH_CRITERIA, employerService } from "@/lib/api/services/employer";
import { recruitmentService, type JobApplication } from "@/lib/api/services/recruitment";
import { organizationApi, OrganizationApiError, type Organization } from "@/lib/api/services/organization";

export default function EmployerDashboardPage() {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [interviews, setInterviews] = useState<JobApplication[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [organizationProfileMissing, setOrganizationProfileMissing] = useState(false);
  const [organizationLoadError, setOrganizationLoadError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      organizationApi.getMine(),
      recruitmentService.organizationApplications(),
      employerService.searchCandidates(DEFAULT_SEARCH_CRITERIA),
    ]).then(([organizationResult, interviewsResult, candidatesResult]) => {
      if (!active) return;
      if (organizationResult.status === "fulfilled") {
        setOrganization(organizationResult.value);
        setOrganizationProfileMissing(false);
      } else {
        const reason = organizationResult.reason;
        const message = reason instanceof Error ? reason.message : "Could not load organization profile.";
        const profileMissing = reason instanceof OrganizationApiError && reason.status === 404 || /you have not created an organization profile|organization profile not found/i.test(message);
        if (profileMissing) setOrganizationProfileMissing(true);
        else setOrganizationLoadError(message);
      }
      if (interviewsResult.status === "fulfilled") {
        setInterviews(interviewsResult.value.filter((application) => application.request_type === "interview"));
      }
      if (candidatesResult.status === "fulfilled") {
        setSavedCount(candidatesResult.value.filter((candidate) => candidate.isSaved).length);
      }
    })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, []);

  const pendingInterviews = interviews.filter(
    (interview) =>
      interview.status === "pending"
  ).length;
  const metrics = [
    { label: "Saved professionals", value: savedCount, icon: Bookmark, href: "/employer/saved", tone: "bg-accent-50 text-accent-700" },
    { label: "Interview activity", value: interviews.length, icon: CalendarDays, href: "/employer/interviews", tone: "bg-primary-50 text-primary-700" },
    { label: "Awaiting response", value: pendingInterviews, icon: ShieldCheck, href: "/employer/interviews", tone: "bg-amber-50 text-amber-700" },
  ];

  if (loading) return <DashboardLayout role="employer"><p role="status" className="p-6 text-sm text-slate-600">Loading employer workspace...</p></DashboardLayout>;

  return (
    <DashboardLayout role="employer">
      <div className="space-y-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-semibold text-primary-700">EMPLOYER WORKSPACE</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{organization ? `Welcome, ${organization.organization_name}` : "Welcome to your employer workspace"}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {organization ? "Find qualified healthcare professionals and keep recruitment moving." : "Register your organization to set up your employer workspace."}
            </p>
          </div>
          <Link href={organization ? "/employer/search" : "/employer/profile"} className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-accent-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-700 sm:self-auto">
              {organization ? <Search className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
              {organization ? "Search talent" : "Register your organization"}
          </Link>
        </div>

        {organization ? <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-primary-100 bg-primary-50 px-5 py-4">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary-900">
            <Building2 className="h-4 w-4" />
            {organization.verification_status}
          </span>
          <span className="text-sm text-primary-800">{organization.organization_type.replaceAll("_", " ")} · {organization.city}, {organization.region}</span>
          <Link href="/employer/profile" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary-800 hover:text-primary-900">
            Organization profile <ArrowRight className="h-4 w-4" />
          </Link>
        </div> : <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><p className="font-semibold text-amber-950">Organization profile not registered</p><p className="mt-1 text-sm text-amber-900">Register your organization to complete verification and access recruitment features.</p></div><Link href="/employer/profile" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-primary-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-900">Register your organization</Link></div>}
        {organizationLoadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{organizationLoadError}</p>}

        <div className="grid gap-4 sm:grid-cols-3">
          {metrics.map((metric) => (
            <Link key={metric.label} href={metric.href} className="group">
              <Card className="flex h-full items-center gap-4 p-5 transition-shadow group-hover:shadow-md">
                <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${metric.tone}`}>
                  <metric.icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-2xl font-bold text-slate-900">{metric.value}</span>
                  <span className="text-sm text-slate-600">{metric.label}</span>
                </span>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Your recruitment workspace</h2>
                <p className="mt-1 text-sm text-slate-600">Continue with a common task.</p>
              </div>
              <span className="rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-800">
                {organization?.verification_status.replaceAll("_", " ") ?? "Profile required"}
              </span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <QuickLink href="/employer/search" icon={Search} title="Find professionals" description="Filter by role, skills, location, and availability." />
              <QuickLink href="/employer/saved" icon={Bookmark} title="Review saved talent" description="Return to your shortlisted candidates." />
              <QuickLink href="/employer/interviews" icon={CalendarDays} title="Manage interviews" description="Track invitations and candidate responses." />
              <QuickLink href="/employer/subscription" icon={CreditCard} title="Subscription & billing" description="Review your current package and transactions." />
            </div>
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="text-lg font-bold text-slate-900">Verification & access</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {organization ? "Your organization must be verified before recruitment features can be enabled. Subscription activation must follow confirmed payment or an authorized Rohobot process." : "Create an organization profile and complete verification before recruitment features can be enabled."}
            </p>
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Organization status</p>
              <p className="mt-1 font-semibold capitalize text-slate-900">{organization?.verification_status ?? (organizationProfileMissing ? "Not registered" : "Unavailable")}</p>
            </div>
            <Link href="/employer/profile" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-900">
              {organization ? "Review organization details" : "Register your organization"} <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        </div>

        <p className="text-xs text-slate-500">
          This workspace currently uses demonstration service data. Connect the approved backend before using it for live recruitment.
        </p>
      </div>
    </DashboardLayout>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: typeof Search;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className="group rounded-xl border border-slate-200 p-4 transition-colors hover:border-primary-200 hover:bg-primary-50/60">
      <span className="flex items-center gap-2 font-semibold text-slate-900">
        <Icon className="h-4 w-4 text-primary-700" />
        {title}
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-slate-600">{description}</span>
    </Link>
  );
}
