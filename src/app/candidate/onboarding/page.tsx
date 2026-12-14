"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { candidateService, CandidateProfile } from "@/lib/api/services/candidate";
import { professionalsService, type Skill } from "@/lib/api/services/professionals";
import { User, Briefcase, UploadCloud, CheckCircle2, ShieldCheck, ChevronRight, ChevronLeft } from "lucide-react";
import { toast } from "react-toastify";

const STEPS = [
  { id: 1, title: "Personal Info", icon: User },
  { id: 2, title: "Professional Info", icon: Briefcase },
  { id: 3, title: "Documents", icon: UploadCloud },
  { id: 4, title: "Consent & Submit", icon: ShieldCheck },
];

const WORK_ARRANGEMENTS: CandidateProfile["preferredWorkArrangement"][] = [
  "Full-time",
  "Part-time",
  "Contract",
  "Shift Work",
];

function isWorkArrangement(
  value: string
): value is CandidateProfile["preferredWorkArrangement"] {
  return WORK_ARRANGEMENTS.some((arrangement) => arrangement === value);
}

export default function CandidateOnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Form State initialized with empty data
  const [profile, setProfile] = useState<CandidateProfile>({
    fullName: "", phone: "", email: "",
    professionalCategory: "", qualificationLevel: "",
    educationBackground: "", certifications: "",
    previousEmployment: "",
    professionalSummary: "", skills: [],
    currentLocation: "", preferredLocation: "",
    employmentPreferences: "", availability: "available",
    preferredWorkArrangement: "Full-time",
    documents: [], consentGiven: false, status: "Pending Review",
    dateOfBirth: "", gender: "female", profilePicture: null, licenseFile: null,
    idFrontFile: null, idBackFile: null, crimeLetterFile: null,
    educationInstitution: "", educationDocument: null,
  });

  useEffect(() => {
    professionalsService.skills().then(setAvailableSkills).catch((error: unknown) => {
      console.error("Could not load professional skills.", error);
    });
  }, []);

  useEffect(() => {
    if (!photoPreview) return;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const handlePhotoChange = (file?: File) => {
    setPhotoError("");
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setPhotoError("Choose a JPG or PNG image.");
      if (photoInputRef.current) photoInputRef.current.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("The profile photo must be 2 MB or smaller.");
      if (photoInputRef.current) photoInputRef.current.value = "";
      return;
    }
    setProfile((current) => ({ ...current, profilePicture: file }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.profilePicture;
      return next;
    });
    setPhotoPreview(URL.createObjectURL(file));
  };

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load candidate account details.");
        return (await response.json()) as {
          account: { name: string; email: string; phone: string };
        };
      })
      .then(({ account }) => {
        if (!active) return;
        setProfile((currentProfile) => ({
          ...currentProfile,
          fullName: account.name ?? "",
          phone: account.phone ?? "",
          email: account.email ?? "",
        }));
      })
      .catch((error: unknown) => {
        if (active) console.error("Could not load candidate account details.", error);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateForm = <K extends keyof CandidateProfile>(field: K, value: CandidateProfile[K]) => {
    setProfile(prev => ({ ...prev, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleNext = () => {
    const errors: Record<string, string> = {};
    if (currentStep === 1) {
      if (!profile.profilePicture) errors.profilePicture = "Upload your profile photo.";
      if (!profile.fullName.trim()) errors.fullName = "Your account name is missing.";
      if (!profile.phone.trim()) errors.phone = "Your account phone number is missing.";
      if (!profile.dateOfBirth) errors.dateOfBirth = "Enter your date of birth.";
      if (!profile.currentLocation.trim()) errors.currentLocation = "Enter your current city.";
    }
    if (currentStep === 2) {
      if (!profile.professionalCategory) errors.professionalCategory = "Select a professional category.";
      if (!profile.qualificationLevel) errors.qualificationLevel = "Select a qualification level.";
      if (!profile.educationBackground.trim()) errors.educationBackground = "Enter your education background.";
      if (!profile.educationInstitution?.trim()) errors.educationInstitution = "Enter your institution.";
      if (profile.skills.length === 0) errors.skills = "Select at least one skill.";
    }
    if (currentStep === 3) {
      if (!profile.licenseFile) errors.licenseFile = "Upload your professional license.";
      if (!profile.idFrontFile) errors.idFrontFile = "Upload the front of your ID.";
      if (!profile.idBackFile) errors.idBackFile = "Upload the back of your ID.";
      if (!profile.crimeLetterFile) errors.crimeLetterFile = "Upload your crime clearance letter.";
      if (!profile.educationDocument) errors.educationDocument = "Upload your education certificate.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setCurrentStep((step) => Math.min(step + 1, 4));
  };
  const handleBack = () => {
    setFieldErrors({});
    setCurrentStep((step) => Math.max(step - 1, 1));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await candidateService.submitProfile(profile);
      toast.success("Upload Sucess");
      router.push("/candidate");
    } catch (error) {
      console.error("Candidate demo profile submission failed.", error);
      toast.error("Please check some of Documents");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout role="candidate">
      <div className="mx-auto w-full max-w-3xl py-4 sm:py-8">
        
        <div className="text-center mb-10">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Complete Your Profile</h1>
          <p className="text-slate-500 mt-2">Submit your credentials for Rohobot verification.</p>
        </div>

        <div role="note" className="mb-6 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-sm text-primary-900">
          Complete your profile and upload the requested verification documents. Files are sent to the backend for review.
        </div>

        {/* Stepper */}
        <div className="relative mb-6 flex items-start justify-between gap-1 sm:mb-8 sm:gap-3">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-slate-200 -z-10 rounded-full">
            <div className="h-full bg-primary-600 rounded-full transition-all duration-300" style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * 100}%` }} />
          </div>
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            return (
              <div key={step.id} className="z-10 flex min-w-0 flex-1 flex-col items-center gap-1.5 bg-white px-0.5 sm:gap-2 sm:px-2">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-10 sm:w-10 ${
                  isActive ? "border-primary-600 bg-primary-50 text-primary-600" :
                  isCompleted ? "border-primary-600 bg-primary-600 text-white" :
                  "border-slate-200 bg-white text-slate-400"
                }`}>
                  {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>
                <span className={`max-w-full text-center text-[10px] font-medium leading-tight sm:text-xs ${isActive ? "text-primary-700" : "text-slate-500"}`}>{step.title}</span>
              </div>
            );
          })}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
          
          {/* STEP 1: Personal Info */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-xl font-semibold border-b border-slate-100 pb-3">Personal Information</h2>
              
              <div className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
                <div
                  className="w-20 h-20 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 bg-center bg-cover overflow-hidden"
                  style={photoPreview ? { backgroundImage: `url("${photoPreview}")` } : undefined}
                  role="img"
                  aria-label={profile.profilePicture ? `Selected profile photo: ${profile.profilePicture.name}` : "Profile photo preview"}
                >
                  {!photoPreview && <User className="w-8 h-8" />}
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700">Profile photo *</p>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    aria-label="Choose profile photo"
                    onChange={(event) => handlePhotoChange(event.target.files?.[0])}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
                    {profile.profilePicture ? "Change Photo" : "Upload Photo"}
                  </Button>
                  <p className="text-xs text-slate-500 mt-2">JPG or PNG, max 2 MB. {profile.profilePicture?.name}</p>
                  {photoError && <p role="alert" className="mt-1 text-xs text-red-700">{photoError}</p>}
                  {fieldErrors.profilePicture && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.profilePicture}</p>}
                </div>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
                  <input type="text" value={profile.fullName} readOnly className="w-full cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-slate-600" />
                  {fieldErrors.fullName && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.fullName}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number *</label>
                  <input type="tel" value={profile.phone} readOnly className="w-full cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-slate-600" />
                  {fieldErrors.phone && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.phone}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date of birth *</label>
                  <input required type="date" value={profile.dateOfBirth ?? ""} onChange={(e) => updateForm("dateOfBirth", e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  {fieldErrors.dateOfBirth && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.dateOfBirth}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Gender *</label>
                  <select required value={profile.gender ?? "female"} onChange={(e) => updateForm("gender", e.target.value as "male" | "female")} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="female">Female</option><option value="male">Male</option></select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                  <input type="email" value={profile.email ?? ""} readOnly className="w-full cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-slate-600" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Current Location (City) *</label>
                  <input type="text" value={profile.currentLocation} onChange={(e) => updateForm("currentLocation", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500" />
                  {fieldErrors.currentLocation && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.currentLocation}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Preferred Work Location (optional)</label>
                  <input type="text" value={profile.preferredLocation} onChange={(e) => updateForm("preferredLocation", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Professional Info */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-xl font-semibold border-b border-slate-100 pb-3">Professional Background</h2>
              
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Professional Category *</label>
                  <select value={profile.professionalCategory} onChange={(e) => updateForm("professionalCategory", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-primary-500">
                    <option value="" disabled>Select...</option>
                    <option>Registered Nurse</option>
                    <option>Midwife</option>
                    <option>Caregiver</option>
                    <option>Lab Technician</option>
                    <option>Physician</option>
                    <option>Other</option>
                  </select>
                  {fieldErrors.professionalCategory && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.professionalCategory}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Qualification Level *</label>
                  <select value={profile.qualificationLevel} onChange={(e) => updateForm("qualificationLevel", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-primary-500">
                    <option value="" disabled>Select...</option>
                    <option>Diploma</option>
                    <option>BSc Degree</option>
                    <option>MSc / MD</option>
                  </select>
                  {fieldErrors.qualificationLevel && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.qualificationLevel}</p>}
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Education Background *</label>
                  <input type="text" placeholder="e.g. BSc in Nursing, Addis Ababa University (2018)" value={profile.educationBackground} onChange={(e) => updateForm("educationBackground", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500" />
                  {fieldErrors.educationBackground && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.educationBackground}</p>}
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Institution *</label>
                  <input required type="text" value={profile.educationInstitution ?? ""} onChange={(e) => updateForm("educationInstitution", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                  {fieldErrors.educationInstitution && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.educationInstitution}</p>}
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Previous Employment (optional)</label>
                  <input type="text" placeholder="e.g. St. Paul's Hospital (2019-2023)" value={profile.previousEmployment} onChange={(e) => updateForm("previousEmployment", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Preferred Work Arrangement</label>
                  <select
                    value={profile.preferredWorkArrangement}
                    onChange={(e) => {
                      if (isWorkArrangement(e.target.value)) {
                        updateForm("preferredWorkArrangement", e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-primary-500"
                  >
                    <option>Full-time</option>
                    <option>Part-time</option>
                    <option>Contract</option>
                    <option>Shift Work</option>
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Professional Summary (optional)</label>
                  <textarea rows={3} value={profile.professionalSummary} onChange={(e) => updateForm("professionalSummary", e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 resize-none" />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Skills *</label>
                  {availableSkills.length ? <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 p-3">{availableSkills.map((skill) => <label key={skill.id} className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-sm"><input type="checkbox" checked={profile.skills.includes(skill.name)} onChange={(e) => updateForm("skills", e.target.checked ? [...profile.skills, skill.name] : profile.skills.filter((name) => name !== skill.name))} />{skill.name}</label>)}</div> : <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">No skills are available yet. Ask an administrator to add skills before submitting your profile.</p>}
                  {fieldErrors.skills && <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors.skills}</p>}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Documents */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-xl font-semibold border-b border-slate-100 pb-3">Supporting Documents</h2>
              <p className="text-sm text-slate-600">Upload PDF, JPG, or PNG files. Each file must be 10 MB or smaller.</p>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">{([
                ["licenseFile", "Professional license *"], ["idFrontFile", "ID front *"], ["idBackFile", "ID back *"], ["crimeLetterFile", "Crime clearance letter *"],
              ] as const).map(([field, label]) => <label key={field} className="block min-w-0 text-sm font-medium text-slate-700">{label}<input required type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => updateForm(field, e.target.files?.[0] ?? null)} className="mt-1.5 block w-full min-w-0 max-w-full rounded-lg border border-slate-300 p-2 text-xs sm:text-sm" />{fieldErrors[field] && <span role="alert" className="mt-1 block text-xs text-red-700">{fieldErrors[field]}</span>}</label>)}</div>
              <label className="block min-w-0 text-sm font-medium text-slate-700">Education certificate *<input required type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => updateForm("educationDocument", e.target.files?.[0] ?? null)} className="mt-1.5 block w-full min-w-0 max-w-full rounded-lg border border-slate-300 p-2 text-xs sm:text-sm" />{fieldErrors.educationDocument && <span role="alert" className="mt-1 block text-xs text-red-700">{fieldErrors.educationDocument}</span>}</label>
            </div>
          )}

          {/* STEP 4: Consent & Submit */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
              <h2 className="text-xl font-semibold border-b border-slate-100 pb-3">Consent & Submission</h2>
              
              <div className="rounded-lg border border-primary-200 bg-primary-50 p-4 text-sm text-primary-800">
                <p className="font-medium mb-2 flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Privacy Notice</p>
                <p>Your profile and uploaded documents will be processed for account verification and professional matching.</p>
              </div>

              <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input type="checkbox" checked={profile.consentGiven} onChange={(e) => updateForm("consentGiven", e.target.checked)} className="mt-1 w-4 h-4 text-primary-600 rounded focus:ring-primary-500" />
                <span className="text-sm text-slate-700">I consent to the processing of my profile and documents for verification and recruitment.</span>
              </label>
            </div>
          )}

          {/* Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
            <Button variant="outline" onClick={handleBack} disabled={currentStep === 1 || isSubmitting} className="min-w-0 gap-2">
              <ChevronLeft className="w-4 h-4" /> Back
            </Button>

            
            {currentStep < 4 ? (
              <Button onClick={handleNext} disabled={isSubmitting} className="min-w-0 gap-2">Next Step <ChevronRight className="h-4 w-4" /></Button>
            ) : (
              <Button onClick={handleSubmit} isLoading={isSubmitting} disabled={!profile.consentGiven} className="gap-2 bg-primary-600 hover:bg-primary-700">
                Submit Demo Profile <CheckCircle2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
