import { BackendApiError, backendApiList, backendApiRequest, jsonBody } from "./backend-request";

export interface JobApplication {
  id: number;
  organization: number;
  organization_name: string;
  professional: number;
  professional_name: string;
  request_type: "hiring" | "interview" | "reschedule_requested";
  description: string;
  status: "pending" | "accepted" | "interviewed" | "declined" | "expired" | "reschedule_requested";
  request_date: string;
  deadline: string;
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

export interface CandidateRejection {
  id: number;
  organization: number | null;
  professional: number;
  professional_name: string;
  request_type: "hiring" | "interview";
  reject_type: "declined" | "expired";
  reason: string | null;
  request_date: string;
  rejection_date: string;
  reject_count_after: number;
}

const root = "/api/recruitment";
export const recruitmentService = {
  createApplication: (input: { professional_id: number; request_type: "hiring" | "interview"; description: string; deadline: string; interview_date?: string; address?: string; meeting_link?: string }) => backendApiRequest<JobApplication>(`${root}/applications/create/`, { method: "POST", ...jsonBody(input) }),
  organizationApplications: async () => backendApiList(await backendApiRequest<JobApplication[] | { results?: JobApplication[] }>(`${root}/applications/organization/`)),
  professionalApplications: async () => backendApiList(await backendApiRequest<JobApplication[] | { results?: JobApplication[] }>(`${root}/applications/professional/`)),
  respond: (id: number | string, input: { action: "accepted" | "declined"; reason?: string }) => backendApiRequest<{ detail?: string }>(`${root}/applications/${encodeURIComponent(String(id))}/respond/`, { method: "POST", ...jsonBody(input) }),
  completeInterview: (id: number | string) => backendApiRequest<void>(`${root}/applications/${encodeURIComponent(String(id))}/complete-interview/`, { method: "POST" }),
  markHired: (id: number | string) => backendApiRequest<void>(`${root}/applications/${encodeURIComponent(String(id))}/mark-hired/`, { method: "POST" }),
  requestReschedule: (id: number | string, input: { reason: string; proposed_interview_date: string }) => backendApiRequest<void>(`${root}/interviews/${encodeURIComponent(String(id))}/reschedule/`, { method: "POST", ...jsonBody(input) }),
  reviewReschedule: (id: number | string, action: "approve" | "reject") => backendApiRequest<void>(`${root}/interviews/${encodeURIComponent(String(id))}/reschedule/review/`, { method: "POST", ...jsonBody({ action }) }),
  professionalHistory: () => backendApiRequest<unknown>(`${root}/professional-history/`, { method: "GET" }),
  cancel: (id: number | string) => backendApiRequest<{ detail?: string }>(`${root}/applications/${encodeURIComponent(String(id))}/cancel/`, { method: "DELETE" }),
  organizationRejections: async () => backendApiList(await backendApiRequest<CandidateRejection[] | { results?: CandidateRejection[] }>(`${root}/rejections/organization/`)),
  professionalRejections: async () => backendApiList(await backendApiRequest<CandidateRejection[] | { results?: CandidateRejection[] }>(`${root}/rejections/professional/`)),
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
  resetProfessionalRejections: (id: number | string) => backendApiRequest<void>(`${root}/admin/professionals/${encodeURIComponent(String(id))}/reset-rejections/`, { method: "POST" }),
};
