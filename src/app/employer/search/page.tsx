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
  const [registeredSkills, setRegisteredSkills] = useState<string[]>([]);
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
    void employerService.searchCandidates(criteria, profiles).then(setCandidates);
  }, [candidatePages, criteria]);

  useEffect(() => {
    let active = true;
    void professionalsService.skills()
      .then((skills) => { if (active) setRegisteredSkills(skills.map((skill) => skill.name)); })
      .catch((error: unknown) => { console.error("Could not load available candidate skills.", error); });
    return () => { active = false; };
  }, []);

  const hasMoreCandidates = Boolean(candidatePages?.at(-1)?.next);
  const totalCandidatePages = candidatePages?.[0] ? Math.ceil(candidatePages[0].count / pageSize) : 0;
  const isRankingAllCandidates = totalCandidatePages > 0 && (candidatePages?.length ?? 0) < totalCandidatePages;
  useEffect(() => {
    if (!accessGranted || checkingAccess || !totalCandidatePages || size >= totalCandidatePages) return;
    void setSize(totalCandidatePages);
  }, [accessGranted, checkingAccess, setSize, size, totalCandidatePages]);

  const availableSkills = [...new Set([...registeredSkills, ...(candidatePages?.flatMap((page) => page.results.flatMap((profile) => profile.skills ?? [])) ?? [])])]
    .filter((skill) => skill.trim())
    .sort((left, right) => left.localeCompare(right));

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

  useEffect(() => {
    if (!isMobileFilterOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setIsMobileFilterOpen(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMobileFilterOpen]);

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
          <FilterPanel criteria={criteria} availableSkills={availableSkills} onChange={setCriteria} />
        </div>

        {/* Main Content */}
        <div className="flex-1">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Talent discovery</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Smart Candidate Matching</h1>
              <p className="mt-1 text-sm leading-6 text-slate-500">Discover verified professionals ranked against your recruitment criteria.</p>
            </div>
            
            <Button 
              variant="outline" 
              aria-haspopup="dialog"
              className="min-h-11 w-full justify-center gap-2 rounded-xl border-slate-200 bg-white shadow-sm sm:w-auto md:hidden"
              onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </Button>
          </div>

          {/* Global Search Bar (Main) */}
          <div className="mb-6 relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by name, role, or skill..." 
              value={criteria.query}
              onChange={(e) => setCriteria({...criteria, query: e.target.value})}
              className="w-full rounded-2xl border border-slate-200 bg-white py-2 pl-12 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          {/* Mobile Filter Panel */}
          {isMobileFilterOpen && <div className="fixed inset-0 z-50 md:hidden">
            <button type="button" aria-label="Close filters" onClick={() => setIsMobileFilterOpen(false)} className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" />
            <aside role="dialog" aria-modal="true" aria-labelledby="mobile-filter-title" className="filter-drawer-enter absolute inset-y-0 left-0 flex w-[min(92vw,25rem)] flex-col bg-white shadow-2xl shadow-slate-950/20">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">Candidate search</p><h2 id="mobile-filter-title" className="mt-0.5 text-lg font-semibold text-slate-950">Filters</h2></div><button type="button" aria-label="Close filters" onClick={() => setIsMobileFilterOpen(false)} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><X className="h-5 w-5" /></button></div>
              <div className="min-h-0 flex-1"><FilterPanel mobileDrawer criteria={criteria} availableSkills={availableSkills} onChange={setCriteria} /></div>
              <div className="border-t border-slate-100 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"><Button type="button" className="min-h-11 w-full justify-center rounded-xl" onClick={() => setIsMobileFilterOpen(false)}>Show {candidates.length} candidates</Button></div>
            </aside>
          </div>}

          {/* Results Header */}
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              {checkingAccess ? "Checking search access..." : !accessGranted ? "Complete access requirements to search" : isLoading || isRankingAllCandidates ? "Loading and ranking candidates..." : candidateError ? "Candidate search is unavailable" : (
                <>Showing <span className="font-semibold text-slate-900">{candidates.length}</span> candidates ranked by matching score</>
              )}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-50"></span>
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
          {checkingAccess || (accessGranted && (isLoading || (!candidateError && isRankingAllCandidates))) ? (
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
                  <h3 className="text-lg font-medium text-slate-900">No candidate profiles available</h3>
                  <p className="text-slate-500 mt-1">Candidates will appear here when profiles are available.</p>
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
