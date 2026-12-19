"use client";

import { useState, useEffect, useRef } from "react";
import type { FormEvent } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { useAppDialog } from "@/components/ui/useAppDialog";
import { ProfessionalRecordsManager } from "@/components/professionals/ProfessionalRecordsManager";
import { candidateService, CandidateProfile, AvailabilityStatus } from "@/lib/api/services/candidate";
import { availabilityErrorMessage, professionalsService, type ProfessionalProfile, type Skill } from "@/lib/api/services/professionals";
import { User, CheckCircle2, Clock, AlertCircle, Edit3, Briefcase, FileCheck2, Upload, Camera } from "lucide-react";
import { toast } from "react-toastify";
import { BackendApiError } from "@/lib/api/services/backend-request";
import Link from "next/link";

type ProfileEditDraft = {
  professionalCategory: string;
  professionalSummary: string;
  currentLocation: string;
  preferredLocation: string;
  preferredWorkArrangement: CandidateProfile["preferredWorkArrangement"];
  dateOfBirth: string;
  gender: "male" | "female";
  skills: string[];
  profilePicture: File | null;
  idFrontFile: File | null;
  idBackFile: File | null;
  professionalLicenseFile: File | null;
  crimeClearanceFile: File | null;
};

type ProfileFileFieldProps = {
  id: string;
  label: string;
  accept: string;
  file: File | null;
  onSelect: (file: File | null) => void;
  currentUrl?: string;
  currentLabel?: string;
  hint: string;
};

function ProfileFileField({ id, label, accept, file, onSelect, currentUrl, currentLabel, hint }: ProfileFileFieldProps) {
  return (
    <div className="block min-w-0 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {currentUrl && <a href={currentUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 underline underline-offset-2"><FileCheck2 className="h-4 w-4" />{currentLabel ?? "Open current file"}</a>}
      <label htmlFor={id} className="group mt-2 flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 transition hover:border-primary-400 hover:bg-primary-50/60 focus-within:ring-2 focus-within:ring-primary-200 sm:p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm ring-1 ring-slate-200 transition group-hover:bg-primary-50"><Upload className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{file?.name ?? "Choose a file to upload"}</span><span className="mt-0.5 block text-xs font-normal text-slate-500">{hint}</span></span>
        <span className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition group-hover:border-primary-200 group-hover:text-primary-700">Browse</span>
      </label>
      <input id={id} type="file" accept={accept} className="sr-only" onChange={(event) => onSelect(event.target.files?.[0] ?? null)} />
    </div>
  );
}

