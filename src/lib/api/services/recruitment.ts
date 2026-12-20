import { BackendApiError, backendApiList, backendApiRequest, jsonBody } from "./backend-request";

export interface JobApplication {
  id: number;
  organization: number;
  organization_name: string;
  organization_logo?: string | null;
  organazation_logo?: string | null;
  reschedule_pending?: boolean;
  professional: number;
  professional_name: string;
  request_type: "hiring" | "interview" | "reschedule_requested";
  description: string;
  status: "pending" | "accepted" | "interviewed" | "hired" | "declined" | "rejected" | "expired" | "reschedule_requested";
  request_date: string;
  deadline: string;
  interview_date?: string | null;
  proposed_interview_date?: string | null;
  address?: string | null;
  meeting_link?: string | null;
  created_at: string;
}

export interface RecruitmentUsage {
  subscription_id: number;
  hiring: { used: number; limit: number; remaining: number };
  interview?: { used: number; limit: number; remaining: number } | null;
}

export interface RecruitmentUsageHistory {
  id: number;
  subscription: number;
  professional: number | null;
  professional_name: string | null;
  hiring_count: number;
  interview_count: number;
  request_date: string;
  created_at: string;
}

export interface RecruitmentHistoryPage<T> {
  results: T[];
  count: number;
  hasNext: boolean;
}

function extractProfessionalHistoryRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  for (const key of ["results", "professional_history", "history", "data"]) {
    const value = record[key];
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") return extractProfessionalHistoryRows(value);
  }
  return [payload];
}

async function professionalHistoryPage(page: number, pageSize: number): Promise<RecruitmentHistoryPage<unknown>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const payload = await backendApiRequest<unknown>(`${root}/professional-history/?${params}`);
  const rows = extractProfessionalHistoryRows(payload);
  if (Array.isArray(payload)) {
    const start = (page - 1) * pageSize;
    return { results: rows.slice(start, start + pageSize), count: rows.length, hasNext: rows.length > start + pageSize };
  }
  const metadata = payload && typeof payload === "object" ? payload as { count?: unknown; next?: unknown } : null;
  const count = typeof metadata?.count === "number" ? metadata.count : rows.length;
  const hasNext = metadata?.next !== undefined
    ? metadata.next !== null
    : typeof metadata?.count === "number"
      ? count > page * pageSize
      : rows.length === pageSize;
  return { results: rows, count, hasNext };
}

async function recruitmentHistoryPage<T>(path: string, page: number, pageSize: number): Promise<RecruitmentHistoryPage<T>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const payload = await backendApiRequest<T[] | { count?: number; next?: string | null; results?: T[] }>(`${root}${path}?${params}`);
  if (Array.isArray(payload)) {
    const start = (page - 1) * pageSize;
    return { results: payload.slice(start, start + pageSize), count: payload.length, hasNext: payload.length > start + pageSize };
  }
  const results = payload.results ?? [];
  return {
    results,
    count: payload.count ?? results.length,
    hasNext: payload.next != null || (payload.count !== undefined ? payload.count > page * pageSize : results.length === pageSize),
  };
}

export interface CandidateRejection {
  id: number;
  organization: number | null;
  organization_name?: string;
  organization_logo?: string | null;
  organazation_logo?: string | null;
  professional: number;
  professional_name: string;
  professional_photo?: string | null;
  request_type: "hiring" | "interview";
  reject_type: "declined" | "expired";
  reason: string | null;
  request_date: string;
  rejection_date: string;
  reject_count_after?: number;
  rejection_count?: number | string;
}

