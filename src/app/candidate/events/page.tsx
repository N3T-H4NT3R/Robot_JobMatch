"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import { eventsService, type EventRecord } from "@/lib/api/services/events";
import { BackendApiError } from "@/lib/api/services/backend-request";

function getEventsError(reason: unknown) {
  if (reason instanceof BackendApiError && reason.status === 403) {
    return "Events are available after your professional account has been verified.";
  }
  if (reason instanceof Error && /permission to perform this action/i.test(reason.message)) {
    return "Events are available after your professional account has been verified.";
  }
  if (reason instanceof Error && /connectionerror|127\.0\.0\.1:6379/i.test(reason.message)) {
    return "Could not load events. Please try again.";
  }
  return reason instanceof Error ? reason.message : "Could not load events. Please try again.";
}

export default function CandidateEventsPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingCancellation, setPendingCancellation] = useState<EventRecord | null>(null);

  const load = useCallback(async () => {
    setError("");
    setNeedsProfile(false);
    setLoading(true);
    try { setEvents(await eventsService.list()); }
    catch (reason) {
      setEvents([]);
      if (reason instanceof BackendApiError && /must create your professional profile first/i.test(reason.message)) {
        setNeedsProfile(true);
      } else {
        setError(getEventsError(reason));
      }
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const toggleInterest = async (event: EventRecord) => {
    setBusyId(event.id);
    setError("");
    try {
      if (event.is_interested) await eventsService.removeInterest(event.id);
      else await eventsService.expressInterest(event.id);
      await load();
    } catch (reason) { setError(getEventsError(reason)); }
    finally { setBusyId(null); }
  };

  const confirmCancellation = () => {
    if (!pendingCancellation) return;
    const event = pendingCancellation;
    setPendingCancellation(null);
    void toggleInterest(event);
  };

  return <DashboardLayout role="candidate"><div className="mx-auto max-w-5xl space-y-6">
    <header><h1 className="text-2xl font-bold text-slate-900">Events</h1><p className="mt-1 text-sm text-slate-600">Browse published events and register to attend.</p></header>
    {error && <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      <p>{error}</p>
      {error !== "Events are available after your professional account has been verified." && <Button className="mt-3" variant="outline" onClick={() => void load()}>Try again</Button>}
    </div>}
    {needsProfile && <section className="rounded-xl border border-primary-200 bg-primary-50 p-5" role="status">
      <p className="text-sm text-primary-900">Create your professional profile first. Events will be available after your account is verified.</p>
      <Link href="/candidate/onboarding" className="mt-3 inline-flex rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800">Create profile</Link>
    </section>}
    {loading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">Loading events…</p> : error || needsProfile ? null : events.length === 0 ? <p role="status" className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No events are available right now. Please check back later.</p> : <div className="grid gap-4 md:grid-cols-2">
      {events.map((event) => <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold text-slate-900">{event.title}</h2><span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-800">{event.status}</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{event.description}</p>
        <div className="mt-4 space-y-2 text-sm text-slate-500"><p className="flex gap-2"><MapPin className="h-4 w-4" />{event.location}</p><p className="flex gap-2"><CalendarDays className="h-4 w-4" />{new Date(event.start_date).toLocaleString()} – {new Date(event.end_date).toLocaleString()}</p><p className="flex gap-2"><Users className="h-4 w-4" />{event.total_interested} interested</p></div>
        <Button className="mt-5 w-full" variant={event.is_interested ? "outline" : "primary"} isLoading={busyId === event.id} onClick={() => event.is_interested ? setPendingCancellation(event) : void toggleInterest(event)}>{event.is_interested ? "Not interested" : "Interested"}</Button>
      </article>)}
    </div>}
    {pendingCancellation && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="cancel-interest-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
        <h2 id="cancel-interest-title" className="text-lg font-semibold text-slate-900">Confirm interest change</h2>
        <p className="mt-2 text-sm text-slate-600">Are you sure you want to mark yourself as not interested in “{pendingCancellation.title}”?</p>
        <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={() => setPendingCancellation(null)}>Keep interested</Button>
          <Button type="button" variant="danger" isLoading={busyId === pendingCancellation.id} onClick={confirmCancellation}>Not interested</Button>
        </div>
      </section>
    </div>}
  </div></DashboardLayout>;
}
