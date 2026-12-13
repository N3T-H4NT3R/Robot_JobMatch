"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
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
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try { setEvents(await eventsService.list()); }
    catch (reason) { setEvents([]); setError(getEventsError(reason)); }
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

  return <DashboardLayout role="candidate"><div className="mx-auto max-w-5xl space-y-6">
    <header><h1 className="text-2xl font-bold text-slate-900">Events</h1><p className="mt-1 text-sm text-slate-600">Browse published events and register to attend.</p></header>
    {error && <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      <p>{error}</p>
      {error !== "Events are available after your professional account has been verified." && <Button className="mt-3" variant="outline" onClick={() => void load()}>Try again</Button>}
    </div>}
    {loading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">Loading events…</p> : events.length === 0 && !error ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No published events are available.</p> : <div className="grid gap-4 md:grid-cols-2">
      {events.map((event) => <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold text-slate-900">{event.title}</h2><span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-800">{event.status}</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{event.description}</p>
        <div className="mt-4 space-y-2 text-sm text-slate-500"><p className="flex gap-2"><MapPin className="h-4 w-4" />{event.location}</p><p className="flex gap-2"><CalendarDays className="h-4 w-4" />{new Date(event.start_date).toLocaleString()} – {new Date(event.end_date).toLocaleString()}</p><p className="flex gap-2"><Users className="h-4 w-4" />{event.total_interested} interested</p></div>
        <Button className="mt-5 w-full" variant={event.is_interested ? "outline" : "primary"} isLoading={busyId === event.id} onClick={() => void toggleInterest(event)}>{event.is_interested ? "Cancel registration" : "Register"}</Button>
      </article>)}
    </div>}
  </div></DashboardLayout>;
}
