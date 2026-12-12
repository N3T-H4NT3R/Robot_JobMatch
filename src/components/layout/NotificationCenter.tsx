"use client";

import { useState, useEffect, useRef } from "react";
import { AlertTriangle, Bell, CheckCircle2, Info, RefreshCw, XCircle } from "lucide-react";
import { notificationService, type AppNotification, type LocalNotification } from "@/lib/api/services/notification";

interface NotificationCenterProps {
  role: "candidate" | "employer" | "admin";
}

export function NotificationCenter({ role }: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [localNotifications, setLocalNotifications] = useState<LocalNotification[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let requestInFlight = false;
    const fetchNotifications = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        const data = await notificationService.getNotifications();
        if (active) {
          setNotifications(data);
          setErrorMessage("");
        }
      } catch (error) {
        if (active) setErrorMessage(error instanceof Error ? error.message : "Could not load notifications.");
      } finally {
        requestInFlight = false;
        if (active) setIsLoading(false);
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void fetchNotifications();
    };
    const receiveLocalNotification = (event: Event) => {
      const notification = (event as CustomEvent<LocalNotification>).detail;
      if (notification?.targetRole === role) {
        setLocalNotifications((current) => [notification, ...current.filter((item) => item.id !== notification.id)]);
      }
    };

    void fetchNotifications();
    const intervalId = window.setInterval(refreshWhenVisible, 15_000);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("rohobot-notification", receiveLocalNotification);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("rohobot-notification", receiveLocalNotification);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [role]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const allNotifications: AppNotification[] = [...localNotifications, ...notifications];
  const unreadCount = allNotifications.filter((notification) => !notification.isRead).length;

  const handleMarkAsRead = async (id: string) => {
    setIsUpdating(true);
    setErrorMessage("");
    try {
      if (id.startsWith("local-")) {
        setLocalNotifications((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item));
      } else {
        await notificationService.markAsRead(id);
        setNotifications((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item));
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not mark notification as read.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMarkAllAsRead = async () => {
    setIsUpdating(true);
    setErrorMessage("");
    try {
      await notificationService.markAllAsRead();
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setLocalNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not mark notifications as read.");
    } finally {
      setIsUpdating(false);
    }
  };

  const getIcon = (type: AppNotification["type"]) => {
    switch (type) {
      case "success": return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
      case "warning": return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case "error": return <XCircle className="h-5 w-5 text-red-500" />;
      default: return <Info className="h-5 w-5 text-primary-600" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="relative p-2 text-slate-400 transition-colors hover:text-slate-600"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-red-500 px-0.5 text-[10px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      {isOpen && (
        <section aria-label="Notifications" className="absolute right-0 z-50 mt-2 w-80 animate-in fade-in slide-in-from-top-2 rounded-xl border border-slate-200 bg-white shadow-lg duration-200 sm:w-96">
          <header className="flex items-center justify-between border-b border-slate-100 p-4">
            <div><h2 className="font-semibold text-slate-900">Notifications</h2><p className="text-xs text-slate-500">Updates every 15 seconds while this page is open.</p></div>
            {unreadCount > 0 && <button type="button" disabled={isUpdating} onClick={() => void handleMarkAllAsRead()} className="text-xs font-medium text-primary-600 hover:text-primary-700 disabled:opacity-50">Mark all as read</button>}
          </header>
          {errorMessage && <p role="alert" className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-800">{errorMessage}</p>}
          <div className="max-h-[400px] overflow-y-auto">
            {isLoading ? <p role="status" className="p-6 text-center text-sm text-slate-500">Loading notifications...</p> : allNotifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : allNotifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                disabled={isUpdating || notification.isRead}
                onClick={() => void handleMarkAsRead(notification.id)}
                className={`flex w-full cursor-pointer gap-3 border-b border-slate-50 p-4 text-left transition-colors hover:bg-slate-50 disabled:cursor-default ${!notification.isRead ? "bg-primary-50/30" : ""}`}
              >
                <span className="mt-0.5 shrink-0">{getIcon(notification.type)}</span>
                <span className="flex-1">
                  <span className={`block text-sm ${!notification.isRead ? "font-semibold text-slate-900" : "font-medium text-slate-700"}`}>{notification.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">{notification.message}</span>
                  <span className="mt-2 block text-[10px] text-slate-400">{notification.timestamp}</span>
                </span>
                {!notification.isRead && <span aria-label="Unread" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary-500" />}
              </button>
            ))}
          </div>
          <footer className="flex items-center justify-center gap-2 rounded-b-xl border-t border-slate-100 bg-slate-50 p-3 text-xs text-slate-500">
            <RefreshCw className="h-3 w-3" /> Automatically refreshed
          </footer>
        </section>
      )}
    </div>
  );
}
