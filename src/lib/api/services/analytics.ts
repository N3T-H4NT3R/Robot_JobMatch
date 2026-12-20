import { organizationApi } from "./organization";
import { professionalsService, type ProfessionalProfile } from "./professionals";
import { recruitmentService, type CandidateRejection } from "./recruitment";
import { subscriptionService, type PaymentTransaction } from "./subscription";
import type { AdminOrganization } from "./organization";

export interface DashboardFilters {
  category?: string;
  location?: string;
}

export interface AggregatedMetrics {
  totalCandidates: number | null;
  verifiedCandidates: number | null;
  pendingVerifications: number | null;
  unavailableCandidates: number | null;
  genderSplit: { male: number | null; female: number | null };
  categorySplit: { name: string; value: number }[];
  locationSplit: { name: string; value: number }[];
  candidateCategories: string[];
  candidateLocations: string[];
  totalEmployers: number | null;
  verifiedEmployers: number | null;
  activeSubscriptions: { gold: number | null; silver: number | null; basic: number | null };
  totalRevenue: number | null;
  interviewsSent: number | null;
  interviewsAccepted: number | null;
  interviewsDeclined: number | null;
  interviewsCompleted: number | null;
  placementsCommenced: number | null;
  flaggedCandidates: number | null;
}

function displayCategory(value: string) {
  const normalized = value.trim().toLowerCase().replaceAll("_", " ");
  const labels: Record<string, string> = { nurse: "Nursing", midwife: "Midwifery", caregiver: "Caregiver", other: "Other" };
  return labels[normalized] ?? value.trim().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function countBy<T>(items: T[], getKey: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = getKey(item).trim();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, value]) => ({ name, value })).sort((left, right) => right.value - left.value);
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    for (const key of ["count", "total", "value"]) {
      const count = readNumber(row[key]);
      if (count !== null) return count;
    }
  }
  return null;
}

function findNumber(payload: unknown, aliases: string[]) {
  const targets = new Set(aliases.map((key) => key.replaceAll("_", "").toLowerCase()));
  const queue: unknown[] = [payload];
  const seen = new Set<object>();
  while (queue.length) {
    const current = queue.shift();
    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    const row = current as Record<string, unknown>;
    for (const [key, value] of Object.entries(row)) {
      if (targets.has(key.replaceAll("_", "").replaceAll("-", "").toLowerCase())) {
        const count = readNumber(value);
        if (count !== null) return count;
      }
      if (value && typeof value === "object") queue.push(value);
    }
  }
  return null;
}

function funnelMetric(payload: unknown, aliases: string[]) {
  return findNumber(payload, aliases);
}

function summarizeCandidates(profiles: ProfessionalProfile[], filters: DashboardFilters) {
  const candidateCategories = [...new Set(profiles.map((profile) => displayCategory(profile.professional_category)).filter(Boolean))].sort();
  const candidateLocations = [...new Set(profiles.map((profile) => profile.current_location.trim()).filter(Boolean))].sort();
  const filtered = profiles.filter((profile) =>
    (!filters.category || displayCategory(profile.professional_category) === filters.category)
    && (!filters.location || profile.current_location.trim() === filters.location)
  );
  const isVerified = (profile: ProfessionalProfile) => profile.verification_status === "verified";
  return {
    candidateCategories,
    candidateLocations,
    totalCandidates: filtered.length,
    verifiedCandidates: filtered.filter(isVerified).length,
    pendingVerifications: filtered.filter((profile) => profile.verification_status === "pending").length,
    unavailableCandidates: filtered.filter((profile) => profile.availability_status === "unavailable").length,
    genderSplit: {
      male: filtered.filter((profile) => profile.gender === "male").length,
      female: filtered.filter((profile) => profile.gender === "female").length,
    },
    categorySplit: countBy(filtered, (profile) => displayCategory(profile.professional_category)),
    locationSplit: countBy(filtered, (profile) => profile.current_location),
  };
}

function summarizeOrganizations(organizations: AdminOrganization[]) {
  return {
    totalEmployers: organizations.length,
    verifiedEmployers: organizations.filter((organization) => organization.verification_status === "verified").length,
  };
}

