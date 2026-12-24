import type { AvailabilityStatus, CandidateProfile } from "./candidate";
import { professionalsService, type ProfessionalProfile } from "./professionals";
import { resolveMediaUrl } from "./media-url";

type WorkArrangement = CandidateProfile["preferredWorkArrangement"];
export interface SearchCriteria {
  query: string;
  skills: string[];
  category: string;
  qualification: string;
  address: string;
  gender: "male" | "female" | "";
  minAge: number | "";
  maxAge: number | "";
  minExperience: number;
  workArrangement: WorkArrangement | "";
}
export const DEFAULT_SEARCH_CRITERIA: SearchCriteria = {
  query: "", skills: [], category: "", qualification: "", address: "",
  gender: "", minAge: "", maxAge: "", minExperience: 0, workArrangement: "",
};
export interface MatchReason { label: string; type: "positive" | "neutral"; }
export interface MatchedCandidate {
  id: string;
  userId: number;
  name: string;
  profilePicture: string;
  role: string;
  qualification: string;
  experienceYears: number;
  age: number | null;
  gender: "male" | "female" | null;
  location: string;
  professionalSummary: string;
  skills: string[];
  availability: AvailabilityStatus;
  workArrangement: WorkArrangement;
  isVerified: boolean;
  isActive: boolean;
  matchScore: number;
  matchReasons: MatchReason[];
  isSaved: boolean;
}

const SAVED_CANDIDATES_STORAGE_KEY = "rohbot:employer:saved-candidates";
let savedIds = new Set<string>();
let savedIdsLoaded = false;
function loadSavedIds() {
  if (savedIdsLoaded) return savedIds;
  savedIdsLoaded = true;
  if (typeof window === "undefined") return savedIds;
  try {
    const stored = window.localStorage.getItem(SAVED_CANDIDATES_STORAGE_KEY);
    const ids: unknown = stored ? JSON.parse(stored) : [];
    if (Array.isArray(ids)) savedIds = new Set(ids.filter((id): id is string => typeof id === "string"));
  } catch {
    // Keep the in-memory fallback when browser storage is unavailable or invalid.
  }
  return savedIds;
}
function persistSavedIds() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAVED_CANDIDATES_STORAGE_KEY, JSON.stringify([...savedIds]));
  } catch {
    // Saving still works for the current page if browser storage is unavailable.
  }
}
const normalize = (value: string) => value.toLowerCase().replaceAll("_", " ").replaceAll("-", " ");
export const MATCH_SCORE_WEIGHTS = {
  skills: 25,
  qualification: 20,
  experience: 15,
  category: 12,
  workArrangement: 10,
  address: 8,
  ageRange: 5,
  gender: 5,
} as const;
const CANDIDATE_CACHE_TTL_MS = 30_000;
let candidateProfilesCache: { profiles: ProfessionalProfile[]; expiresAt: number } | null = null;
let candidateProfilesRequest: Promise<ProfessionalProfile[]> | null = null;

function loadCandidateProfiles(): Promise<ProfessionalProfile[]> {
  if (candidateProfilesCache && candidateProfilesCache.expiresAt > Date.now()) {
    return Promise.resolve(candidateProfilesCache.profiles);
  }
  if (candidateProfilesRequest) return candidateProfilesRequest;

  candidateProfilesRequest = professionalsService.candidates()
    .then((profiles) => {
      candidateProfilesCache = { profiles, expiresAt: Date.now() + CANDIDATE_CACHE_TTL_MS };
      return profiles;
    })
    .finally(() => {
      candidateProfilesRequest = null;
    });
  return candidateProfilesRequest;
}

