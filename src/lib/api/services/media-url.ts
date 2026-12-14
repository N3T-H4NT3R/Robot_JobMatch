export function resolveMediaUrl(value: string | null | undefined): string {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;

  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    return new URL(value, new URL(apiBaseUrl).origin).toString();
  } catch {
    return value;
  }
}
