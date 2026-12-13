"use client";

import { FormEvent, useEffect, useState } from "react";
import { RotateCcw, Users, Wrench } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { professionalsService, type ProfessionalProfile, type Skill } from "@/lib/api/services/professionals";
import { recruitmentService } from "@/lib/api/services/recruitment";

export default function AdminRecruitmentPage() {
  const [profiles, setProfiles] = useState<ProfessionalProfile[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillForm, setSkillForm] = useState({ name: "" });
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<ProfessionalProfile | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const rejectedProfiles = profiles.filter((profile) => profile.verification_status === "rejected");
  const load = async () => {
    const [profileRows, skillRows] = await Promise.all([professionalsService.adminProfiles(), professionalsService.skills()]);
    setProfiles(profileRows); setSkills(skillRows);
  };
  useEffect(() => {
    void Promise.all([professionalsService.adminProfiles(), professionalsService.skills()])
      .then(([profileRows, skillRows]) => {
        setProfiles(profileRows); setSkills(skillRows);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load professional profiles."));
  }, []);
  const reset = async (id: number) => {
    setBusyId(id); setError("");
    try { await recruitmentService.resetProfessionalRejections(id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not reset rejection count."); }
    finally { setBusyId(null); }
  };
  const saveSkill = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try {
      if (selectedSkill) await professionalsService.patchSkill(selectedSkill.id, { name: skillForm.name.trim() });
      else await professionalsService.createSkill({ name: skillForm.name.trim(), description: "" });
      setSelectedSkill(null); setSkillForm({ name: "" }); await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save skill."); }
  };
  const removeSkill = async (id: number) => {
    setError("");
    try { await professionalsService.deleteSkill(id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete skill."); }
  };
  const showProfile = async (id: number) => {
    setError("");
    try { setSelectedProfile(await professionalsService.adminProfile(id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load profile details."); }
  };
  return <DashboardLayout role="admin"><div className="mx-auto max-w-5xl space-y-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Users className="h-6 w-6 text-primary-700" /> Recruitment controls</h1><p className="mt-1 text-sm text-slate-600">Review rejected profiles and manage the skills catalogue.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">Rejected profiles ({rejectedProfiles.length})</h2><div className="divide-y divide-slate-100">{rejectedProfiles.map((profile) => <article key={profile.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><h3 className="font-semibold text-slate-900">{profile.full_name ?? `Professional profile #${profile.id}`}</h3><p className="text-sm text-slate-500">{profile.professional_category} · User {typeof profile.user === "number" ? profile.user : profile.user.id ?? "—"}</p><Button className="mt-2" size="sm" variant="outline" onClick={() => void showProfile(profile.id)}>View details</Button></div><Button size="sm" variant="outline" isLoading={busyId === profile.id} onClick={() => void reset(profile.id)}><RotateCcw className="mr-2 h-4 w-4" />Reset rejections</Button></article>)}</div>{rejectedProfiles.length === 0 && <p className="p-6 text-sm text-slate-500">No rejected profiles found.</p>}</section>
    {selectedProfile && <section className="rounded-xl border border-primary-200 bg-primary-50 p-4 text-sm"><div className="flex justify-between gap-3"><h2 className="font-semibold">Profile #{selectedProfile.id} details</h2><button className="font-semibold text-primary-800" onClick={() => setSelectedProfile(null)}>Close</button></div><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(selectedProfile, null, 2)}</pre></section>}
    <section className="rounded-xl border bg-white p-5"><h2 className="mb-4 flex items-center gap-2 font-semibold"><Wrench className="h-4 w-4" />Skills catalogue</h2><form onSubmit={saveSkill} className="flex flex-wrap gap-2"><input required aria-label="Skill name" className="min-w-52 flex-1 rounded-lg border px-3 py-2 text-sm" placeholder="Skill name" value={skillForm.name} onChange={(event) => setSkillForm({ name: event.target.value })} /><Button type="submit">{selectedSkill ? "Update skill" : "Add skill"}</Button></form><div className="mt-3 divide-y">{skills.map((skill) => <div key={skill.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{skill.name}</span><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setSelectedSkill(skill); setSkillForm({ name: skill.name }); }}>Update</Button><Button size="sm" variant="danger" onClick={() => void removeSkill(skill.id)}>Delete</Button></div></div>)}</div></section>
  </div></DashboardLayout>;
}