function mapProfile(profile: ProfessionalProfile): MatchedCandidate {
  loadSavedIds();
  const qualifications = profile.qualifications ?? [];
  const experience = profile.work_experiences ?? [];
  const qualification = qualifications.find((item) => item.qualification_type === "education")?.qualification_level
    ?? qualifications.find((item) => item.qualification_type === "education")?.title ?? "Not listed";
  const category = profile.professional_category === "nurse" ? "Registered Nurse" : profile.professional_category === "midwife" ? "Midwife" : profile.professional_category === "caregiver" ? "Caregiver" : "Healthcare Professional";
  const user = typeof profile.user === "object" ? profile.user : undefined;
  const name = profile.full_name?.trim() || [user?.first_name ?? profile.first_name, user?.last_name ?? profile.last_name]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .join(" ") || `Professional #${profile.id}`;
  const age = calculateAge(profile.date_of_birth);
  const availability: AvailabilityStatus = profile.availability_status;
  const workArrangement: WorkArrangement = profile.employment_preference === "part_time" ? "Part-time" : profile.employment_preference === "contract" ? "Contract" : profile.employment_preference === "temporary" ? "Shift Work" : "Full-time";
  return {
    id: String(profile.id), userId: typeof profile.user === "number" ? profile.user : profile.user.id ?? 0, name, profilePicture: resolveMediaUrl(profile.profile_picture), role: category, qualification,
    age, gender: profile.gender ?? null,
    experienceYears: calculateExperienceYears(experience), location: profile.current_location,
    professionalSummary: profile.professional_summary, skills: profile.skills,
    availability, workArrangement, isVerified: profile.verification_status === "verified",
    isActive: profile.availability_status === "available", matchScore: 0, matchReasons: [],
    isSaved: savedIds.has(String(profile.id)),
  };
}

function calculateExperienceYears(experiences: NonNullable<ProfessionalProfile["work_experiences"]>): number {
  const today = new Date();
  const intervals = experiences.flatMap((item) => {
    const start = new Date(`${item.start_date}T00:00:00`).getTime();
    const end = item.is_current || !item.end_date ? today.getTime() : new Date(`${item.end_date}T00:00:00`).getTime();
    return Number.isFinite(start) && Number.isFinite(end) && end > start ? [{ start, end }] : [];
  }).sort((left, right) => left.start - right.start);
  if (!intervals.length) return 0;

  let totalMilliseconds = 0;
  let start = intervals[0].start;
  let end = intervals[0].end;
  for (const interval of intervals.slice(1)) {
    if (interval.start <= end) end = Math.max(end, interval.end);
    else {
      totalMilliseconds += end - start;
      start = interval.start;
      end = interval.end;
    }
  }
  totalMilliseconds += end - start;
  return Math.floor(totalMilliseconds / (365.2425 * 24 * 60 * 60 * 1000));
}

function calculateAge(dateOfBirth: string | undefined): number | null {
  if (!dateOfBirth) return null;
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) age--;
  return age >= 0 ? age : null;
}

