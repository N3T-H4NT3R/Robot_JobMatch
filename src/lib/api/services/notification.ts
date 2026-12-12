export type NotificationType = "info" | "success" | "warning" | "error";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  type: NotificationType;
}

export type LocalNotification = AppNotification & { targetRole: "candidate" | "employer" | "admin" };

type BackendNotification = {
  id: number;
  title: string;
  message: string;
  notification_type: "general" | "feedback" | "payment" | "document" | "organization" | "professional" | "subscription" | "application" | "system";
  is_read: boolean;
  created_at: string;
};

function displayType(type: BackendNotification["notification_type"]): NotificationType {
  if (type === "payment" || type === "subscription") return "success";
  if (type === "document" || type === "organization") return "warning";
  return "info";
}

async function request<T>(path: string, method = "GET"): Promise<T> {
  const response = await fetch(`/api/notifications/${path}`, { method, cache: "no-store" });
  const text = await response.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error
      : "Could not load notifications.";
    throw new Error(message);
  }
  return data as T;
}

export const notificationService = {
  getNotifications: async (): Promise<AppNotification[]> => {
    const rows = await request<BackendNotification[]>("");
    return rows.map((item) => ({
      id: String(item.id),
      title: item.title,
      message: item.message,
      timestamp: new Date(item.created_at).toLocaleString(),
      isRead: item.is_read,
      type: displayType(item.notification_type),
    }));
  },
  markAsRead: async (id: string): Promise<void> => {
    if (!/^\d+$/.test(id)) throw new Error("This notification has an invalid ID.");
    await request<unknown>(`${encodeURIComponent(id)}/mark-read/`, "PATCH");
  },
  markAllAsRead: async (): Promise<void> => {
    await request<unknown>("mark-all-read/", "PATCH");
  },
  pushNotification: (title: string, message: string, type: NotificationType, targetRole: LocalNotification["targetRole"]): LocalNotification => {
    const notification: LocalNotification = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      message,
      timestamp: "Just now",
      isRead: false,
      type,
      targetRole,
    };
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent<LocalNotification>("rohobot-notification", { detail: notification }));
    }
    return notification;
  },
};
