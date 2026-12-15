"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Clock3, X } from "lucide-react";
import { recruitmentService } from "@/lib/api/services/recruitment";
import { subscriptionService } from "@/lib/api/services/subscription";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntil(dateValue: string | null | undefined): number | null {
  if (!dateValue) return null;
  const endDate = new Date(dateValue);
  if (Number.isNaN(endDate.getTime())) return null;
  const today = new Date();
  const endDay = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.ceil((endDay - todayDay) / DAY_MS);
}

type UsageNotice = {
  id: string;
  href: string;
  icon: typeof Clock3 | typeof BriefcaseBusiness;
  label: string;
  value: string;
  tone: "amber" | "orange";
};

export function EmployerUsageNotices() {
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [hiringRemaining, setHiringRemaining] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([recruitmentService.usage(), subscriptionService.currentSubscriptions()])
      .then(([usageResult, subscriptionsResult]) => {
        if (!active) return;
        if (usageResult.status === "fulfilled" && usageResult.value) {
          setHiringRemaining(usageResult.value.hiring.remaining);
        }
        if (subscriptionsResult.status === "fulfilled") {
          const activeSubscription = subscriptionsResult.value.find((subscription) => subscription.status === "active");
          setDaysRemaining(daysUntil(activeSubscription?.end_date));
        }
      });
    return () => { active = false; };
  }, []);

  const notices = [
    daysRemaining !== null && daysRemaining < 31 ? {
      id: "subscription-days",
      href: "/employer/subscription",
      icon: Clock3,
      label: "Subscription renewal",
      value: daysRemaining <= 0 ? "Subscription expired" : `${daysRemaining} days remaining`,
      tone: "amber",
    } : null,
    hiringRemaining !== null && hiringRemaining < 10 ? {
      id: "hiring-capacity",
      href: "/employer/subscription-usage",
      icon: BriefcaseBusiness,
      label: "Hiring capacity",
      value: `${hiringRemaining} ${hiringRemaining === 1 ? "slot" : "slots"} remaining`,
      tone: "orange",
    } : null,
  ].filter((notice): notice is UsageNotice => notice !== null);
  const visibleNotices = notices.filter((notice) => !dismissed.includes(notice.id));

  if (visibleNotices.length === 0) return null;

  return (
    <aside aria-label="Subscription notices" className="fixed right-3 top-[4.75rem] z-30 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:right-5 sm:top-20">
      {visibleNotices.map(({ id, href, icon: Icon, label, value, tone }, index) => (
        <div key={id} className={`usage-notice-enter grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-2xl border bg-white/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur ${tone === "amber" ? "border-amber-200" : "border-orange-200"}`} style={{ animationDelay: `${index * 90}ms` }}>
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-orange-50 text-orange-700"}`}><Icon className="h-5 w-5" /></span>
          <div className="min-w-0"><p className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="truncate text-sm font-semibold text-slate-900">{value}</p></div>
          <Link href={href} aria-label={`View ${label.toLowerCase()}`} className={`rounded-lg p-2 transition ${tone === "amber" ? "text-amber-700 hover:bg-amber-50" : "text-orange-700 hover:bg-orange-50"}`}><ArrowRight className="h-4 w-4" /></Link>
          <button type="button" aria-label={`Dismiss ${label.toLowerCase()} notice`} onClick={() => setDismissed((current) => [...current, id])} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </aside>
  );
}
