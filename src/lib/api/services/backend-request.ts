export class BackendApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "BackendApiError";
  }
}

function validationMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const fields = Object.entries(payload as Record<string, unknown>)
    .flatMap(([field, value]) => {
      if (field === "detail" || field === "message" || field === "error") return [];
      const messages = Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : typeof value === "string" ? [value] : [];
      return messages.map((message) => `${field.replaceAll("_", " ")}: ${message}`);
    });
  return fields.length ? fields.join(" ") : null;
}

export async function backendApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...init, cache: "no-store" });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }

  if (!response.ok) {
    const data = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const message = [data.error, data.detail, data.message]
      .find((value): value is string => typeof value === "string" && value.length > 0)
      ?? validationMessage(payload)
      ?? (typeof payload === "string" && payload ? payload : "The request could not be completed. Please check the information and try again.");
    // Django exception class names can leak through DEBUG/error handlers in a
    // production response. They are not useful to the user and often indicate
    // an unhandled server error rather than invalid form input.
    const isServerException = response.status >= 500 || /^(AttributeError|IntegrityError|DoesNotExist|TypeError|KeyError|NameError|ValueError)(\b|:)/i.test(message.trim());
    const safeMessage = isServerException
      ? "The request could not be completed. Please try again. If the problem continues, contact support."
      : /method\s+["']?GET["']?\s+not allowed/i.test(message)
      ? "This information is unavailable right now. Please try again."
      : /^Request failed \(\d+\)\.?$/.test(message)
        ? "The request could not be completed. Please check the information and try again."
        : /user is inactive/i.test(message)
          ? "Your account is inactive. Please contact admin."
        : message;
    if (/user is inactive/i.test(message) && typeof window !== "undefined") {
      try { window.sessionStorage.setItem("rohobot:inactive-account", "true"); } catch { /* The event still shows the notice when storage is unavailable. */ }
      window.dispatchEvent(new Event("rohobot:inactive-account"));
    }
    throw new BackendApiError(response.status, safeMessage, payload);
  }
  return payload as T;
}

export function backendApiList<T>(payload: T[] | { results?: T[] }): T[] {
  return Array.isArray(payload) ? payload : payload.results ?? [];
}

export function jsonBody(data: unknown): RequestInit {
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}
