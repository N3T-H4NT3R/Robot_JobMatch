"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { useAppDialog } from "@/components/ui/useAppDialog";
import { Minus, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { subscriptionService, splitPlanDescription, SUB_DESCRIPTION_SEPARATOR, type PaymentAccount, type PaymentTransaction, type SubscriptionPlan } from "@/lib/api/services/subscription";

type PlanDraft = {
  name: SubscriptionPlan["name"];
  description: string;
  sub_description: string;
  price: string;
  duration_days: string;
  hiring_limit: string;
};
type AccountDraft = {
  account_type: PaymentAccount["account_type"];
  provider_name: string;
  account_identifier: string;
  account_holder_name: string;
  instructions: string;
};

const EMPTY_PLAN: PlanDraft = { name: "basic", description: "", sub_description: "", price: "", duration_days: "30", hiring_limit: "" };
const joinPlanDescription = (description: string, subDescription: string) =>
  subDescription.trim() ? `${description.trim()}${SUB_DESCRIPTION_SEPARATOR}${subDescription.trim()}` : description.trim();
const EMPTY_ACCOUNT: AccountDraft = { account_type: "bank", provider_name: "", account_identifier: "", account_holder_name: "", instructions: "" };

function SectionHeading({ title, description, expanded, onToggle, count }: { title: string; description: string; expanded: boolean; onToggle: () => void; count?: number }) {
  return <button type="button" aria-expanded={expanded} onClick={onToggle} className="flex w-full items-center justify-between gap-4 rounded-xl p-2 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
    <span className="min-w-0"><span className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-900">{title}{count !== undefined && <span className="rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-800">{count}</span>}</span><span className="mt-1 block text-sm text-slate-500">{description}</span></span>
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-primary-800 shadow-sm">{expanded ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
  </button>;
}

export default function AdminFinancePage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [accounts, setAccounts] = useState<PaymentAccount[]>([]);
  const [pending, setPending] = useState<PaymentTransaction[]>([]);
  const [draft, setDraft] = useState<PlanDraft>(EMPTY_PLAN);
  const [accountDraft, setAccountDraft] = useState<AccountDraft>(EMPTY_ACCOUNT);
  const [editingAccountId, setEditingAccountId] = useState<number | null>(null);
  const [expandedSections, setExpandedSections] = useState({ plans: false, accounts: false, payments: false });
  const [expandedPlanId, setExpandedPlanId] = useState<number | null>(null);
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const { confirm, prompt, dialog } = useAppDialog();
  const toggleSection = (section: keyof typeof expandedSections) => setExpandedSections((current) => ({ ...current, [section]: !current[section] }));

  const fetchData = useCallback(async () => {
    try {
      const [planRows, accountRows, payments] = await Promise.all([
      subscriptionService.listPlans(),
      subscriptionService.listAdminPaymentAccounts(),
      subscriptionService.listPendingPayments(),
      ]);
      setPlans(planRows);
      setAccounts(accountRows);
      setPending(payments);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not load subscription administration.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadData = () => {
    setLoading(true);
    setErrorMessage("");
    void fetchData();
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      subscriptionService.listPlans(),
      subscriptionService.listAdminPaymentAccounts(),
      subscriptionService.listPendingPayments(),
    ])
      .then(([planRows, accountRows, payments]) => {
        if (!active) return;
        setPlans(planRows);
        setAccounts(accountRows);
        setPending(payments);
      })
      .catch((error: unknown) => { if (active) setErrorMessage(error instanceof Error ? error.message : "Could not load subscription administration."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const submitPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const created = await subscriptionService.createPlan({
        name: draft.name,
        description: joinPlanDescription(draft.description, draft.sub_description),
        price: Number(draft.price),
        duration_days: Number(draft.duration_days),
        hiring_limit: Number(draft.hiring_limit),
        // The backend still requires this legacy field; mirror the visible hiring cap.
        interview_request_limit: Number(draft.hiring_limit),
        is_active: true,
      });
      setPlans((rows) => [...rows, created].sort((a, b) => Number(a.price) - Number(b.price)));
      setDraft(EMPTY_PLAN);
      setSuccessMessage("Subscription plan created.");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not create plan."); }
    finally { setSaving(false); }
  };

  const editPlanField = (id: number, field: keyof SubscriptionPlan, value: string) => {
    setPlans((rows) => rows.map((plan) => plan.id !== id ? plan : {
      ...plan,
      [field]: field === "price" || field === "duration_days" || field === "hiring_limit" ? Number(value) : value,
    }));
  };

  const editPlanDescription = (id: number, field: "description" | "sub_description", value: string) => {
    setPlans((rows) => rows.map((plan) => {
      if (plan.id !== id) return plan;
      const current = splitPlanDescription(plan.description);
      const updated = { ...current, [field]: value };
      return { ...plan, description: joinPlanDescription(updated.description, updated.sub_description) };
    }));
  };

  const savePlan = async (plan: SubscriptionPlan) => {
    setBusyId(plan.id);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const updated = await subscriptionService.updatePlan(plan.id, {
        name: plan.name,
        description: plan.description,
        price: plan.price,
        duration_days: plan.duration_days,
        hiring_limit: plan.hiring_limit,
        interview_request_limit: plan.interview_request_limit,
      });
      setPlans((rows) => rows.map((item) => item.id === plan.id ? updated : item));
      setSuccessMessage(`${updated.name} plan updated.`);
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not update plan."); }
    finally { setBusyId(null); }
  };

  const togglePlan = async (plan: SubscriptionPlan) => {
    setBusyId(plan.id);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const updated = await subscriptionService.updatePlan(plan.id, { is_active: !plan.is_active });
      setPlans((rows) => rows.map((item) => item.id === plan.id ? updated : item));
      setSuccessMessage(`${updated.name} plan ${updated.is_active ? "enabled" : "disabled"}.`);
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not change plan status."); }
    finally { setBusyId(null); }
  };

  const refreshPlan = async (id: number) => {
    setBusyId(id);
    setErrorMessage("");
    try {
      const latest = await subscriptionService.getPlan(id);
      setPlans((rows) => rows.map((item) => item.id === id ? latest : item));
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not load plan details."); }
    finally { setBusyId(null); }
  };

  const editAccount = async (id: number) => {
    setErrorMessage("");
    const account = accounts.find((row) => row.id === id);
    if (!account) {
      setErrorMessage("Could not find that payment account. Refresh the page and try again.");
      return;
    }
    setAccountDraft({ account_type: account.account_type, provider_name: account.provider_name, account_identifier: account.account_identifier, account_holder_name: account.account_holder_name, instructions: account.instructions });
    setEditingAccountId(id);
  };

  const submitAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const saved = editingAccountId === null
        ? await subscriptionService.createAdminPaymentAccount(accountDraft)
        : await subscriptionService.updateAdminPaymentAccount(editingAccountId, accountDraft);
      setAccounts((rows) => editingAccountId === null ? [...rows, saved] : rows.map((item) => item.id === saved.id ? saved : item));
      setAccountDraft(EMPTY_ACCOUNT);
      setEditingAccountId(null);
      setSuccessMessage(editingAccountId === null ? "Payment account created." : "Payment account updated.");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not save payment account."); }
    finally { setSaving(false); }
  };

  const deleteAccount = async (account: PaymentAccount) => {
    if (!await confirm({ title: "Delete payment account", description: `Delete ${account.provider_name} payment account? This action cannot be undone.`, confirmLabel: "Delete account", danger: true })) return;
    setBusyId(account.id);
    setErrorMessage("");
    try {
      await subscriptionService.deleteAdminPaymentAccount(account.id);
      setAccounts((rows) => rows.filter((item) => item.id !== account.id));
      if (editingAccountId === account.id) { setEditingAccountId(null); setAccountDraft(EMPTY_ACCOUNT); }
      setSuccessMessage("");
      toast.success("Payment account deleted.");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not delete payment account."); }
    finally { setBusyId(null); }
  };

  const reviewPayment = async (payment: PaymentTransaction, action: "approve" | "reject") => {
    const promptResult = await prompt({ title: action === "approve" ? "Approve payment" : "Reject payment", description: action === "approve" ? "Add an optional verification note for this payment." : "Provide a reason for rejecting this payment.", inputLabel: action === "approve" ? "Verification note (optional)" : "Rejection reason", inputPlaceholder: action === "approve" ? "Enter a note" : "Enter a reason", required: action === "reject", confirmLabel: action === "approve" ? "Approve payment" : "Reject payment", danger: action === "reject" });
    if (promptResult === null) return;
    const note = promptResult;
    setBusyId(payment.id);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      if (action === "approve") await subscriptionService.approvePayment(payment.id, note.trim());
      else await subscriptionService.rejectPayment(payment.id, note.trim());
      setPending((rows) => rows.filter((row) => row.id !== payment.id));
      setSuccessMessage("");
      toast.success(action === "approve" ? "Payment approved and subscription activated." : "Payment rejected.");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : `Could not ${action} payment.`); }
    finally { setBusyId(null); }
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-7">
        <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Subscriptions & payments</h1><p className="mt-1 text-sm text-slate-600">Manage subscription plans and payment accounts, then review organization payment submissions.</p></div><Button type="button" variant="outline" onClick={loadData} isLoading={loading}>Refresh</Button></header>
        {dialog}
        {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessage}</p>}
        {successMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{successMessage}</p>}
        {loading ? <p role="status" className="py-6 text-sm text-slate-600">Loading subscription administration...</p> : <>
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            <SectionHeading title="Subscription plans" description="Create, update, or enable and disable plans. Plans are retained and cannot be deleted." count={plans.length} expanded={expandedSections.plans} onToggle={() => toggleSection("plans")} />
            {expandedSections.plans && <div id="subscription-plans-content" className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary-50/70 p-3 sm:p-4"><div><p className="text-sm font-semibold text-slate-900">Create a subscription plan</p><p className="text-xs text-slate-600">Add a new plan to the available choices.</p></div><Button type="button" variant="outline" className="gap-2" aria-expanded={isCreatePlanOpen} onClick={() => setIsCreatePlanOpen((open) => !open)}>{isCreatePlanOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{isCreatePlanOpen ? "Close form" : "Add plan"}</Button></div>
              {isCreatePlanOpen && <form onSubmit={submitPlan} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-medium text-slate-600">Plan name<select required value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value as PlanDraft["name"] }))} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">{["basic", "silver", "gold", "premium"].map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
                <label className="text-xs font-medium text-slate-600">Price<input required type="number" min="0.01" step="0.01" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600">Duration (days)<input required type="number" min="1" value={draft.duration_days} onChange={(event) => setDraft((current) => ({ ...current, duration_days: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600">Hiring candidates<input required type="number" min="0" value={draft.hiring_limit} onChange={(event) => setDraft((current) => ({ ...current, hiring_limit: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-4">Description<textarea required rows={2} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-4">Sub description<textarea rows={2} value={draft.sub_description} onChange={(event) => setDraft((current) => ({ ...current, sub_description: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                <div className="sm:col-span-2 lg:col-span-4"><Button type="submit" isLoading={saving} disabled={saving}>Create plan</Button></div>
              </form>}
              {plans.map((plan) => {
                const expanded = expandedPlanId === plan.id;
                return <article key={plan.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-primary-200">
                  <button type="button" aria-expanded={expanded} onClick={() => setExpandedPlanId(expanded ? null : plan.id)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-50 sm:px-5">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold capitalize text-slate-900">{plan.name}</span><span className="text-sm text-slate-600">{Number(plan.price).toLocaleString()} ETB · {plan.duration_days} days · {plan.hiring_limit} hires</span></span>
                    <span className="flex shrink-0 items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${plan.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{plan.is_active ? "Enabled" : "Disabled"}</span><span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-primary-800">{expanded ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span></span>
                  </button>
                  {expanded && <div className="grid gap-3 border-t border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
                    <label className="text-xs font-medium text-slate-600">Name<select value={plan.name} onChange={(event) => editPlanField(plan.id, "name", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">{["basic", "silver", "gold", "premium"].map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
                    <label className="text-xs font-medium text-slate-600">Price<input type="number" min="0.01" step="0.01" value={plan.price} onChange={(event) => editPlanField(plan.id, "price", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <label className="text-xs font-medium text-slate-600">Duration (days)<input type="number" min="1" value={plan.duration_days} onChange={(event) => editPlanField(plan.id, "duration_days", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <label className="text-xs font-medium text-slate-600">Hiring candidates<input type="number" min="0" value={plan.hiring_limit} onChange={(event) => editPlanField(plan.id, "hiring_limit", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <label className="text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-4">Description<textarea rows={2} value={splitPlanDescription(plan.description).description} onChange={(event) => editPlanDescription(plan.id, "description", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <label className="text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-4">Sub description<textarea rows={2} value={splitPlanDescription(plan.description).sub_description} onChange={(event) => editPlanDescription(plan.id, "sub_description", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4"><Button type="button" size="sm" variant="outline" isLoading={busyId === plan.id} disabled={busyId !== null || saving} onClick={() => refreshPlan(plan.id)}>Reload</Button><Button type="button" size="sm" disabled={busyId !== null || saving} onClick={() => void savePlan(plan)}>Save changes</Button><Button type="button" size="sm" variant={plan.is_active ? "outline" : "primary"} disabled={busyId !== null || saving} onClick={() => void togglePlan(plan)}>{plan.is_active ? "Disable plan" : "Enable plan"}</Button></div>
                  </div>}
                </article>;
              })}
            </div>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            <SectionHeading title="Payment accounts" description="Manage the accounts shown to employers during payment submission." count={accounts.length} expanded={expandedSections.accounts} onToggle={() => toggleSection("accounts")} />
            {expandedSections.accounts && <div className="mt-4 space-y-4">
            <form onSubmit={submitAccount} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-600">Account type<select required value={accountDraft.account_type} onChange={(event) => setAccountDraft((current) => ({ ...current, account_type: event.target.value as AccountDraft["account_type"] }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="bank">Bank</option><option value="telebirr">Telebirr</option></select></label>
              <label className="text-xs font-medium text-slate-600">Provider name<input required maxLength={100} value={accountDraft.provider_name} onChange={(event) => setAccountDraft((current) => ({ ...current, provider_name: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium text-slate-600">Account identifier<input required maxLength={255} value={accountDraft.account_identifier} onChange={(event) => setAccountDraft((current) => ({ ...current, account_identifier: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium text-slate-600">Account holder<input required maxLength={255} value={accountDraft.account_holder_name} onChange={(event) => setAccountDraft((current) => ({ ...current, account_holder_name: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium text-slate-600 sm:col-span-2">Payment instructions<textarea rows={2} value={accountDraft.instructions} onChange={(event) => setAccountDraft((current) => ({ ...current, instructions: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
              <div className="flex gap-2"><Button type="submit" isLoading={saving} disabled={saving}>{editingAccountId === null ? "Add payment account" : "Save payment account"}</Button>{editingAccountId !== null && <Button type="button" variant="outline" onClick={() => { setEditingAccountId(null); setAccountDraft(EMPTY_ACCOUNT); }}>Cancel edit</Button>}</div>
            </form>
            <div className="divide-y divide-slate-100">{accounts.map((account) => <div key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"><div className="min-w-0"><p className="font-medium text-slate-900">{account.provider_name} <span className="text-xs uppercase text-slate-500">{account.account_type}</span></p><p className="break-words text-sm text-slate-600">{account.account_identifier} · {account.account_holder_name}</p></div><div className="flex gap-2"><Button type="button" size="sm" variant="outline" isLoading={busyId === account.id} disabled={busyId !== null} onClick={() => editAccount(account.id)}>Edit</Button><Button type="button" size="sm" variant="danger" disabled={busyId !== null} onClick={() => deleteAccount(account)}>Delete</Button></div></div>)}</div>
            </div>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            <SectionHeading title="Pending payments" description="Review submissions; approval activates the associated organization subscription." count={pending.length} expanded={expandedSections.payments} onToggle={() => toggleSection("payments")} />
            {expandedSections.payments && <div className="mt-4">{pending.length ? <div className="space-y-3">{pending.map((payment) => <article key={payment.id} className="rounded-xl border border-slate-200 p-4"><div className="grid gap-2 text-sm sm:grid-cols-2"><p><strong>Reference:</strong> {payment.transaction_reference}</p><p><strong>Amount:</strong> {Number(payment.amount).toLocaleString()}</p><p><strong>Method:</strong> {payment.payment_method}</p><p><strong>Account:</strong> {payment.payment_account_name} ({payment.account_identifier_snapshot})</p><p><strong>Submitted:</strong> {new Date(payment.created_at).toLocaleString()}</p><p><a href={payment.receipt_url} target="_blank" rel="noreferrer" className="font-semibold text-primary-700 hover:underline">Open receipt</a></p></div><div className="mt-4 flex gap-2"><Button type="button" size="sm" isLoading={busyId === payment.id} disabled={busyId !== null} onClick={() => reviewPayment(payment, "approve")}>Approve</Button><Button type="button" size="sm" variant="danger" disabled={busyId !== null} onClick={() => reviewPayment(payment, "reject")}>Reject</Button></div></article>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No pending payments.</p>}</div>}
          </section>
        </>}
      </div>
    </DashboardLayout>
  );
}
