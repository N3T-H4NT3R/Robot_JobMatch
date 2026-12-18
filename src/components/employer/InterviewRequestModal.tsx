"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { X, Calendar, Clock3, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { recruitmentService } from "@/lib/api/services/recruitment";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { organizationApi, OrganizationApiError } from "@/lib/api/services/organization";
import { addisAbabaDateTimeToISO, todayISO } from "@/lib/date";
import { toast } from "react-toastify";

interface InterviewRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName: string;
  candidateId: string;
}

export function InterviewRequestModal({ isOpen, onClose, candidateName, candidateId }: InterviewRequestModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const deadlineTimeRef = useRef<HTMLInputElement>(null);
  const interviewTimeRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    deadline: "",
    deadlineTime: "",
    date: "",
    time: "",
    location: "",
    notes: "",
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.date < todayISO()) {
      toast.error("Interview date cannot be before today.");
      return;
    }
    if (formData.deadline < todayISO()) {
      toast.error("Deadline cannot be before today.");
      return;
    }
    setIsSubmitting(true);
    try {
      const professionalId = Number(candidateId);
      if (!Number.isInteger(professionalId) || professionalId <= 0) {
        throw new Error("Could not identify the selected professional. Please close this dialog and try again.");
      }
      const isMeetingLink = /^https?:\/\//i.test(formData.location);
      const interviewDate = addisAbabaDateTimeToISO(formData.date, formData.time);
      const deadline = addisAbabaDateTimeToISO(formData.deadline, formData.deadlineTime);
      try {
        await organizationApi.getMine();
      } catch (error) {
        if (error instanceof OrganizationApiError && error.status === 404) {
          onClose();
          router.push("/employer/profile");
          return;
        }
        throw error;
      }
      await recruitmentService.createApplication({
        professional_id: professionalId,
        request_type: "interview",
        description: formData.notes.trim() || "Interview request",
        deadline,
        interview_date: interviewDate,
        ...(isMeetingLink ? { meeting_link: formData.location } : { address: formData.location }),
      });
      toast.success(`Interview request sent to ${candidateName}.`);
      onClose();
    } catch (error) {
      if (error instanceof BackendApiError) {
        console.error("Interview request failed.", {
          status: error.status,
          response: error.data,
        });
      } else {
        console.error("Interview request failed.", error);
      }
      const message = error instanceof Error ? error.message : "Failed to send request.";
      if (error instanceof BackendApiError && (error.status === 403 || /The request could not be completed\. Please try again\. If the problem continues, contact support\./i.test(message))) {
        toast.error(
          <div className="space-y-2">
            <p>Complete your organization profile to continue.</p>
            <Link href="/employer/profile" className="inline-flex min-h-9 items-center rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-primary-800 ring-1 ring-primary-200 transition hover:bg-primary-50">Open organization profile</Link>
          </div>,
        );
      } else {
        toast.error(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openTimePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    input.focus();
    try {
      if (typeof input.showPicker === "function") input.showPicker();
      else input.click();
    } catch {
      input.click();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Request Interview</h2>
            <p className="text-sm text-slate-500 mt-1">with {candidateName}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Deadline *</label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block min-w-0 text-xs text-slate-600">Date
                <input
                  required
                  aria-label="Deadline date"
                  type="date"
                  min={todayISO()}
                  value={formData.deadline}
                  onChange={(e) => setFormData({...formData, deadline: e.target.value})}
                  className="mt-1 w-full min-w-0 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </label>
              <label className="block min-w-0 text-xs text-slate-600">Time (24-hour)
                <div className="relative mt-1">
                  <input
                    ref={deadlineTimeRef}
                    required
                    aria-label="Deadline time (24-hour)"
                    type="time"
                    lang="en-GB"
                    step={60}
                    value={formData.deadlineTime}
                    onChange={(e) => setFormData({...formData, deadlineTime: e.target.value})}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                  <button type="button" aria-label="Choose deadline time" onClick={() => openTimePicker(deadlineTimeRef.current)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-primary-700"><Clock3 className="h-4 w-4" /></button>
                </div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Interview Date *</label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input 
                  required
                  type="date" 
                  min={todayISO()}
                  value={formData.date}
                  onChange={(e) => setFormData({...formData, date: e.target.value})}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm" 
                />
              </div>
            </div>
            <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Time (24-hour) *</label>
              <div className="relative">
                <input
                  ref={interviewTimeRef}
                  required
                  aria-label="Interview time (24-hour)"
                  type="time"
                  lang="en-GB"
                  step={60}
                  value={formData.time}
                  onChange={(e) => setFormData({...formData, time: e.target.value})}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:ring-2 focus:ring-primary-500"
                />
                <button type="button" aria-label="Choose interview time" onClick={() => openTimePicker(interviewTimeRef.current)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-primary-700"><Clock3 className="h-4 w-4" /></button>
              </div>
              <p className="mt-1 text-xs text-slate-500">Time uses Africa/Addis_Ababa (UTC+3).</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Location / Link *</label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input 
                required
                type="text" 
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                placeholder="Physical address or Google Meet link"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm" 
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Additional Notes (Optional)</label>
            <textarea 
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({...formData, notes: e.target.value})}
              placeholder="Any instructions for the candidate..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm resize-none" 
            />
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 mt-6">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" isLoading={isSubmitting}>Send Request</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
