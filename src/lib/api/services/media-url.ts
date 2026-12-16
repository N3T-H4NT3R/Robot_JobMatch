export function resolveMediaUrl(value: string | null | undefined): string {
  const mediaPath = value?.trim();
  if (!mediaPath) return "";
  if (/^https?:\/\//i.test(mediaPath)) return mediaPath;

  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    const origin = new URL(apiBaseUrl).origin;
    const normalizedPath = `/${mediaPath.replace(/^\/+/, "")}`;
    const backendMediaPath = normalizedPath === "/media" || normalizedPath.startsWith("/media/")
      ? normalizedPath
      : `/media${normalizedPath}`;
    return new URL(backendMediaPath, origin).toString();
  } catch {
    return mediaPath;
  }
}
