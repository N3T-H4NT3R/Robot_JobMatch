import { BackendApiError, backendApiList, backendApiRequest, jsonBody } from "./backend-request";

export interface EventRecord {
  id: number;
  title: string;
  description: string;
  location: string;
  start_date: string;
  end_date: string;
  registration_deadline: string | null;
  status: "published" | "cancelled" | "completed";
  is_interested?: boolean;
  total_interested: number;
  created_at: string;
  updated_at?: string;
}

export interface EventRegistration {
  id: number;
  event: number;
  professional: number;
  full_name: string;
  phone_number: string;
  email_address: string;
  registered_at: string;
}

interface EventListPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: EventRecord[];
}

export type EventInput = Pick<EventRecord, "title" | "description" | "location" | "start_date" | "end_date"> & {
  registration_deadline?: string | null;
  status?: EventRecord["status"];
};

// The app proxy forwards this to BACKEND_API_URL + "/events/" (the documented /api/v1/events/ endpoint).
const root = "/api/events";
const idPath = (id: number | string) => encodeURIComponent(String(id));

async function listAllEvents() {
  const events: EventRecord[] = [];
  const visited = new Set<string>();
  let path = `${root}/`;

  while (path && !visited.has(path)) {
    visited.add(path);
    const payload = await backendApiRequest<EventRecord[] | EventListPage>(path, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (Array.isArray(payload)) {
      events.push(...payload);
      break;
    }

    events.push(...(payload.results ?? []));
    if (!payload.next) break;
    const nextUrl = new URL(payload.next, "https://pagination.invalid");
    path = `${root}/${nextUrl.search}`;
  }

  return events;
}

async function listAdminEventsById() {
  const events: EventRecord[] = [];
  let consecutiveMissing = 0;

  for (let id = 1; id <= 100 && consecutiveMissing < 5; id += 1) {
    try {
      events.push(await backendApiRequest<EventRecord>(`${root}/admin/${id}/`));
      consecutiveMissing = 0;
    } catch (error) {
      if (error instanceof BackendApiError && error.status === 404) {
        consecutiveMissing += 1;
        continue;
      }
      throw error;
    }
  }

  return events.sort((left, right) => right.id - left.id);
}

export const eventsService = {
  list: listAllEvents,
  get: (id: number | string) => backendApiRequest<EventRecord>(`${root}/${idPath(id)}/`),
  expressInterest: (id: number | string) => backendApiRequest<{ detail: string; is_interested: boolean }>(`${root}/${idPath(id)}/interest/`, { method: "POST" }),
  removeInterest: (id: number | string) => backendApiRequest<{ detail: string; is_interested: boolean }>(`${root}/${idPath(id)}/interest/`, { method: "DELETE" }),
  adminList: async () => {
    try {
      return backendApiList(await backendApiRequest<EventRecord[] | { results?: EventRecord[] }>(`${root}/admin/`));
    } catch (error) {
      if (error instanceof BackendApiError && error.status === 405) {
        return listAdminEventsById();
      }
      throw error;
    }
  },
  create: (input: EventInput) => backendApiRequest<EventRecord>(`${root}/admin/`, { method: "POST", ...jsonBody(input) }),
  adminGet: (id: number | string) => backendApiRequest<EventRecord>(`${root}/admin/${idPath(id)}/`),
  update: (id: number | string, input: Partial<EventInput>) => backendApiRequest<EventRecord>(`${root}/admin/${idPath(id)}/`, { method: "PATCH", ...jsonBody(input) }),
  registrations: async (eventId: number | string) => backendApiList(await backendApiRequest<EventRegistration[] | { results?: EventRegistration[] }>(`${root}/admin/${idPath(eventId)}/registrations/`)),
  clearRegistrations: (eventId: number | string) => backendApiRequest<{ detail: string; deleted_count: number }>(`${root}/admin/${idPath(eventId)}/registrations/clear/`, { method: "DELETE" }),
};