export default function CandidateProfilePage() {
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [skillsLoadError, setSkillsLoadError] = useState("");
  const [profileDraft, setProfileDraft] = useState<ProfileEditDraft>({ professionalCategory: "", professionalSummary: "", currentLocation: "", preferredLocation: "", preferredWorkArrangement: "Full-time", dateOfBirth: "", gender: "female", skills: [], profilePicture: null, idFrontFile: null, idBackFile: null, professionalLicenseFile: null, crimeClearanceFile: null });
  const [profilePhotoPreviewUrl, setProfilePhotoPreviewUrl] = useState<string | null>(null);
  const [recordsMode, setRecordsMode] = useState<"qualification" | "experience" | null>(null);
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useAppDialog();

  useEffect(() => {
    if (!profileDraft.profilePicture) return;
    const previewUrl = URL.createObjectURL(profileDraft.profilePicture);
    setProfilePhotoPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [profileDraft.profilePicture]);

  useEffect(() => {
    let active = true;
    const fetchProfile = async () => {
      setIsLoading(true);
      setLoadError("");
      try {
        const data = await candidateService.getMyProfile();
        if (active) {
          setProfile(data);
          setNeedsProfile(false);
        }
      } catch (error) {
        if (active) {
          if (error instanceof BackendApiError && /must create your professional profile first/i.test(error.message)) {
            setNeedsProfile(true);
          } else {
            console.error(error);
            setLoadError(error instanceof Error ? error.message : "We could not load your profile. Please try again.");
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void fetchProfile();
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    let active = true;
    professionalsService.skills()
      .then((skills) => { if (active) setAvailableSkills(skills); })
      .catch(() => { if (active) setSkillsLoadError("Could not load the available skills list."); });
    return () => { active = false; };
  }, []);

  const handleAvailabilityChange = async (newStatus: AvailabilityStatus) => {
    if (!profile) return;
    if (profile.availability === "employed") {
      toast.error("Only your organization can change availability while you are employed.");
      return;
    }
    setIsUpdatingAvailability(true);
    try {
      await candidateService.updateAvailability(newStatus);
      setProfile({ ...profile, availability: newStatus });
    } catch (error) {
      toast.error(availabilityErrorMessage(error, "Could not update availability."));
    } finally {
      setIsUpdatingAvailability(false);
    }
  };

  const closeRecords = async () => {
    try {
      setProfile(await candidateService.getMyProfile());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not refresh your records.");
    } finally {
      setRecordsMode(null);
    }
  };

  const startEditing = () => {
    if (!profile) return;
    setProfilePhotoPreviewUrl(null);
    setProfileDraft({
      professionalCategory: profile.professionalCategory,
      professionalSummary: profile.professionalSummary,
      currentLocation: profile.currentLocation,
      preferredLocation: profile.preferredLocation,
      preferredWorkArrangement: profile.preferredWorkArrangement,
      dateOfBirth: profile.dateOfBirth ?? "",
      gender: profile.gender ?? "female",
      skills: [...profile.skills],
      profilePicture: null,
      idFrontFile: null,
      idBackFile: null,
      professionalLicenseFile: null,
      crimeClearanceFile: null,
    });
    setIsEditing(true);
  };

  const handleHeaderPhotoChange = (file: File | null) => {
    if (!file) return;
    if (!isEditing) startEditing();
    setProfileDraft((draft) => ({ ...draft, profilePicture: file }));
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const confirmed = await confirm({
      title: "Save profile changes?",
      description: "Your updated professional information and any replacement documents will be saved to your profile.",
      confirmLabel: "Save changes",
    });
    if (!confirmed) return;
    setIsSavingProfile(true);
    try {
      const category = /nurse/i.test(profileDraft.professionalCategory) ? "nurse" : /midwife/i.test(profileDraft.professionalCategory) ? "midwife" : /caregiver/i.test(profileDraft.professionalCategory) ? "caregiver" : "other";
      const employmentPreference = profileDraft.preferredWorkArrangement === "Part-time" ? "part_time" : profileDraft.preferredWorkArrangement === "Contract" ? "contract" : profileDraft.preferredWorkArrangement === "Shift Work" ? "temporary" : "full_time";
      await professionalsService.patchMyProfile({
        professional_category: category as ProfessionalProfile["professional_category"],
        professional_summary: profileDraft.professionalSummary,
        current_location: profileDraft.currentLocation,
        preferred_location: profileDraft.preferredLocation,
        employment_preference: employmentPreference,
        date_of_birth: profileDraft.dateOfBirth,
        gender: profileDraft.gender,
        skills: profileDraft.skills,
        profile_picture: profileDraft.profilePicture ?? undefined,
        id_front: profileDraft.idFrontFile ?? undefined,
        id_back: profileDraft.idBackFile ?? undefined,
        license: profileDraft.professionalLicenseFile ?? undefined,
        crime_letter: profileDraft.crimeClearanceFile ?? undefined,
      });
      setProfile(await candidateService.getMyProfile());
      setIsEditing(false);
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update your profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout role="candidate">
        <div className="max-w-4xl mx-auto animate-pulse space-y-6">
          <div className="h-8 bg-slate-200 rounded w-1/3"></div>
          <div className="h-64 bg-slate-200 rounded-xl"></div>
        </div>
      </DashboardLayout>
    );
  }

  if (needsProfile) {
    return (
      <DashboardLayout role="candidate">
        <section className="mx-auto max-w-2xl rounded-xl border border-primary-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Create your professional profile</h1>
          <p className="mt-2 text-sm text-slate-600">Complete your profile and submit your credentials to access your professional account.</p>
          <Link href="/candidate/onboarding" className="mt-5 inline-flex rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-800">Create profile</Link>
        </section>
      </DashboardLayout>
    );
  }

  if (loadError || !profile) {
    return (
      <DashboardLayout role="candidate">
        <section className="mx-auto max-w-2xl rounded-xl border border-amber-200 bg-white p-6 shadow-sm" aria-live="polite">
          <h1 className="text-xl font-semibold text-slate-900">Your profile could not be loaded</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError || "No candidate profile was returned for this account."}</p>
          <Button className="mt-5" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Try again</Button>
        </section>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="candidate">
      {dialog}
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5 sm:space-y-6">
        
        {/* Header */}
        <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <div aria-label={profilePhotoPreviewUrl ? "Selected profile photo preview" : profile.profilePhotoUrl ? "Profile photo" : "Profile initials"} role="img" style={profilePhotoPreviewUrl ? { backgroundImage: `url("${profilePhotoPreviewUrl}")` } : profile.profilePhotoUrl ? { backgroundImage: `url("${profile.profilePhotoUrl}")` } : undefined} className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-primary-50 bg-cover bg-center text-lg font-bold text-primary-700 sm:h-16 sm:w-16">
                {!profilePhotoPreviewUrl && !profile.profilePhotoUrl && (profile.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "C")}
              </div>
              <button type="button" onClick={() => profilePhotoInputRef.current?.click()} className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:underline"><Camera className="h-3.5 w-3.5" />Change photo</button>
              <input ref={profilePhotoInputRef} type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(event) => { handleHeaderPhotoChange(event.target.files?.[0] ?? null); event.target.value = ""; }} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">{profile.fullName}</h1>
              <p className="mt-1 break-words text-sm leading-5 text-slate-500">{profile.professionalCategory || "Professional"} · Candidate profile</p>
            </div>
          </div>
          <Button type="button" variant="outline" className="w-full gap-2 sm:w-auto" onClick={() => isEditing ? setIsEditing(false) : startEditing()}><Edit3 className="h-4 w-4" /> {isEditing ? "Cancel editing" : "Edit Profile"}</Button>
        </div>

        {/* Verification Status Banner */}
        <div className={`flex items-start gap-3 rounded-2xl border p-4 sm:gap-4 sm:p-5 ${
          profile.status === "Verified" ? "bg-emerald-50 border-emerald-200" : 
          profile.status === "Rejected" ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"
        }`}>
          <div className={`shrink-0 rounded-full p-2 ${
            profile.status === "Verified" ? "bg-emerald-100 text-emerald-600" : 
            profile.status === "Rejected" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
          }`}>
            {profile.status === "Verified" ? <CheckCircle2 className="w-5 h-5" /> : 
             profile.status === "Rejected" ? <AlertCircle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
          </div>
          <div>
            <h3 className={`font-semibold ${
              profile.status === "Verified" ? "text-emerald-900" : 
              profile.status === "Rejected" ? "text-red-900" : "text-amber-900"
            }`}>
              Profile Status: {profile.status}
            </h3>
            <p className={`text-sm mt-1 ${
              profile.status === "Verified" ? "text-emerald-700" : 
              profile.status === "Rejected" ? "text-red-700" : "text-amber-700"
            }`}>
              {profile.status === "Verified" ? "Your profile is fully verified and visible to employers." : 
               profile.status === "Rejected" ? "Your documents were rejected. Please re-upload valid credentials." : 
               "Your documents are under review by Rohobot administration. This usually takes 1-2 business days."}
            </p>
          </div>
        </div>

        <div className="space-y-4 sm:space-y-5">
          {/* Main Info */}
          <div className="space-y-4 sm:space-y-5">
            {isEditing ? <form onSubmit={saveProfile} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900">Edit professional information</h2>
              <label className="block text-sm font-medium text-slate-700">Date of birth
                <input type="date" value={profileDraft.dateOfBirth} onChange={(event) => setProfileDraft((draft) => ({ ...draft, dateOfBirth: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Gender
                <select value={profileDraft.gender} onChange={(event) => setProfileDraft((draft) => ({ ...draft, gender: event.target.value as "male" | "female" }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="female">Female</option><option value="male">Male</option></select>
              </label>
              <ProfileFileField id="id-front-file" label="ID front" accept=".pdf,.jpg,.jpeg,.png" hint="PDF, JPG, JPEG, or PNG" file={profileDraft.idFrontFile} currentUrl={profile.documents.find((document) => document.name === "ID front")?.url} currentLabel="Open current ID front" onSelect={(file) => setProfileDraft((draft) => ({ ...draft, idFrontFile: file }))} />
              <ProfileFileField id="id-back-file" label="ID back" accept=".pdf,.jpg,.jpeg,.png" hint="PDF, JPG, JPEG, or PNG" file={profileDraft.idBackFile} currentUrl={profile.documents.find((document) => document.name === "ID back")?.url} currentLabel="Open current ID back" onSelect={(file) => setProfileDraft((draft) => ({ ...draft, idBackFile: file }))} />
              <ProfileFileField id="professional-license-file" label="Professional license" accept=".pdf,.jpg,.jpeg,.png" hint="PDF, JPG, JPEG, or PNG" file={profileDraft.professionalLicenseFile} currentUrl={profile.documents.find((document) => document.name === "Professional license")?.url} currentLabel="Open current professional license" onSelect={(file) => setProfileDraft((draft) => ({ ...draft, professionalLicenseFile: file }))} />
              <ProfileFileField id="crime-clearance-file" label="Crime clearance letter" accept=".pdf,.jpg,.jpeg,.png" hint="PDF, JPG, JPEG, or PNG" file={profileDraft.crimeClearanceFile} currentUrl={profile.documents.find((document) => document.name === "Crime clearance letter")?.url} currentLabel="Open current crime clearance letter" onSelect={(file) => setProfileDraft((draft) => ({ ...draft, crimeClearanceFile: file }))} />
              <div className="text-sm font-medium text-slate-700">
                <p className="mb-1">Skills</p>
                {availableSkills.length ? <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 p-3">{availableSkills.map((skill) => <label key={skill.id} className="flex cursor-pointer items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-sm"><input type="checkbox" checked={profileDraft.skills.includes(skill.name)} onChange={(event) => setProfileDraft((draft) => ({ ...draft, skills: event.target.checked ? [...draft.skills, skill.name] : draft.skills.filter((name) => name !== skill.name) }))} />{skill.name}</label>)}</div> : <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{skillsLoadError || "No skills are available yet."}</p>}
              </div>
              <label className="block text-sm font-medium text-slate-700">Professional Category
                <select value={profileDraft.professionalCategory} onChange={(event) => setProfileDraft((draft) => ({ ...draft, professionalCategory: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option value="nurse">Registered Nurse</option><option value="midwife">Midwife</option><option value="caregiver">Caregiver</option><option value="other">Other</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">Professional Summary (optional)
                <textarea rows={4} value={profileDraft.professionalSummary} onChange={(event) => setProfileDraft((draft) => ({ ...draft, professionalSummary: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Current Location
                <input value={profileDraft.currentLocation} onChange={(event) => setProfileDraft((draft) => ({ ...draft, currentLocation: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Preferred Location (optional)
                <input value={profileDraft.preferredLocation} onChange={(event) => setProfileDraft((draft) => ({ ...draft, preferredLocation: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Work Arrangement
                <select value={profileDraft.preferredWorkArrangement} onChange={(event) => setProfileDraft((draft) => ({ ...draft, preferredWorkArrangement: event.target.value as CandidateProfile["preferredWorkArrangement"] }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option>Full-time</option><option>Part-time</option><option>Contract</option><option>Shift Work</option>
                </select>
              </label>
              <Button type="submit" isLoading={isSavingProfile}>Save changes</Button>
            </form> : <>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
                <User className="h-5 w-5 text-primary-600" /> Personal &amp; contact information
              </h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Full name</dt><dd className="mt-1 break-words font-medium text-slate-900">{profile.fullName || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email address</dt><dd className="mt-1 break-all font-medium text-slate-900">{profile.email || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Phone number</dt><dd className="mt-1 font-medium text-slate-900">{profile.phone || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Date of birth</dt><dd className="mt-1 font-medium text-slate-900">{profile.dateOfBirth || "Not provided"}</dd>
                </div>
                <div><dt className="text-slate-500">Gender</dt><dd className="mt-1 font-medium capitalize text-slate-900">{profile.gender || "Not provided"}</dd></div>
                <div><dt className="text-slate-500">Current location</dt><dd className="mt-1 font-medium text-slate-900">{profile.currentLocation || "Not provided"}</dd></div>
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Briefcase className="h-5 w-5 text-primary-600" /> Professional information
              </h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div><dt className="text-slate-500">Category</dt><dd className="mt-1 font-medium text-slate-900">{profile.professionalCategory === "nurse" ? "Registered Nurse" : profile.professionalCategory === "midwife" ? "Midwife" : profile.professionalCategory === "caregiver" ? "Caregiver" : profile.professionalCategory || "Not provided"}</dd></div>
                <div><dt className="text-slate-500">Rejection count</dt><dd className="mt-1 font-medium text-slate-900">{profile.rejection_count ?? 0}</dd></div>
                <div><dt className="text-slate-500">Qualification level</dt><dd className="mt-1 font-medium capitalize text-slate-900">{profile.qualificationLevel || "Not provided"}</dd></div>
                <div><dt className="text-slate-500">Education</dt><dd className="mt-1 font-medium text-slate-900">{profile.educationBackground || "Not provided"}</dd></div>
                <div><dt className="text-slate-500">Institution</dt><dd className="mt-1 font-medium text-slate-900">{profile.qualifications?.find((item) => item.qualification_type === "education")?.institution || "Not provided"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Professional summary</dt><dd className="mt-1 whitespace-pre-wrap text-slate-800">{profile.professionalSummary || "No summary provided."}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Skills</dt><dd className="mt-2 flex flex-wrap gap-2">{profile.skills.length ? profile.skills.map((skill) => <span key={skill} className="rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800">{skill}</span>) : <span className="text-slate-500">No skills added.</span>}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Certifications</dt><dd className="mt-1 text-slate-800">{profile.certifications || "None listed"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Previous employment</dt><dd className="mt-1 text-slate-800">{profile.previousEmployment || "None listed"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Uploaded verification files</dt><dd className="mt-2 flex flex-wrap gap-2">{profile.documents.length ? profile.documents.map((document) => document.url ? <a key={document.name} href={document.url} target="_blank" rel="noreferrer" className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-primary-700 hover:border-primary-300 hover:bg-primary-50">{document.name}</a> : <span key={document.name} className="text-xs text-slate-600">{document.name}</span>) : <span className="text-slate-500">No files uploaded.</span>}</dd></div>
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-4 text-lg font-semibold text-slate-900">Employment preferences</h2>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div><dt className="text-slate-500">Preferred location</dt><dd className="mt-1 font-medium text-slate-900">{profile.preferredLocation || "No preference"}</dd></div>
                <div><dt className="text-slate-500">Work arrangement</dt><dd className="mt-1 font-medium text-slate-900">{profile.preferredWorkArrangement}</dd></div>
                <div><dt className="text-slate-500">Availability</dt><dd className="mt-1">{profile.availability === "employed" ? <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium capitalize text-slate-700">Employed</span> : <select aria-label="Current availability" value={profile.availability} onChange={(event) => void handleAvailabilityChange(event.target.value as AvailabilityStatus)} disabled={isUpdatingAvailability} className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900"><option value="available">Available</option><option value="unavailable">Unavailable</option></select>}{isUpdatingAvailability && <span className="ml-2 text-xs text-primary-600">Saving…</span>}{profile.availability === "employed" && <p className="mt-2 max-w-sm text-xs text-slate-500">Only your organization can change availability while you are employed.</p>}</dd></div>
                <div><dt className="text-slate-500">Employment preference</dt><dd className="mt-1 font-medium text-slate-900">{profile.employmentPreferences.replaceAll("_", " ")}</dd></div>
              </dl>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="mb-3 font-semibold text-slate-900">Qualifications &amp; certificates</h2>
                {profile.qualifications?.length ? <ul className="space-y-3">{profile.qualifications.map((item) => <li key={item.id} className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-900">{item.title}</p><p className="mt-1 text-slate-600">{[item.institution, item.qualification_level].filter(Boolean).join(" · ") || item.qualification_type}</p>{item.document_file && <a href={item.document_file} target="_blank" rel="noreferrer" className="mt-2 inline-block text-primary-700 underline">Open document</a>}</li>)}</ul> : <p className="text-sm text-slate-500">No qualifications added.</p>}
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="mb-3 font-semibold text-slate-900">Work experience</h2>
                {profile.workExperiences?.length ? <ul className="space-y-3">{profile.workExperiences.map((item) => <li key={item.id} className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-900">{item.job_position}</p><p className="mt-1 text-slate-600">{item.organization_name} · {item.location || "Location not provided"}</p><p className="mt-1 text-xs text-slate-500">{item.start_date} – {item.is_current ? "Present" : item.end_date || "End date not provided"}</p>{item.experience_letter && <a href={item.experience_letter} target="_blank" rel="noreferrer" className="mt-2 inline-block text-primary-700 underline">Open experience letter</a>}</li>)}</ul> : <p className="text-sm text-slate-500">No work experience added.</p>}
              </section>
            </div>
            </>}
          </div>

        </div>
        {!recordsMode && <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-slate-900">Qualifications &amp; work experience</h2>
            <p className="mt-1 text-sm text-slate-600">View and manage the records used for verification and matching.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setRecordsMode("qualification")}>Add qualification</Button>
            <Button type="button" variant="outline" onClick={() => setRecordsMode("experience")}>Add experience</Button>
          </div>
        </section>}
        {recordsMode && <ProfessionalRecordsManager key={recordsMode} qualifications={profile.qualifications ?? []} workExperiences={profile.workExperiences ?? []} activeForm={recordsMode} onClose={() => void closeRecords()} />}
      </div>
    </DashboardLayout>
  );
}
