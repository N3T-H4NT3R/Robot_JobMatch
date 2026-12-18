"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock3, CreditCard, ReceiptText } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/Button";
import { subscriptionService, SubscriptionApiError, splitPlanDescription, type PaymentAccount, type SubscriptionPlan } from "@/lib/api/services/subscription";
import { organizationApi, type VerificationStatus } from "@/lib/api/services/organization";

export default function EmployerPaymentPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [accounts, setAccounts] = useState<PaymentAccount[]>([]);
  const [planId, setPlanId] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [isPaymentInstructionsExpanded, setIsPaymentInstructionsExpanded] = useState(false);
  const [transactionReference, setTransactionReference] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [organizationStatus, setOrganizationStatus] = useState<VerificationStatus | null>(null);

  useEffect(() => {
    let active = true;
    const queryPlanId = Number(new URLSearchParams(window.location.search).get("plan_id"));
    organizationApi.getMine()
      .then(async (organization) => {
        if (!active) return;
        setOrganizationStatus(organization.verification_status);
        if (organization.verification_status !== "verified") return;
        const [availablePlans, availableAccounts] = await Promise.all([subscriptionService.listActivePlans(), subscriptionService.listPaymentAccounts()]);
        if (!active) return;
        setPlans(availablePlans);
        setAccounts(availableAccounts);
        const selected = availablePlans.find((plan) => plan.id === queryPlanId) ?? availablePlans[0];
        setPlanId(selected?.id ?? null);
        setAccountId(availableAccounts[0]?.id ?? null);
      })
      .catch((error: unknown) => { if (active) setErrorMessage(error instanceof Error ? error.message : "Could not verify organization approval."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedPlan = plans.find((plan) => plan.id === planId);
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const hasSubscriptionInProgress = /already have a pending or active subscription/i.test(errorMessage);

  const submitPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReceiptError("");
    if (!selectedPlan || !selectedAccount) {
      setErrorMessage("Choose an available plan and payment account.");
      return;
    }
    try {
      const parsedReceiptUrl = new URL(receiptUrl.trim());
      const hostnameParts = parsedReceiptUrl.hostname.split(".");
      const topLevelDomain = hostnameParts.at(-1) ?? "";
      const hasPublicHost = hostnameParts.length > 1 && topLevelDomain.length >= 2 && /^[a-z]{2,}$/i.test(topLevelDomain) && !parsedReceiptUrl.hostname.endsWith(".local");
      if (!(parsedReceiptUrl.protocol === "https:" || parsedReceiptUrl.protocol === "http:") || !hasPublicHost || parsedReceiptUrl.hostname === "localhost") throw new Error("invalid public URL");
    } catch {
      setReceiptError("Enter a public receipt link with a valid domain ending, such as https://example.com/receipt. Short domains like jd.g are not accepted.");
      return;
    }
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      await subscriptionService.submitPayment({
        plan_id: selectedPlan.id,
        payment_account: selectedAccount.id,
        payment_method: selectedAccount.account_type === "telebirr" ? "telebirr" : "bank_transfer",
        transaction_reference: transactionReference.trim(),
        receipt_url: receiptUrl.trim(),
      });
      toast.success("Payment submitted. It is awaiting admin review.");
      router.replace("/employer/subscription");
    } catch (error) {
      if (error instanceof SubscriptionApiError) {
        const isExistingSubscription = /already have a pending or active subscription/i.test(error.message);
        const data = error.data && typeof error.data === "object" ? error.data as { details?: unknown } : null;
        const details = data?.details && typeof data.details === "object" ? data.details as Record<string, unknown> : {};
        const receiptValidationFailed = Boolean(details.receipt_url) || /receipt_url.*valid URL|Enter a valid URL/i.test(error.message);
        if (receiptValidationFailed) {
          setReceiptError("Enter a valid public receipt URL beginning with https:// or http://.");
          setErrorMessage("");
        }
        if (!(error.status === 400 && (isExistingSubscription || receiptValidationFailed))) {
          console.error(`Could not submit subscription payment. status=${error.status} message=${error.message} response=${JSON.stringify(error.data)}`);
        }
      } else {
        console.error("Could not submit subscription payment.", error);
      }
      const message = error instanceof Error ? error.message : "Could not submit payment.";
      setErrorMessage(/already have a pending or active subscription/i.test(message)
        ? "You already have a pending or active subscription."
        : message);
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--color-background)] px-3 py-4 sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-xl space-y-4 sm:space-y-5">
        <Link href="/employer/packages" className="inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Plans</Link>
        <header><p className="text-sm font-semibold uppercase tracking-wide text-primary-700">Employer subscription</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Submit payment</h1></header>
        {errorMessage && (hasSubscriptionInProgress ? (
          <section role="alert" className="overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 shadow-sm">
            <div className="flex items-start gap-3 p-4 sm:gap-4 sm:p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 ring-1 ring-amber-200"><Clock3 className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-slate-900">Subscription already in progress</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">You already have a pending or active subscription, so another payment cannot be submitted. Check its status and payment history.</p>
                <Link href="/employer/subscription" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-900">View subscription status<ArrowRight className="h-4 w-4" /></Link>
              </div>
            </div>
          </section>
        ) : <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessage}</p>)}
        {isLoading ? <p role="status" className="py-6 text-sm text-slate-600">Checking organization approval...</p> : organizationStatus !== "verified" ? (
          <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
            <h2 className="font-semibold">Organization approval required</h2>
            <p>{errorMessage || (organizationStatus === "rejected" ? "Your organization was not approved. Update your organization profile or documents and submit them for review." : organizationStatus === "pending" ? "Your organization is awaiting verification. You can submit a subscription payment after approval." : "Create your organization profile and complete verification before submitting a subscription payment.")}</p>
            <Link href="/employer/profile" className="inline-flex font-semibold text-primary-800 underline">Review organization profile</Link>
          </section>
        ) : !plans.length || !accounts.length ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Payment cannot be submitted because no active plan or payment account is available. Contact an administrator.</p>
        ) : (
          <form onSubmit={submitPayment} className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <section className="rounded-2xl border border-primary-100 bg-primary-50 p-3">
              <p className="text-sm font-medium text-primary-900">Selected subscription plan</p>
              {selectedPlan && <>
                <h2 className="mt-1 text-base font-bold capitalize text-slate-900">{selectedPlan.name} <span className="font-medium text-slate-600">· {Number(selectedPlan.price).toLocaleString()} ETB / {selectedPlan.duration_days} days</span></h2>
                <p className="mt-1 line-clamp-1 text-sm leading-5 text-primary-900">{splitPlanDescription(selectedPlan.description).description}</p>
              </>}
            </section>
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><CreditCard className="h-5 w-5 text-primary-700" /> Choose a payment account</h2>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Choose a payment account">
                {accounts.map((account) => {
                  const isSelected = account.id === accountId;
                  const method = account.account_type === "telebirr" ? "Telebirr" : "Bank transfer";
                  return <article key={account.id} className={`rounded-xl border p-2.5 transition ${isSelected ? "border-primary-600 bg-primary-50 shadow-sm ring-1 ring-primary-200" : "border-slate-200 bg-white"}`}>
                    <label className="block cursor-pointer focus-within:outline-none">
                      <input className="sr-only" type="radio" name="payment-account" value={account.id} checked={isSelected} onChange={() => setAccountId(account.id)} />
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900">{account.provider_name}</span>
                          <span className="mt-0.5 block break-all font-mono text-xs text-slate-700">{account.account_identifier}</span>
                        </span>
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${isSelected ? "border-primary-700" : "border-slate-300"}`}>{isSelected && <span className="h-2.5 w-2.5 rounded-full bg-primary-700" />}</span>
                      </span>
                      <span className="mt-1.5 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">{method}</span>
                      <span className="mt-1.5 block border-t border-slate-200 pt-1.5 text-xs text-slate-600"><span className="font-medium text-slate-800">Account holder:</span> {account.account_holder_name}</span>
                    </label>
                  </article>;
                })}
              </div>
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-3" aria-labelledby="payment-instructions-heading">
                <div className="flex items-center justify-between gap-3">
                  <h3 id="payment-instructions-heading" className="text-sm font-semibold text-slate-900">Payment instructions</h3>
                  <button type="button" className="shrink-0 text-sm font-semibold text-primary-700 hover:underline" aria-expanded={isPaymentInstructionsExpanded} onClick={() => setIsPaymentInstructionsExpanded((expanded) => !expanded)}>{isPaymentInstructionsExpanded ? "Show less" : "Show more"}</button>
                </div>
                {isPaymentInstructionsExpanded ? <div className="mt-2 space-y-3 text-xs leading-5 text-slate-700 sm:text-sm">
                  <ol className="list-decimal space-y-1 pl-5">
                    <li><strong>Select plan:</strong> Choose a subscription plan and review its price and benefits.</li>
                    <li><strong>Choose payment account:</strong> Select a bank or Telebirr account from the available options.</li>
                    <li><strong>Make payment:</strong> Transfer the exact amount to the selected account.</li>
                    <li><strong>Enter receipt URL:</strong> Paste the receipt URL received via SMS from your payment provider after the transaction.</li>
                    <li><strong>Enter reference ID:</strong> Provide the transaction reference ID.</li>
                    <li><strong>Submit payment:</strong> Review your details and submit your payment for admin verification.</li>
                  </ol>
                  <div><p className="font-semibold text-slate-900">Important notes</p><ul className="mt-1 list-disc space-y-1 pl-5"><li>Your subscription will only be activated after the admin verifies and approves your payment.</li><li>Ensure all payment details are correct before submitting.</li></ul></div>
                </div> : <p className="mt-1 text-xs leading-4 text-slate-600">Choose an account, transfer the exact amount, then submit your receipt URL and transaction reference.</p>}
              </section>
              <label className="block min-w-0 text-sm font-medium text-slate-700">Transaction reference
                <input required maxLength={255} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} className="mt-1 block h-9 w-full min-w-0 rounded-xl border border-slate-300 px-3 py-1.5" />
              </label>
            </section>
            <section className="space-y-2">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900"><ReceiptText className="h-5 w-5 text-primary-700" /> Receipt</h2>
              <label className="block min-w-0 text-sm font-medium text-slate-700">Public receipt URL
                <input required type="url" maxLength={1000} placeholder="https://..." aria-invalid={Boolean(receiptError)} aria-describedby={receiptError ? "receipt-url-error" : undefined} value={receiptUrl} onChange={(event) => { setReceiptUrl(event.target.value); setReceiptError(""); }} className={`mt-1 block h-10 w-full min-w-0 rounded-xl border px-3 py-2 outline-none transition focus:ring-2 ${receiptError ? "border-red-300 focus:border-red-400 focus:ring-red-100" : "border-slate-300 focus:border-primary-500 focus:ring-primary-100"}`} />
                {receiptError && <span id="receipt-url-error" role="alert" className="mt-1.5 block text-xs font-medium text-red-700">{receiptError}</span>}
              </label>
            </section>
            <Button type="submit" className="h-auto min-h-9 w-full whitespace-normal px-3 py-1.5 text-center leading-5" isLoading={isSubmitting} disabled={isSubmitting || !selectedPlan || !selectedAccount}>Submit payment</Button>
          </form>
        )}
      </div>
    </main>
  );
}
