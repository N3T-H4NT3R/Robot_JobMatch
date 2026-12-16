import { recruitmentService, type CandidateRejection } from "./recruitment";
import { resolveMediaUrl } from "./media-url";

export interface FlaggedCandidate {
  id: number;
  name: string;
  photo: string;
  role: string;
  declineCount: number;
  lastDeclineDate: string;
  declineHistory: { employer: string; requestType: CandidateRejection["request_type"]; reason: string; date: string }[];
  flagStatus: "Flagged" | "None";
}

const DECLINE_THRESHOLD = 3;

function mapRejectionsToCandidates(rejections: CandidateRejection[]): FlaggedCandidate[] {
  const grouped = new Map<number, CandidateRejection[]>();
  for (const rejection of rejections) {
    const rows = grouped.get(rejection.professional) ?? [];
    rows.push(rejection);
    grouped.set(rejection.professional, rows);
  }

  return [...grouped.entries()].map(([id, rows]) => {
    const ordered = [...rows].sort((left, right) =>
      new Date(right.rejection_date).getTime() - new Date(left.rejection_date).getTime(),
    );
    const reportedCounts = rows
      .map((row) => row.rejection_count)
      .filter((count) => count !== undefined && count !== null && count !== "" && Number.isFinite(Number(count)))
      .map(Number);
    const countsAfterRejection = rows
      .map((row) => row.reject_count_after)
      .filter((count): count is number => count !== undefined && Number.isFinite(count));
    const declineCount = reportedCounts.length
      ? Math.max(...reportedCounts)
      : countsAfterRejection.length
        ? Math.max(...countsAfterRejection)
        : rows.length;
    const flagStatus: FlaggedCandidate["flagStatus"] = declineCount > DECLINE_THRESHOLD ? "Flagged" : "None";
    return {
      id,
      name: rows[0].professional_name || `Professional #${id}`,
      photo: resolveMediaUrl(ordered.find((row) => row.professional_photo)?.professional_photo),
      role: "Professional",
      declineCount,
      lastDeclineDate: ordered[0]?.rejection_date ?? "",
      declineHistory: ordered.map((row) => ({
        employer: row.organization_name || (row.organization === null ? "Organization" : `Organization #${row.organization}`),
        requestType: row.request_type,
        reason: row.reason ?? "No reason provided.",
        date: row.rejection_date,
      })),
      flagStatus,
    };
  }).sort((left, right) => right.declineCount - left.declineCount);
}

export const declineMonitoringService = {
  getDeclineRecords: async (): Promise<FlaggedCandidate[]> =>
    mapRejectionsToCandidates(await recruitmentService.rejectionHistory()),

  clearFlag: async (professionalId: number) =>
    recruitmentService.resetProfessionalRejections(professionalId),
};
