import { recruitmentService, type CandidateRejection } from "./recruitment";

export interface FlaggedCandidate {
  id: number;
  name: string;
  role: string;
  declineCount: number;
  lastDeclineDate: string;
  declineHistory: { employer: string; reason: string; date: string }[];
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
    const declineCount = Math.max(rows.length, ...rows.map((row) => row.reject_count_after));
    const flagStatus: FlaggedCandidate["flagStatus"] = declineCount > DECLINE_THRESHOLD ? "Flagged" : "None";
    return {
      id,
      name: rows[0].professional_name || `Professional #${id}`,
      role: "Professional",
      declineCount,
      lastDeclineDate: ordered[0]?.rejection_date ?? "",
      declineHistory: ordered.map((row) => ({
        employer: row.organization === null ? "Organization" : `Organization #${row.organization}`,
        reason: row.reason ?? "No reason provided.",
        date: row.rejection_date,
      })),
      flagStatus,
    };
  }).sort((left, right) => right.declineCount - left.declineCount);
}

export const declineMonitoringService = {
  getDeclineRecords: async (): Promise<FlaggedCandidate[]> =>
    mapRejectionsToCandidates(await recruitmentService.professionalRejections()),

  clearFlag: async (professionalId: number) =>
    recruitmentService.resetProfessionalRejections(professionalId),
};
