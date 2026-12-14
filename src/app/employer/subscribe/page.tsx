"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, Building2, Check, CreditCard } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { organizationApi, type Organization } from "@/lib/api/services/organization";
import { splitPlanDescription, subscriptionService, type Subscription, type SubscriptionPlan } from "@/lib/api/services/subscription";

export default function EmployerSubscribePage() {
  const router = useRouter();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [continuing, setContinuing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    organizationApi.getMine()
      .then(async (organizationData) => {
        if (!active) return;
        setOrganization(organizationData);
        if (organizationData.verification_status !== "verified") return;
        const [activePlans, subscriptionRows] = await Promise.all([
          subscriptionService.listActivePlans(),
          subscriptionService.currentSubscriptions(),
        ]);
        if (!active) return;
        setPlans(activePlans);
        setSubscriptions(subscriptionRows);
        const requestedPlanId = Number(new URLSearchParams(window.location.search).get("plan_id"));
        if (activePlans.some((plan) => plan.id === requestedPlanId)) setSelectedPlanId(requestedPlanId);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load subscription plans.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const pendingSubscription = subscriptions.find((subscription) => subscription.status === "pending");
  const activeSubscription = subscriptions.find((subscription) => subscription.status === "active");

  const continueToPayment = () => {
    if (!selectedPlanId || !organization || organization.verification_status !== "verified" || pendingSubscription) return;
    setContinuing(true);
    setError("");
    router.push(`/employer/payment-details?plan_id=${selectedPlanId}`);
  };

  return <DashboardLayout role="employer">
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Building2 className="h-6 w-6" /></span>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Organization subscription</p><h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">Choose a plan</h1></div>
        </div>
        <Link href="/employer/subscription" className="text-sm font-semibold text-primary-700 hover:underline">View subscription status</Link>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

      {loading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading organization and plans…</p>
        : organization?.verification_status !== "verified" ? <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
          <h2 className="font-semibold text-amber-950">Organization verification required</h2>
          <p className="mt-2 text-sm text-amber-900">Your organization must be verified before you can subscribe. Current status: {organization?.verification_status ?? "profile not found"}.</p>
          <Link href="/employer/profile" className="mt-4 inline-flex font-semibold text-primary-800 underline">Review organization profile</Link>
        </section> : pendingSubscription ? <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
          <div className="flex items-start gap-3"><CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" /><div><h2 className="font-semibold text-amber-950">Payment awaiting review</h2><p className="mt-1 text-sm text-amber-900">Your {pendingSubscription.plan_name} subscription is pending payment verification. It will become active after an administrator approves the payment.</p></div></div>
          <Link href="/employer/subscription" className="mt-4 inline-flex font-semibold text-primary-800 underline">View payment status</Link>
        </section> : plans.length ? <>
          {activeSubscription && <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><BadgeCheck className="h-5 w-5 shrink-0" />Your {activeSubscription.plan_name} plan is active. You can choose another plan to submit a new payment.</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Select an organization subscription plan">
            {plans.map((plan) => {
              const selected = selectedPlanId === plan.id;
              const description = splitPlanDescription(plan.description);
              return <label key={plan.id} className={`group flex h-full cursor-pointer flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6 ${selected ? "border-primary-600 ring-2 ring-primary-100" : "border-slate-200"}`}>
                <input className="sr-only" type="radio" name="organization-plan" value={plan.id} checked={selected} onChange={() => setSelectedPlanId(plan.id)} />
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-700">Healthcare plan</p><h2 className="mt-2 text-xl font-bold capitalize text-slate-900">{plan.name}</h2></div><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${selected ? "border-primary-700 bg-primary-700 text-white" : "border-slate-300 text-transparent"}`}><Check className="h-4 w-4" /></span></div>
                <p className="mt-5 text-3xl font-bold text-slate-900">{Number(plan.price).toLocaleString()} <span className="text-sm font-medium text-slate-500">ETB</span></p>
                <p className="mt-1 text-sm text-slate-500">{plan.duration_days} days</p>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{description.description}</p>
                {description.sub_description && <p className="mt-2 text-sm font-medium text-slate-700">{description.sub_description}</p>}
                <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600"><li>Up to {plan.hiring_limit} hiring candidates</li><li>{plan.interview_request_limit} interview requests</li></ul>
              </label>;
            })}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">Your subscription stays pending until payment is approved by an administrator.</p>
            <Button type="button" className="w-full gap-2 sm:w-auto" disabled={!selectedPlanId || continuing} isLoading={continuing} onClick={continueToPayment}>Continue to payment <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </> : <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">There are no active subscription plans available right now.</p>}
    </div>
  </DashboardLayout>;
}
