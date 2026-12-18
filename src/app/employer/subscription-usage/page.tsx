"use client";

import { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays, RefreshCw } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { recruitmentService, type RecruitmentUsage, type RecruitmentUsageHistory } from "@/lib/api/services/recruitment";

export default function EmployerSubscriptionUsagePage() {
  const [usage, setUsage] = useState<RecruitmentUsage | null>(null);
  const [history, setHistory] = useState<RecruitmentUsageHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadUsage = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    const [usageResult, historyResult] = await Promise.allSettled([
      recruitmentService.usage(),
      recruitmentService.usageHistory(),
    ]);

    if (usageResult.status === "fulfilled") {
      setUsage(usageResult.value);
    } else {
      setUsage(null);
      setErrorMessage(usageResult.reason instanceof Error ? usageResult.reason.message : "Could not load subscription usage.");
    }

    if (historyResult.status === "fulfilled") {
      setHistory(historyResult.value);
    } else {
      setHistory([]);
      setErrorMessage((current) =>
        [current, historyResult.reason instanceof Error ? historyResult.reason.message : "Could not load usage history."]
          .filter(Boolean)
          .join(" "),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => { void Promise.resolve().then(loadUsage); }, [loadUsage]);

  return (
    <DashboardLayout role="employer">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Subscription usage</h1>
            <p className="mt-1 text-sm text-slate-600">See how much of your current package is used and what remains.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadUsage()} isLoading={loading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </header>

        {errorMessage && !/you do not have permission to perform this action/i.test(errorMessage) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessage}</p>}

        {loading ? (
          <p role="status" className="py-8 text-sm text-slate-600">Loading subscription usage...</p>
        ) : usage ? (
          <section className={`grid gap-4 ${usage.interview ? "sm:grid-cols-2" : ""}`}>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-primary-50 p-3 text-primary-700"><BriefcaseBusiness className="h-5 w-5" /></span>
                <div>
                  <h2 className="font-semibold text-slate-900">Hiring candidates</h2>
                  <p className="text-sm text-slate-500">Package capacity</p>
                </div>
              </div>
              <p className="mt-5 text-3xl font-bold text-slate-900">{usage.hiring.remaining}</p>
              <p className="mt-1 text-sm text-slate-600">remaining of {usage.hiring.limit}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-primary-600" style={{ width: `${usage.hiring.limit ? Math.min(100, (usage.hiring.used / usage.hiring.limit) * 100) : 0}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{usage.hiring.used} used</p>
            </article>

            {usage.interview && <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-accent-50 p-3 text-accent-700"><CalendarDays className="h-5 w-5" /></span>
                <div>
                  <h2 className="font-semibold text-slate-900">Interview requests</h2>
                  <p className="text-sm text-slate-500">Package capacity</p>
                </div>
              </div>
              <p className="mt-5 text-3xl font-bold text-slate-900">{usage.interview.remaining}</p>
              <p className="mt-1 text-sm text-slate-600">remaining of {usage.interview.limit}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-accent-600" style={{ width: `${usage.interview.limit ? Math.min(100, (usage.interview.used / usage.interview.limit) * 100) : 0}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{usage.interview.used} used</p>
            </article>}
          </section>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            No active subscription usage is available for this organization.
          </p>
        )}

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Usage history</h2>
          {history.length ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr><th className="px-4 py-3">Professional</th><th className="px-4 py-3">Hires</th><th className="px-4 py-3">Interviews</th><th className="px-4 py-3">Date</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{row.professional_name ?? "Professional"}</td>
                      <td className="px-4 py-3">{row.hiring_count}</td>
                      <td className="px-4 py-3">{row.interview_count}</td>
                      <td className="px-4 py-3 text-slate-600">{new Date(row.request_date).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No subscription usage records yet.</p>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
