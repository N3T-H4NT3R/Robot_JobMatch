"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";

const NOTICE_EVENT = "rohobot:inactive-account";

export function InactiveAccountNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const showNotice = () => setVisible(true);
    window.addEventListener(NOTICE_EVENT, showNotice);
    try {
      if (window.sessionStorage.getItem("rohobot:inactive-account") === "true") setVisible(true);
    } catch { /* Storage can be unavailable in restricted browser contexts. */ }
    return () => window.removeEventListener(NOTICE_EVENT, showNotice);
  }, []);

  if (!visible) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed right-3 top-[4.75rem] z-[60] grid w-[calc(100vw-1.5rem)] max-w-sm grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-orange-200 bg-white/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur sm:right-5 sm:top-20"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
        <AlertCircle className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">Account notice</p>
        <p className="text-sm font-semibold text-slate-900">Your account is inactive. Please contact admin.</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss account notice"
        onClick={() => {
          setVisible(false);
          try { window.sessionStorage.removeItem("rohobot:inactive-account"); } catch { /* Dismissal remains effective for this render. */ }
        }}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}
