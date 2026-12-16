import { backendApiList, backendApiRequest, jsonBody } from "./backend-request";

export interface BackendFeedback {
  id: number;
  feedback_type: "organization" | "professional";
  submitted_by: number | null;
  submitted_by_email?: string;
  professional: number | string | null;
  subject: string;
  message: string;
  status: "pending" | "reviewed" | "resolved" | "archived";
  admin_response: string;
  reviewed_by: number | null;
  reviewed_by_email?: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeedbackAdminResponse {
  admin_response: string;
  status?: BackendFeedback["status"];
}

export type FeedbackType = BackendFeedback["feedback_type"];

const root = "/api/feedback";
const savedFeedbackIdsKey = (feedbackType: BackendFeedback["feedback_type"]) => `rohobot:feedback-ids:${feedbackType}`;

export interface SavedFeedbackSubmission {
  id: number;
  subject: string;
  message: string;
  status: BackendFeedback["status"];
  admin_response?: string;
}

export function rememberFeedbackSubmission(feedbackType: BackendFeedback["feedback_type"], submission: SavedFeedbackSubmission) {
  if (typeof window === "undefined") return;
  try {
    const stored = JSON.parse(window.localStorage.getItem(savedFeedbackIdsKey(feedbackType)) ?? "[]") as unknown;
    const submissions: SavedFeedbackSubmission[] = Array.isArray(stored) ? stored.flatMap<SavedFeedbackSubmission>((value): SavedFeedbackSubmission[] => {
      if (typeof value === "number" && Number.isInteger(value) && value > 0) return [{ id: value, subject: `Feedback #${value}`, message: "", status: "pending" as const }];
      if (!value || typeof value !== "object") return [];
      const entry = value as Partial<SavedFeedbackSubmission>;
      if (!Number.isInteger(entry.id) || !entry.id || typeof entry.subject !== "string" || typeof entry.message !== "string") return [];
      return [{ id: entry.id, subject: entry.subject, message: entry.message, status: entry.admin_response?.trim() ? "archived" : entry.status ?? "pending", admin_response: entry.admin_response }];
    }) : [];
    const existingIndex = submissions.findIndex((entry) => entry.id === submission.id);
    if (existingIndex >= 0) submissions[existingIndex] = submission;
    else submissions.push(submission);
    window.localStorage.setItem(savedFeedbackIdsKey(feedbackType), JSON.stringify(submissions.slice(-20)));
  } catch { /* Keep feedback submission working when browser storage is unavailable. */ }
}

export function rememberedFeedbackSubmissions(feedbackType: BackendFeedback["feedback_type"]): SavedFeedbackSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = JSON.parse(window.localStorage.getItem(savedFeedbackIdsKey(feedbackType)) ?? "[]") as unknown;
    if (!Array.isArray(stored)) return [];
    return stored.flatMap<SavedFeedbackSubmission>((value): SavedFeedbackSubmission[] => {
      if (typeof value === "number" && Number.isInteger(value) && value > 0) return [{ id: value, subject: `Feedback #${value}`, message: "", status: "pending" as const }];
      if (!value || typeof value !== "object") return [];
      const entry = value as Partial<SavedFeedbackSubmission>;
      if (!Number.isInteger(entry.id) || !entry.id || typeof entry.subject !== "string" || typeof entry.message !== "string") return [];
      return [{ id: entry.id, subject: entry.subject, message: entry.message, status: entry.admin_response?.trim() ? "archived" : entry.status ?? "pending", admin_response: entry.admin_response }];
    }).reverse();
  } catch {
    return [];
  }
}

function normalizeFeedbackConversation(value: unknown): SavedFeedbackSubmission | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const feedback = item.feedback && typeof item.feedback === "object" ? item.feedback as Record<string, unknown> : {};
  const id = Number(item.feedback_id ?? item.id ?? feedback.id ?? (typeof item.feedback === "number" ? item.feedback : undefined));
  if (!Number.isInteger(id) || id <= 0) return null;
  const adminResponse = item.admin_response ?? item.response ?? feedback.admin_response;
  const rawStatus = item.status ?? feedback.status;
  const validStatuses = new Set<BackendFeedback["status"]>(["pending", "reviewed", "resolved", "archived"]);
  const status = typeof adminResponse === "string" && adminResponse.trim()
    ? "archived"
    : typeof rawStatus === "string" && validStatuses.has(rawStatus as BackendFeedback["status"])
      ? rawStatus as BackendFeedback["status"]
      : "pending";
  return {
    id,
    subject: String(item.subject ?? item.feedback_subject ?? feedback.subject ?? `Feedback #${id}`),
    message: String(item.message ?? item.feedback_message ?? feedback.message ?? (typeof item.feedback === "string" ? item.feedback : "")),
    status,
    admin_response: typeof adminResponse === "string" ? adminResponse : "",
  };
}

export const feedbackApi = {
  submit: (input: { feedback_type: BackendFeedback["feedback_type"]; professional?: number | null; subject: string; message: string }) =>
    backendApiRequest<BackendFeedback>(`${root}/submit/`, { method: "POST", ...jsonBody(input) }),
  adminList: async () => backendApiList(await backendApiRequest<BackendFeedback[] | { results?: BackendFeedback[] }>(`${root}/admin/`)),
  adminGet: (id: number | string) => backendApiRequest<BackendFeedback>(`${root}/admin/${encodeURIComponent(String(id))}/`),
  adminResponse: async (id: number | string): Promise<FeedbackAdminResponse> => {
    const payload = await backendApiRequest<string | FeedbackAdminResponse>(`${root}/feedback/${encodeURIComponent(String(id))}/admin-response/`);
    return typeof payload === "string" ? { admin_response: payload } : payload;
  },
  adminResponseList: async (): Promise<SavedFeedbackSubmission[]> => {
    const payload = await backendApiRequest<unknown>(`${root}/feedback/admin-response/`);
    const rows = Array.isArray(payload)
      ? payload
      : payload && typeof payload === "object"
        ? ((payload as { results?: unknown; feedbacks?: unknown; data?: unknown }).results
          ?? (payload as { feedbacks?: unknown }).feedbacks
          ?? (payload as { data?: unknown }).data)
        : [];
    return Array.isArray(rows)
      ? rows.map(normalizeFeedbackConversation).filter((item): item is SavedFeedbackSubmission => item !== null)
      : [];
  },
  markReviewed: (id: number | string, admin_response = "") =>
    backendApiRequest<BackendFeedback>(`${root}/admin/${encodeURIComponent(String(id))}/`, {
      method: "PATCH",
      ...jsonBody({ status: "reviewed", admin_response }),
    }),
  adminUpdate: (id: number | string, admin_response: string) =>
    backendApiRequest<BackendFeedback>(`${root}/admin/${encodeURIComponent(String(id))}/`, {
      method: "PATCH",
      ...jsonBody({
        admin_response,
        status: admin_response.trim() ? "resolved" : "reviewed",
      }),
    }),
};
