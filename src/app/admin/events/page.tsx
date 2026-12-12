"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CalendarDays, Trash2, Users } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { eventsService, type EventRecord, type EventRegistration, type EventInput } from "@/lib/api/services/events";

const blankForm = { title: "", description: "", location: "", start_date: "", end_date: "", registration_deadline: "" };
type EventForm = typeof blankForm & { status?: EventRecord["status"] };
const inputClass = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
const cleanError = (reason: unknown, fallback: string) => {
  const message = reason instanceof Error ? reason.message : fallback;
  return /This information is unavailable right now\. Please try again\./i.test(message)
    ? "Could not load events. Please try again later."
    : message;
};
const toDateTimeInput = (value: string | null | undefined) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

export default function AdminEventsPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [registrations, setRegistrations] = useState<Record<number, EventRegistration[]>>({});
  const [form, setForm] = useState<EventForm>(blankForm);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listUnavailable, setListUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setEvents(await eventsService.adminList());
      setListUnavailable(false);
    } catch {
      // Keep successful create/update actions separate from a failed list refresh.
      setListUnavailable(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const input: EventInput = {
        ...form,
        status: form.status ?? "published",
        start_date: new Date(form.start_date).toISOString(),
        end_date: new Date(form.end_date).toISOString(),
        registration_deadline: form.registration_deadline ? new Date(form.registration_deadline).toISOString() : null,
      };
      if (editingEventId === null) {
        const created = await eventsService.create(input);
        setEvents((current) => [created, ...current.filter((item) => item.id !== created.id)]);
        setNotice("Event created successfully.");
      } else {
        const updated = await eventsService.update(editingEventId, input);
        setEvents((current) => current.map((item) => item.id === updated.id ? updated : item));
        setNotice("Event updated successfully.");
      }
      setForm(blankForm);
      setEditingEventId(null);
      await load();
    } catch (reason) { setError(cleanError(reason, editingEventId === null ? "Could not create event." : "Could not update event.")); }
    finally { setBusy(false); }
  };

  const editEvent = (event: EventRecord) => {
    setEditingEventId(event.id);
    setForm({
      title: event.title,
      description: event.description,
      location: event.location,
      start_date: toDateTimeInput(event.start_date),
      end_date: toDateTimeInput(event.end_date),
      registration_deadline: toDateTimeInput(event.registration_deadline),
      status: event.status,
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => { setEditingEventId(null); setForm(blankForm); setError(""); };

  const toggleRegistrations = async (id: number) => {
    setError("");
    try {
      if (id in registrations) setRegistrations((current) => { const next = { ...current }; delete next[id]; return next; });
      else {
        const rows = await eventsService.registrations(id);
        setRegistrations((current) => ({ ...current, [id]: rows }));
      }
    } catch (reason) { setError(cleanError(reason, "Could not load registrations.")); }
  };

  const cancelEvent = async (event: EventRecord) => {
    setBusy(true); setError("");
    try { await eventsService.update(event.id, { status: event.status === "cancelled" ? "published" : "cancelled" }); await load(); }
    catch (reason) { setError(cleanError(reason, "Could not update event.")); }
    finally { setBusy(false); }
  };

  const clearRegistrations = async (id: number) => {
    if (!window.confirm("Clear all registrations for this event?")) return;
    setError("");
    try { await eventsService.clearRegistrations(id); setRegistrations((current) => ({ ...current, [id]: [] })); await load(); }
    catch (reason) { setError(cleanError(reason, "Could not clear registrations.")); }
  };

  return <DashboardLayout role="admin"><div className="mx-auto max-w-5xl space-y-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><CalendarDays className="h-6 w-6 text-primary-700" /> Event Management</h1><p className="mt-1 text-sm text-slate-600">Create and edit events, update status, and review registrants.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{notice}</p>}
    {listUnavailable && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The server is not allowing the event list to load. Successful event changes will still be shown here.</p>}
    <form onSubmit={submitEvent} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="font-semibold text-slate-900 sm:col-span-2">{editingEventId === null ? "Create event" : "Edit event"}</h2>
      <input className={inputClass} placeholder="Event title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <input className={inputClass} placeholder="Location" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
      <textarea className={`${inputClass} sm:col-span-2`} placeholder="Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <label className="text-xs text-slate-600">Starts<input className={`${inputClass} mt-1`} type="datetime-local" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Ends<input className={`${inputClass} mt-1`} type="datetime-local" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></label>
      <label className="text-xs text-slate-600">Registration deadline (optional)<input className={`${inputClass} mt-1`} type="datetime-local" value={form.registration_deadline} onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })} /></label>
      <div className="flex items-end gap-2"><Button type="submit" isLoading={busy}>{editingEventId === null ? "Create event" : "Save changes"}</Button>{editingEventId !== null && <Button type="button" variant="outline" onClick={cancelEdit}>Cancel</Button>}</div>
    </form>
    <div className="space-y-4">{events.map((event) => <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{event.title}</h2><p className="mt-1 text-sm text-slate-600">{event.location} · {new Date(event.start_date).toLocaleString()}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{event.status} · {event.total_interested} registered</span></div>
      <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={() => editEvent(event)}>Edit event</Button><Button variant="outline" onClick={() => void toggleRegistrations(event.id)}><Users className="mr-2 h-4 w-4" />{event.id in registrations ? "Hide registrants" : "View registrants"}</Button><Button variant="outline" onClick={() => void cancelEvent(event)} isLoading={busy}>{event.status === "cancelled" ? "Republish" : "Cancel event"}</Button><Button variant="danger" onClick={() => void clearRegistrations(event.id)}><Trash2 className="mr-2 h-4 w-4" />Clear registrations</Button></div>
      {event.id in registrations && <div className="mt-4 overflow-x-auto border-t pt-4">{registrations[event.id].length ? <table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Phone</th><th className="px-3 py-2">Registered</th></tr></thead><tbody>{registrations[event.id].map((row) => <tr key={row.id} className="border-b last:border-0"><td className="px-3 py-2 font-medium text-slate-800">{row.full_name}</td><td className="px-3 py-2 text-slate-600">{row.email_address}</td><td className="px-3 py-2 text-slate-600">{row.phone_number}</td><td className="px-3 py-2 text-slate-600">{row.registered_at ? new Date(row.registered_at).toLocaleString() : "—"}</td></tr>)}</tbody></table> : <p className="text-sm text-slate-500">No registrations.</p>}</div>}
    </article>)}</div>
  </div></DashboardLayout>;
}