export const employerService = {
  searchCandidates: async (criteria: SearchCriteria, profiles?: ProfessionalProfile[]): Promise<MatchedCandidate[]> => {
    const candidateProfiles = profiles ?? await loadCandidateProfiles();
    const query = criteria.query.trim().toLowerCase();
    return candidateProfiles.map(mapProfile).map((candidate) => {
      const searchTerms = [candidate.name, candidate.role, candidate.qualification, candidate.professionalSummary, candidate.location, ...candidate.skills].map(normalize);
      const criteriaChecks = [
        { active: Boolean(query), matches: searchTerms.some((item) => item.includes(normalize(query))), label: "Keyword match" },
        { active: Boolean(criteria.category), matches: normalize(candidate.role) === normalize(criteria.category), label: "Category match" },
        { active: Boolean(criteria.qualification), matches: normalize(candidate.qualification).includes(normalize(criteria.qualification)), label: "Qualification match" },
        { active: Boolean(criteria.address), matches: normalize(candidate.location).includes(normalize(criteria.address)), label: "Address match" },
        { active: Boolean(criteria.gender), matches: candidate.gender === criteria.gender, label: "Gender match" },
        { active: criteria.minAge !== "" || criteria.maxAge !== "", matches: candidate.age !== null && (criteria.minAge === "" || candidate.age >= criteria.minAge) && (criteria.maxAge === "" || candidate.age <= criteria.maxAge), label: "Age range match" },
        { active: criteria.minExperience > 0, matches: candidate.experienceYears >= criteria.minExperience, label: "Experience requirement met" },
        { active: Boolean(criteria.workArrangement), matches: candidate.workArrangement === criteria.workArrangement, label: "Work arrangement match" },
      ].filter((check) => check.active);
      const selectedCriteria = criteriaChecks.filter((check) => check.matches).map(({ label }) => ({ label, type: "positive" as const }));

      // Score only against criteria the employer selected. Query relevance
      // favors skill overlap while still recognizing other profile text.
      const queryTerms = [...new Set(normalize(query).split(/[^a-z0-9]+/).filter((term) => term.length > 1))];
      const skillText = normalize(candidate.skills.join(" "));
      const profileText = normalize([candidate.name, candidate.role, candidate.qualification, candidate.professionalSummary, candidate.location].join(" "));
      const termCoverage = (text: string) => queryTerms.length
        ? queryTerms.filter((term) => text.includes(term)).length / queryTerms.length
        : 0;
      const skillCoverage = termCoverage(skillText);
      const profileCoverage = termCoverage(profileText);
      const keywordScore = query ? skillCoverage * 75 + profileCoverage * 25 : 0;
      const selectedSkillCoverage = criteria.skills.length
        ? criteria.skills.filter((selected) => candidate.skills.some((skill) => normalize(selected) === normalize(skill))).length / criteria.skills.length * 100
        : 0;
      const combinedSkillScore = criteria.skills.length && query
        ? selectedSkillCoverage * 0.7 + keywordScore * 0.3
        : criteria.skills.length ? selectedSkillCoverage : keywordScore;
      const experienceScore = criteria.minExperience > 0
        ? Math.min(100, (candidate.experienceYears / criteria.minExperience) * 100)
        : 0;
      const scoreSignals = [
        { active: Boolean(criteria.skills.length || query), weight: MATCH_SCORE_WEIGHTS.skills, score: combinedSkillScore },
        { active: criteria.minAge !== "" || criteria.maxAge !== "", weight: MATCH_SCORE_WEIGHTS.ageRange, score: criteriaChecks.find((check) => check.label === "Age range match")?.matches ? 100 : 0 },
        { active: Boolean(criteria.gender), weight: MATCH_SCORE_WEIGHTS.gender, score: candidate.gender === criteria.gender ? 100 : 0 },
        { active: Boolean(criteria.category), weight: MATCH_SCORE_WEIGHTS.category, score: normalize(candidate.role) === normalize(criteria.category) ? 100 : 0 },
        { active: Boolean(criteria.address), weight: MATCH_SCORE_WEIGHTS.address, score: normalize(candidate.location).includes(normalize(criteria.address)) ? 100 : 0 },
        { active: Boolean(criteria.qualification), weight: MATCH_SCORE_WEIGHTS.qualification, score: normalize(candidate.qualification).includes(normalize(criteria.qualification)) ? 100 : 0 },
        { active: criteria.minExperience > 0, weight: MATCH_SCORE_WEIGHTS.experience, score: experienceScore },
        { active: Boolean(criteria.workArrangement), weight: MATCH_SCORE_WEIGHTS.workArrangement, score: candidate.workArrangement === criteria.workArrangement ? 100 : 0 },
      ].filter((signal) => signal.active);
      const weightedScore = scoreSignals.reduce((total, signal) => total + signal.weight * signal.score, 0);
      // Keep the configured weights on a fixed 100-point scale. Unselected
      // criteria contribute zero instead of inflating the selected ones.
      const matchScore = Math.max(0, Math.min(100, Math.round(weightedScore / 100)));
      const reasons: MatchReason[] = [...selectedCriteria];
      if (criteria.skills.length || skillCoverage > 0) reasons.push({ label: `Skills match (${Math.round(combinedSkillScore)}%)`, type: "positive" });
      if (candidate.availability === "available") reasons.push({ label: "Available now", type: "positive" });
      if (candidate.experienceYears >= 5) reasons.push({ label: "5+ years experience", type: "positive" });
      return { ...candidate, matchScore, matchReasons: reasons };
    }).sort((left, right) => right.matchScore - left.matchScore);
  },
  toggleSaveCandidate: async (id: string): Promise<{ success: boolean }> => {
    loadSavedIds();
    if (savedIds.has(id)) savedIds.delete(id); else savedIds.add(id);
    persistSavedIds();
    return { success: true };
  },
};