const root = "/api/recruitment";
export const recruitmentService = {
  createApplication: (input: { professional_id: number; request_type: "hiring" | "interview"; description: string; deadline: string; interview_date?: string; address?: string; meeting_link?: string }) => backendApiRequest<JobApplication>(`${root}/applications/create/`, { method: "POST", ...jsonBody(input) }),
  organizationApplications: async () => backendApiList(await backendApiRequest<JobApplication[] | { results?: JobApplication[] }>(`${root}/applications/organization/`)),
  organizationApplicationsPage: (page = 1, pageSize = 4) => recruitmentHistoryPage<JobApplication>("/applications/organization/", page, pageSize),
  professionalApplications: async () => backendApiList(await backendApiRequest<JobApplication[] | { results?: JobApplication[] }>(`${root}/applications/professional/`)),
  recruitmentFunnel: () => backendApiRequest<unknown>(`${root}/recruitment-funnel/`, { method: "GET" }),
  respond: (id: number | string, input: { action: "accepted" | "declined"; reason?: string }) => backendApiRequest<{ detail?: string }>(`${root}/applications/${encodeURIComponent(String(id))}/respond/`, { method: "POST", ...jsonBody(input) }),
  completeInterview: (id: number | string) => backendApiRequest<void>(`${root}/applications/${encodeURIComponent(String(id))}/complete-interview/`, { method: "POST" }),
  markHired: (id: number | string) => backendApiRequest<{ success: boolean; history?: { id: number; application?: number | null; history_type?: string } }>(`${root}/applications/${encodeURIComponent(String(id))}/mark-hired/`, { method: "POST" }),
  markUnhired: (id: number | string) => backendApiRequest<{ success?: boolean; history?: { id: number; application?: number | null; history_type?: string } }>(`${root}/applications/${encodeURIComponent(String(id))}/mark-unhired/`, { method: "POST" }),
  requestReschedule: (id: number | string, input: { reason: string; proposed_interview_date: string }) => backendApiRequest<void>(`${root}/interviews/${encodeURIComponent(String(id))}/reschedule/`, { method: "POST", ...jsonBody(input) }),
  reviewReschedule: (id: number | string, action: "approve" | "reject") => backendApiRequest<void>(`${root}/interviews/${encodeURIComponent(String(id))}/reschedule/review/`, { method: "POST", ...jsonBody({ action }) }),
  endEmployment: (id: number | string) => backendApiRequest<{ message: string; history_type: string; availability_status: string }>(`${root}/professionals/history/${encodeURIComponent(String(id))}/end-employment/`, { method: "PATCH" }),
  professionalHistory: () => backendApiRequest<unknown>(`${root}/professional-history/`, { method: "GET" }),
  adminHistory: () => backendApiRequest<unknown>(`${root}/admin/history/`, { method: "GET" }),
  professionalHistoryPage: (page = 1, pageSize = 2) => professionalHistoryPage(page, pageSize),
  cancel: (id: number | string) => backendApiRequest<{ detail?: string }>(`${root}/applications/${encodeURIComponent(String(id))}/cancel/`, { method: "DELETE" }),
  rejectionHistory: async () => backendApiList(await backendApiRequest<CandidateRejection[] | { results?: CandidateRejection[] }>(`${root}/rejections/history/`)),
  usage: async (): Promise<RecruitmentUsage | null> => {
    try {
      return await backendApiRequest<RecruitmentUsage>(`${root}/usage/`, { method: "GET" });
    } catch (error) {
      if (error instanceof BackendApiError && error.status === 400) return null;
      throw error;
    }
  },
  usageHistory: async (): Promise<RecruitmentUsageHistory[]> => {
    try {
      return backendApiList(await backendApiRequest<RecruitmentUsageHistory[] | { results?: RecruitmentUsageHistory[] }>(
        `${root}/usage/history/`,
        { method: "GET" },
      ));
    } catch (error) {
      if (error instanceof BackendApiError && error.status === 400) return [];
      throw error;
    }
  },
  rejectionHistoryPage: (page = 1, pageSize = 4) => recruitmentHistoryPage<CandidateRejection>("/rejections/history/", page, pageSize),
  resetProfessionalRejections: (id: number | string) => backendApiRequest<void>(`${root}/admin/professionals/${encodeURIComponent(String(id))}/reset-rejections/`, { method: "POST" }),
};
