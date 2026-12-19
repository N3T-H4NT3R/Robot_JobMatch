"use client";

import { useCallback, useState, useEffect } from "react";
import useSWRInfinite from "swr/infinite";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { FilterPanel } from "@/components/employer/FilterPanel";
import { CandidateCard } from "@/components/employer/CandidateCard";
import { Search, SlidersHorizontal, Building2, CreditCard, ShieldAlert, ReceiptText, RefreshCw, Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { employerService, MatchedCandidate, SearchCriteria, DEFAULT_SEARCH_CRITERIA } from "@/lib/api/services/employer";
import { professionalsService, type ProfessionalProfilePage } from "@/lib/api/services/professionals";
import { InterviewRequestModal } from "@/components/employer/InterviewRequestModal";
import { organizationApi } from "@/lib/api/services/organization";
import { subscriptionService } from "@/lib/api/services/subscription";

type AccessRequirements = {
  organizationVerified: boolean | null;
  activeSubscription: boolean | null;
  successfulPayment: boolean | null;
};

const unknownAccessRequirements: AccessRequirements = {
  organizationVerified: null,
  activeSubscription: null,
  successfulPayment: null,
};

export default function EmployerSearchPage() {
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [candidates, setCandidates] = useState<MatchedCandidate[]>([]);
  const [candidateCount, setCandidateCount] = useState(0);
  const [accessRequirements, setAccessRequirements] = useState<AccessRequirements>(unknownAccessRequirements);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const accessGranted = accessRequirements.organizationVerified === true
    && accessRequirements.activeSubscription === true
    && accessRequirements.successfulPayment === true;
  const pageSize = 25;
  const { data: candidatePages, error: candidateError, isLoading, isValidating, size, setSize, mutate } = useSWRInfinite<ProfessionalProfilePage>(
    (pageIndex, previousPage) => !accessGranted || (previousPage && !previousPage.next)
      ? null
      : `candidate-search-page-${pageIndex + 1}`,
    (key: string) => professionalsService.candidatesPage(Number(key.split("-").at(-1)), pageSize),
    { dedupingInterval: 60_000, focusThrottleInterval: 60_000, keepPreviousData: true, shouldRetryOnError: false, revalidateOnFocus: false, revalidateOnReconnect: false },
  );

    const handleToggleSave = async (id: string) => {
    await employerService.toggleSaveCandidate(id);
    // Update local state to reflect the filled bookmark icon
    setCandidates(prev => prev.map(c => 
      c.id === id ? { ...c, isSaved: !c.isSaved } : c
    ));
  };
  
  // Centralized Search Criteria State
  const [criteria, setCriteria] = useState<SearchCriteria>(DEFAULT_SEARCH_CRITERIA);

  // Interview Modal State
  const [selectedCandidate, setSelectedCandidate] = useState<MatchedCandidate | null>(null);

  useEffect(() => {
    const profiles = candidatePages?.flatMap((page) => page.results) ?? [];
    setCandidateCount(candidatePages?.[0]?.count ?? 0);
    void employerService.searchCandidates(criteria, profiles).then(setCandidates);
  }, [candidatePages, criteria]);

  const hasMoreCandidates = Boolean(candidatePages?.at(-1)?.next);

  const refreshAccessRequirements = useCallback(async (): Promise<AccessRequirements> => {
    setCheckingAccess(true);
    const [organizationResult, subscriptionsResult, paymentsResult] = await Promise.allSettled([
      organizationApi.getMine(),
      subscriptionService.currentSubscriptions(),
      subscriptionService.listPayments(),
    ]);
    const organization = organizationResult.status === "fulfilled" ? organizationResult.value : null;
    const organizationDocumentsVerified = organization !== null
      && Array.isArray(organization.documents)
      && organization.documents.length > 0
      && organization.documents.every((document) => document.verification_status === "verified");
    const requirements: AccessRequirements = {
      organizationVerified: organization ? organization.verification_status === "verified" && organizationDocumentsVerified : null,
      activeSubscription: subscriptionsResult.status === "fulfilled" ? subscriptionsResult.value.some((item) => item.status === "active") : null,
      successfulPayment: paymentsResult.status === "fulfilled" ? paymentsResult.value.some((item) => item.status === "successful") : null,
    };
    setAccessRequirements(requirements);
    setCheckingAccess(false);
    return requirements;
  }, []);

  useEffect(() => { void refreshAccessRequirements(); }, [refreshAccessRequirements]);

  const accessChecks = [
    { label: "Verified organization", passed: accessRequirements.organizationVerified, icon: Building2 },
    { label: "Active subscription", passed: accessRequirements.activeSubscription, icon: CreditCard },
    { label: "Successful payment", passed: accessRequirements.successfulPayment, icon: ReceiptText },
  ];
  const unmetAccessRequirements = accessChecks.filter((item) => item.passed === false).map((item) => item.label);

  return (
    <DashboardLayout role="employer">
      <div className="flex flex-col md:flex-row gap-6">
        
        {/* Desktop Filters */}
        <div className="hidden md:block w-72 shrink-0">
          <FilterPanel criteria={criteria} onChange={setCriteria} />
        </div>

        {/* Main Content */}
        <div className="flex-1">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Smart Candidate Matching</h1>
              <p className="text-slate-500 text-sm mt-1">Verified professionals ranked against your recruitment criteria.</p>
            </div>
            
            <Button 
              variant="outline" 
              className="md:hidden flex items-center gap-2"
              onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </Button>
          </div>

          {/* Global Search Bar (Main) */}
          <div className="mb-6 relative">
            <Search className="w-5 h-5 absolute left-4 top-3.5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by name, role, or skill..." 
              value={criteria.query}
              onChange={(e) => setCriteria({...criteria, query: e.target.value})}
              className="w-full pl-12 pr-4 py-3 border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-slate-900"
            />
          </div>

          {/* Mobile Filter Panel */}
          {isMobileFilterOpen && (
            <div className="md:hidden mb-6">
              <FilterPanel criteria={criteria} onChange={setCriteria} />
            </div>
          )}

          {/* Results Header */}
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-slate-500">
              {checkingAccess ? "Checking search access..." : !accessGranted ? "Complete access requirements to search" : isLoading ? "Loading candidates..." : candidateError ? "Candidate search is unavailable" : (
                <>Found <span className="font-semibold text-slate-900">{candidates.length}</span> matches in {candidatePages?.flatMap((page) => page.results).length ?? 0} loaded of {candidateCount} candidates</>
              )}
            </p>
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Verified profiles only
            </div>
          </div>

          {!checkingAccess && (!accessGranted || candidateError) && (
            <section role="alert" className="mb-5 overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 shadow-sm">
              <div className="p-5 sm:p-7">
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 ring-1 ring-amber-200"><ShieldAlert className="h-5 w-5" /></span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">{accessGranted ? "Candidate search is unavailable" : "Candidate search is currently blocked"}</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{accessGranted
                      ? "All three access requirements are complete, but candidate profiles could not be loaded. Check access again to retry."
                      : unmetAccessRequirements.length > 0
                        ? "Candidate search requires all three access requirements. Check the statuses below."
                        : accessChecks.some((item) => item.passed === null)
                          ? "We could not verify all access requirements. Check access again to retry."
                          : candidateError instanceof BackendApiError && candidateError.status === 401
                            ? "Your session has expired. Sign in again to continue."
                            : candidateError instanceof BackendApiError && candidateError.status === 403
                              ? "Your organization needs to meet all three access requirements below."
                              : "Candidate profiles could not be loaded. Candidate search requires all three access requirements below."}</p>
                  </div>
                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-3">
                  {accessChecks.map(({ label, passed, icon: Icon }) => (
                    <div key={label} className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold ${passed === true ? "border-emerald-200 bg-emerald-50 text-emerald-900" : passed === false ? "border-amber-200 bg-amber-50 text-amber-950" : "border-slate-200 bg-white/90 text-slate-700"}`}>
                      {passed === true ? <Check className="h-4 w-4 shrink-0 text-emerald-700" /> : passed === false ? <X className="h-4 w-4 shrink-0 text-amber-700" /> : <Icon className="h-4 w-4 shrink-0 text-slate-500" />}
                      <span>{label}: {checkingAccess ? "Checking…" : passed === true ? "Complete" : passed === false ? "Incomplete" : "Could not check"}</span>
                    </div>
                  ))}
                </div>
                {!checkingAccess && unmetAccessRequirements.length === 0 && accessChecks.some((item) => item.passed === null) && <p className="mt-3 text-sm text-slate-600">We couldn’t check every requirement. Refresh the page or contact support if the problem continues.</p>}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/employer/profile" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-950 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-100"><Building2 className="h-4 w-4" />Organization profile</Link>
                  <Link href="/employer/subscription" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-900"><CreditCard className="h-4 w-4" />Subscription &amp; billing</Link>
                  <Button type="button" variant="outline" className="min-h-10" disabled={isValidating || checkingAccess} onClick={async () => { const requirements = await refreshAccessRequirements(); if (accessGranted && requirements.organizationVerified && requirements.activeSubscription && requirements.successfulPayment) await mutate(); }}><RefreshCw className={`mr-2 h-4 w-4 ${isValidating || checkingAccess ? "animate-spin" : ""}`} />Check access again</Button>
                </div>
              </div>
            </section>
          )}

          {/* Loading Skeletons */}
          {checkingAccess || (accessGranted && isLoading) ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-72 animate-pulse">
                  <div className="flex gap-4 mb-4">
                    <div className="w-12 h-12 bg-slate-200 rounded-full"></div>
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                      <div className="h-3 bg-slate-200 rounded w-1/3"></div>
                    </div>
                  </div>
                  <div className="space-y-3 mb-4">
                    <div className="h-3 bg-slate-200 rounded w-full"></div>
                    <div className="h-3 bg-slate-200 rounded w-5/6"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : !accessGranted || candidateError ? null : (
            /* Results Grid */
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {candidates.map((candidate) => (
                  <CandidateCard 
                    key={candidate.id} 
                    candidate={candidate} 
                    onRequestInterview={(c) => setSelectedCandidate(c)} 
                    onSave={handleToggleSave}
                  />
                ))}
              </div>
              
              {/* Empty State */}
              {candidates.length === 0 && (
                <div className="text-center py-20 bg-white border border-slate-200 rounded-xl border-dashed">
                  <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-slate-900">No candidates match your criteria</h3>
                  <p className="text-slate-500 mt-1">Try adjusting your filters, location, or minimum experience.</p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => setCriteria(DEFAULT_SEARCH_CRITERIA)}
                  >
                    Clear Filters
                  </Button>
                </div>
              )}
              {hasMoreCandidates && (
                <div className="mt-6 flex justify-center">
                  <Button variant="outline" disabled={isValidating} onClick={() => void setSize(size + 1)}>
                    {isValidating ? "Loading…" : "Load more candidates"}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Interview Modal */}
      <InterviewRequestModal 
        isOpen={!!selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
        candidateId={selectedCandidate?.id || ""}
        candidateName={selectedCandidate?.name || ""}
      />
    </DashboardLayout>
  );
}