function emptyMetrics(): AggregatedMetrics {
  return {
    totalCandidates: null,
    verifiedCandidates: null,
    pendingVerifications: null,
    unavailableCandidates: null,
    genderSplit: { male: null, female: null },
    categorySplit: [],
    locationSplit: [],
    candidateCategories: [],
    candidateLocations: [],
    totalEmployers: null,
    verifiedEmployers: null,
    activeSubscriptions: { gold: null, silver: null, basic: null },
    totalRevenue: null,
    interviewsSent: null,
    interviewsAccepted: null,
    interviewsDeclined: null,
    interviewsCompleted: null,
    placementsCommenced: null,
    flaggedCandidates: null,
  };
}

export const analyticsService = {
  getDashboardMetrics: async (filters: DashboardFilters): Promise<AggregatedMetrics> => {
    const [profilesResult, organizationsResult, funnelResult, rejectionsResult, subscriptionsResult, paymentsResult] = await Promise.allSettled([
      professionalsService.adminProfiles(),
      organizationApi.listAdminOrganizations(),
      recruitmentService.recruitmentFunnel(),
      recruitmentService.rejectionHistory(),
      subscriptionService.listAdminSubscriptions(),
      subscriptionService.listAdminPayments(),
    ]);
    const metrics = emptyMetrics();

    if (profilesResult.status === "fulfilled") Object.assign(metrics, summarizeCandidates(profilesResult.value, filters));
    if (organizationsResult.status === "fulfilled") Object.assign(metrics, summarizeOrganizations(organizationsResult.value));
    if (subscriptionsResult.status === "fulfilled") {
      const subscriptions = subscriptionsResult.value;
      const active = subscriptions.filter((subscription) => subscription.status === "active");
      metrics.activeSubscriptions = {
        gold: active.filter((subscription) => subscription.plan_name.trim().toLowerCase() === "gold").length,
        silver: active.filter((subscription) => subscription.plan_name.trim().toLowerCase() === "silver").length,
        basic: active.filter((subscription) => subscription.plan_name.trim().toLowerCase() === "basic").length,
      };
    }
    if (paymentsResult.status === "fulfilled") {
      metrics.totalRevenue = paymentsResult.value
        .filter((payment: PaymentTransaction) => payment.status === "successful")
        .reduce((total, payment) => total + Number(payment.amount || 0), 0);
    }
    if (funnelResult.status === "fulfilled") {
      const funnel = funnelResult.value;
      metrics.interviewsSent = funnelMetric(funnel, [
        "interviews_sent",
        "total_interviews_sent",
        "interview_sent_count",
        "interview_requests_sent",
        "total_interview_requests_sent",
        "sent_interviews",
        "sent_interview_requests",
        "interviews_requested",
        "total_interviews_requested",
        "interview_requests",
        "interview_request_count",
        "total_interview_requests",
        "sent",
        "total_sent",
      ]);
      metrics.interviewsAccepted = funnelMetric(funnel, ["interviews_accepted", "accepted_interviews", "accepted_count", "accepted_applications", "interview_accepted", "accepted"]);
      metrics.interviewsCompleted = funnelMetric(funnel, ["interviews_completed", "completed_interviews", "interviewed", "interviewed_count", "total_interviewed"]);
      metrics.placementsCommenced = funnelMetric(funnel, ["placements_commenced", "commenced_employment", "commenced_employment_count", "commenced", "hired", "total_hired"]);
    }
    if (rejectionsResult.status === "fulfilled") {
      metrics.interviewsDeclined = rejectionsResult.value.filter((rejection: CandidateRejection) =>
        rejection.request_type === "interview" && rejection.reject_type === "declined"
      ).length;
      const counts = new Map<number, CandidateRejection[]>();
      for (const rejection of rejectionsResult.value) {
        const rows = counts.get(rejection.professional) ?? [];
        rows.push(rejection);
        counts.set(rejection.professional, rows);
      }
      metrics.flaggedCandidates = [...counts.values()].filter((rows) => {
        const reported = rows.map((row) => Number(row.rejection_count || row.reject_count_after || 0));
        return Math.max(0, ...reported) > 3;
      }).length;
    }
    return metrics;
  },
};
