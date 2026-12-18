"use client";

import { FormEvent, useState } from "react";
import { FileCheck2, Pencil, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  professionalsService,
  type Qualification,
  type QualificationInput,
  type WorkExperience,
  type WorkExperienceInput,
} from "@/lib/api/services/professionals";

const fieldClass = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
const emptyQualification: QualificationInput = {
  qualification_type: "education",
  title: "",
  institution: "",
  field_of_study: "",
  qualification_level: "bachelor",
};
const emptyExperience: WorkExperienceInput = {
  job_position: "",
  organization_name: "",
  employment_type: "full_time",
  location: "",
  start_date: "",
  end_date: "",
  is_current: false,
};

type ProfessionalRecordsManagerProps = {
  qualifications: Qualification[];
  workExperiences: WorkExperience[];
  activeForm: "qualification" | "experience";
  onClose: () => void;
};

export function ProfessionalRecordsManager({
  qualifications: initialQualifications,
  workExperiences: initialExperiences,
  activeForm,
  onClose,
}: ProfessionalRecordsManagerProps) {
  const [qualifications, setQualifications] = useState(initialQualifications);
  const [experiences, setExperiences] = useState(initialExperiences);
  const [qualificationForm, setQualificationForm] = useState<QualificationInput>(emptyQualification);
  const [experienceForm, setExperienceForm] = useState<WorkExperienceInput>(emptyExperience);
  const [experienceLetterInputKey, setExperienceLetterInputKey] = useState(0);
  const [editingQualification, setEditingQualification] = useState<number | null>(null);
  const [editingExperience, setEditingExperience] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const canUploadExperienceLetter = Boolean(
    experienceForm.start_date && experienceForm.end_date && !experienceForm.is_current,
  );

  const updateExperienceDate = (field: "start_date" | "end_date", value: string) => {
    setExperienceForm((current) => ({ ...current, [field]: value, experience_letter: undefined }));
    setExperienceLetterInputKey((key) => key + 1);
  };

  const saveQualification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const saved = editingQualification
        ? await professionalsService.patchQualification(editingQualification, qualificationForm)
        : await professionalsService.createQualification(qualificationForm);
      setQualifications((rows) => editingQualification
        ? rows.map((row) => row.id === saved.id ? saved : row)
        : [...rows, saved]);
      setQualificationForm(emptyQualification);
      setEditingQualification(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save qualification.");
    } finally {
      setLoading(false);
    }
  };

  const editQualification = (row: Qualification) => {
    setError("");
    setEditingQualification(row.id);
    setQualificationForm({
      qualification_type: row.qualification_type,
      title: row.title,
      institution: row.institution,
      field_of_study: row.field_of_study ?? "",
      qualification_level: row.qualification_level ?? "",
    });
  };

  const deleteQualification = async (id: number) => {
    setError("");
    try {
      await professionalsService.deleteQualification(id);
      setQualifications((rows) => rows.filter((row) => row.id !== id));
      if (editingQualification === id) {
        setEditingQualification(null);
        setQualificationForm(emptyQualification);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete qualification.");
    }
  };

  const saveExperience = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    const input = { ...experienceForm, end_date: experienceForm.is_current ? null : experienceForm.end_date };
    try {
      const saved = editingExperience
        ? await professionalsService.patchExperience(editingExperience, input)
        : await professionalsService.createExperience(input);
      setExperiences((rows) => editingExperience
        ? rows.map((row) => row.id === saved.id ? saved : row)
        : [...rows, saved]);
      setExperienceForm(emptyExperience);
      setExperienceLetterInputKey((key) => key + 1);
      setEditingExperience(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save work experience.");
    } finally {
      setLoading(false);
    }
  };

  const editExperience = (row: WorkExperience) => {
    setError("");
    setEditingExperience(row.id);
    setExperienceForm({
      job_position: row.job_position,
      organization_name: row.organization_name,
      employment_type: row.employment_type,
      location: row.location ?? "",
      start_date: row.start_date,
      end_date: row.end_date ?? "",
      is_current: row.is_current,
      experience_letter: undefined,
    });
  };

  const deleteExperience = async (id: number) => {
    setError("");
    try {
      await professionalsService.deleteExperience(id);
      setExperiences((rows) => rows.filter((row) => row.id !== id));
      if (editingExperience === id) {
        setEditingExperience(null);
        setExperienceForm(emptyExperience);
        setExperienceLetterInputKey((key) => key + 1);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete work experience.");
    }
  };

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{activeForm === "qualification" ? "Add qualification" : "Add work experience"}</h2>
          <p className="mt-1 text-sm text-slate-600">Manage the records used for verification and matching.</p>
        </div>
        <Button type="button" variant="outline" size="sm" aria-label="Close add form" onClick={onClose} className="shrink-0 gap-1.5"><X className="h-4 w-4" /><span className="hidden sm:inline">Close</span></Button>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mx-auto w-full max-w-2xl">
        {activeForm === "qualification" && <div className="space-y-3">
          <h3 className="font-medium">Qualifications</h3>
          {qualifications.map((row) => (
            <article key={row.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-slate-600">{row.institution} · {row.qualification_level}</p>
                {row.document_file && <a className="text-xs text-primary-700 underline" href={row.document_file} target="_blank" rel="noreferrer">Open document</a>}
              </div>
              <div className="flex gap-1">
                <Button type="button" aria-label="Edit qualification" size="sm" variant="outline" onClick={() => editQualification(row)}><Pencil className="h-4 w-4" /></Button>
                <Button type="button" aria-label="Delete qualification" size="sm" variant="danger" onClick={() => void deleteQualification(row.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </article>
          ))}
          {activeForm === "qualification" && <form onSubmit={saveQualification} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div><h4 className="text-sm font-semibold text-slate-900">{editingQualification ? "Update qualification" : "Add qualification"}</h4><p className="mt-1 text-xs text-slate-500">Add your credential details and attach a supporting certificate.</p></div>
            <select className={fieldClass} value={qualificationForm.qualification_type} onChange={(event) => setQualificationForm({ ...qualificationForm, qualification_type: event.target.value as QualificationInput["qualification_type"] })}>
              <option value="education">Education</option><option value="certification">Certification</option><option value="training">Training</option><option value="other">Other</option>
            </select>
            <input required className={fieldClass} placeholder="Title" value={qualificationForm.title} onChange={(event) => setQualificationForm({ ...qualificationForm, title: event.target.value })} />
            <input required className={fieldClass} placeholder="Institution" value={qualificationForm.institution} onChange={(event) => setQualificationForm({ ...qualificationForm, institution: event.target.value })} />
            <input className={fieldClass} placeholder="Field of study" value={qualificationForm.field_of_study ?? ""} onChange={(event) => setQualificationForm({ ...qualificationForm, field_of_study: event.target.value })} />
            <select required className={fieldClass} value={qualificationForm.qualification_level ?? ""} onChange={(event) => setQualificationForm({ ...qualificationForm, qualification_level: event.target.value as QualificationInput["qualification_level"] })}>
              <option value="">Qualification level</option><option value="certificate">Certificate</option><option value="diploma">Diploma</option><option value="bachelor">Bachelor&apos;s degree</option><option value="master">Master&apos;s degree</option><option value="phd">PhD</option>
            </select>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Certificate file {editingQualification ? <span className="font-normal text-slate-500">(optional replacement)</span> : <span className="text-red-600">*</span>}</span>
              {editingQualification && qualifications.find((row) => row.id === editingQualification)?.document_file && <a href={qualifications.find((row) => row.id === editingQualification)?.document_file ?? undefined} target="_blank" rel="noreferrer" className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:underline"><FileCheck2 className="h-4 w-4" />Open current certificate</a>}
              <label htmlFor="qualification-document-file" className="group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-primary-400 hover:bg-primary-50/50 focus-within:ring-2 focus-within:ring-primary-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition group-hover:bg-primary-100"><Upload className="h-5 w-5" /></span>
                <span className="mt-2 text-sm font-semibold text-slate-800">{typeof File !== "undefined" && qualificationForm.document_file instanceof File ? qualificationForm.document_file.name : "Choose a certificate file"}</span>
                <span className="mt-1 text-xs text-slate-500">PDF, JPG, JPEG, or PNG</span>
                <input id="qualification-document-file" required={!editingQualification} type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(event) => setQualificationForm({ ...qualificationForm, document_file: event.target.files?.[0] })} />
              </label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" isLoading={loading}>{editingQualification ? "Save changes" : "Add qualification"}</Button>
              {editingQualification !== null && <Button type="button" variant="outline" onClick={() => { setEditingQualification(null); setQualificationForm(emptyQualification); }}>Cancel</Button>}
            </div>
          </form>}
        </div>}

        {activeForm === "experience" && <div className="space-y-3">
          <h3 className="font-medium">Work experience</h3>
          {experiences.map((row) => (
            <article key={row.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div><p className="font-medium">{row.job_position} · {row.organization_name}</p><p className="text-sm text-slate-600">{row.start_date} – {row.is_current ? "Current" : row.end_date}</p></div>
              <div className="flex gap-1">
                <Button type="button" aria-label="Edit experience" size="sm" variant="outline" onClick={() => editExperience(row)}><Pencil className="h-4 w-4" /></Button>
                <Button type="button" aria-label="Delete experience" size="sm" variant="danger" onClick={() => void deleteExperience(row.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </article>
          ))}
          {activeForm === "experience" && <form onSubmit={saveExperience} className="space-y-2 rounded-lg border border-dashed p-3">
            <h4 className="text-sm font-semibold">{editingExperience ? "Update work experience" : "Add work experience"}</h4>
            <input required className={fieldClass} placeholder="Job position" value={experienceForm.job_position} onChange={(event) => setExperienceForm({ ...experienceForm, job_position: event.target.value })} />
            <input required className={fieldClass} placeholder="Organization" value={experienceForm.organization_name} onChange={(event) => setExperienceForm({ ...experienceForm, organization_name: event.target.value })} />
            <select className={fieldClass} value={experienceForm.employment_type} onChange={(event) => setExperienceForm({ ...experienceForm, employment_type: event.target.value })}>
              <option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="volunteer">Volunteer</option><option value="internship">Internship</option><option value="other">Other</option>
            </select>
            <input className={fieldClass} placeholder="Location" value={experienceForm.location ?? ""} onChange={(event) => setExperienceForm({ ...experienceForm, location: event.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">Start date<input required type="date" className={`${fieldClass} mt-1`} value={experienceForm.start_date} onChange={(event) => updateExperienceDate("start_date", event.target.value)} /></label>
              <label className="text-xs">End date<input required={!experienceForm.is_current} disabled={experienceForm.is_current} type="date" className={`${fieldClass} mt-1`} value={experienceForm.end_date ?? ""} onChange={(event) => updateExperienceDate("end_date", event.target.value)} /></label>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={experienceForm.is_current} onChange={(event) => { const isCurrent = event.target.checked; setExperienceForm((current) => ({ ...current, is_current: isCurrent, end_date: isCurrent ? null : "", experience_letter: undefined })); setExperienceLetterInputKey((key) => key + 1); }} />Currently work here</label>
            <div>
              <label className="block text-xs text-slate-600" htmlFor="experience-letter">Experience letter (optional)</label>
              <input id="experience-letter" key={experienceLetterInputKey} type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={!canUploadExperienceLetter} aria-describedby="experience-letter-help" className="mt-1 block w-full text-sm disabled:cursor-not-allowed disabled:opacity-60" onChange={(event) => setExperienceForm({ ...experienceForm, experience_letter: event.target.files?.[0] })} />
              <span id="experience-letter-help" className="mt-1 block text-xs text-slate-500">{experienceForm.is_current ? "Experience letters are only available for completed work periods." : canUploadExperienceLetter ? "You can upload a letter for this completed work period." : "Select both a start date and an end date to enable the upload."}</span>
            </div>
            <div className="flex gap-2">
              <Button type="submit" isLoading={loading}>{editingExperience ? "Save changes" : "Add experience"}</Button>
              {editingExperience !== null && <Button type="button" variant="outline" onClick={() => { setEditingExperience(null); setExperienceForm(emptyExperience); setExperienceLetterInputKey((key) => key + 1); }}>Cancel</Button>}
            </div>
          </form>}
        </div>}
      </div>
    </section>
  );
}
