import {
  MapPin,
  Briefcase,
  GraduationCap,
  CheckCircle2,
  BookmarkPlus,
  CalendarPlus,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { MatchedCandidate } from "@/lib/api/services/employer";

interface CandidateCardProps {
  candidate: MatchedCandidate;
  onRequestInterview: (candidate: MatchedCandidate) => void;
  onSave?: (id: string) => void;
}

export function CandidateCard({
  candidate,
  onRequestInterview,
  onSave,
}: CandidateCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const matchScore = Math.max(0, Math.min(100, Math.round(candidate.matchScore)));
  const showMatchScore = matchScore > 20;
  const scoreRingOffset = 100 - matchScore;

  return (
    <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-[border-color,box-shadow,background-color] duration-200 ease-out hover:border-emerald-200 hover:bg-emerald-50/[0.12] hover:shadow-md hover:shadow-slate-900/5 motion-reduce:transition-none sm:p-5">

      {showMatchScore && <div role="img" aria-label={`${matchScore}% match`} className="match-score-enter absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-emerald-100 bg-white/95 py-1 pl-1 pr-2.5 text-emerald-800 shadow-sm backdrop-blur sm:right-4 sm:top-4">
        <span className="relative grid h-8 w-8 place-items-center" aria-hidden="true">
          <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="3" />
            <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" strokeDasharray="100.53" strokeDashoffset={100.53 * scoreRingOffset / 100} className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none" />
          </svg>
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <span className="leading-none"><strong className="block text-xs font-bold tabular-nums">{matchScore}%</strong><span className="mt-0.5 block text-[10px] font-medium text-emerald-700/80">match</span></span>
      </div>}

      <div className="mb-4 mt-1 flex min-w-0 items-start gap-3 pr-20 sm:gap-4 sm:pr-24">
          <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary-100 text-base font-bold text-primary-700 ring-1 ring-slate-900/5 sm:h-14 sm:w-14 sm:text-lg">
            {candidate.profilePicture && !imageFailed ? <img src={candidate.profilePicture} alt={`${candidate.name} profile`} onError={() => setImageFailed(true)} className="h-full w-full object-cover" /> : candidate.name
              .split(" ")
              .map((n) => n[0])
              .join("")}
          </div>
          <div className="min-w-0 pt-0.5">
            <h3 className="flex min-w-0 items-center gap-1.5 text-base font-bold leading-tight text-slate-950 sm:text-lg">
              <span className="truncate">{candidate.name}</span>
              {candidate.isVerified && (
                <span title="Verified Professional" className="shrink-0">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </span>
              )}
            </h3>
            <p className="mt-1 truncate text-sm font-semibold text-primary-700">
              {candidate.role}
            </p>
          </div>
      </div>

      {/* Professional Summary */}
      <p className="mb-4 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600 italic">
        &quot;{candidate.professionalSummary}&quot;
      </p>

      <div className="mb-4 flex-1 space-y-2.5">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <GraduationCap className="w-4 h-4 text-slate-400" />
          {candidate.qualification}
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Briefcase className="w-4 h-4 text-slate-400" />
          {candidate.experienceYears} Years Experience
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <MapPin className="w-4 h-4 text-slate-400" />
          {candidate.location}
        </div>
      </div>

      {/* Match Reasons (Explainable AI) */}
      {candidate.matchReasons.length > 0 && (
        <div className="mb-4 rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 to-white p-3.5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Why this match?
          </p>
          <div className="flex flex-wrap gap-2">
            {candidate.matchReasons.map((reason, idx) => (
              <span
                key={idx}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  reason.type === "positive"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {reason.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4">
        <div className="flex flex-wrap gap-2">
          {candidate.skills.slice(0, 3).map((skill, index) => (
            <span
              key={index}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span
          className={`text-xs font-medium px-2 py-1 rounded-full ${
            candidate.availability === "available"
              ? "bg-emerald-50 text-emerald-700"
              : candidate.availability === "employed"
                ? "bg-blue-50 text-blue-700"
                : "bg-amber-50 text-amber-700"
          }`}
        >
          {candidate.availability === "available" ? "Available" : candidate.availability === "unavailable" ? "Unavailable" : "Employed"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSave?.(candidate.id)}
            className={`rounded-xl p-2.5 transition-colors hover:bg-slate-50 ${candidate.isSaved ? "text-primary-600" : "text-slate-400 hover:text-primary-600"}`}
            title={candidate.isSaved ? "Remove from saved" : "Save Candidate"}
          >
            <BookmarkPlus
              className={`w-5 h-5 ${candidate.isSaved ? "fill-primary-600" : ""}`}
            />
          </button>
          <Button
            variant="outline"
            size="sm"
            className="min-h-10 gap-2 rounded-xl px-3"
            onClick={() => onRequestInterview(candidate)}
          >
            <CalendarPlus className="w-4 h-4" />
            Interview
          </Button>
        </div>
      </div>
    </article>
  );
}
