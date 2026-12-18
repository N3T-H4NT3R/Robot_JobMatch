"use client";

import { useRef, useState } from "react";
import { AlertTriangle, CircleHelp, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

type DialogOptions = {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  required?: boolean;
};
type DialogState = DialogOptions & { mode: "confirm" | "prompt" };

export function useAppDialog() {
  const [dialogState, setDialogState] = useState<DialogState | null>(null);
  const [inputValue, setInputValue] = useState("");
  const resolveRef = useRef<((value: boolean | string | null) => void) | null>(null);

  const open = (mode: DialogState["mode"], options: DialogOptions) => {
    setInputValue("");
    setDialogState({ ...options, mode });
    return new Promise<boolean | string | null>((resolve) => { resolveRef.current = resolve; });
  };
  const close = (value: boolean | string | null) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setDialogState(null);
  };
  const confirm = async (options: DialogOptions) => (await open("confirm", options)) === true;
  const prompt = async (options: DialogOptions) => {
    const result = await open("prompt", options);
    return typeof result === "string" ? result : null;
  };

  const dialog = dialogState && (
    <div className="app-dialog-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) close(dialogState.mode === "confirm" ? false : null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="app-dialog-title" aria-describedby="app-dialog-description" className="app-dialog-panel w-full max-w-md overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl shadow-slate-950/25">
        <div className="flex items-start gap-4 p-6">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${dialogState.danger ? "bg-red-50 text-red-600" : "bg-primary-50 text-primary-700"}`}>
            {dialogState.danger ? <AlertTriangle className="h-5 w-5" /> : <CircleHelp className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="app-dialog-title" className="text-lg font-semibold text-slate-900">{dialogState.title}</h2>
            <p id="app-dialog-description" className="mt-1 text-sm leading-6 text-slate-600">{dialogState.description}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={() => close(dialogState.mode === "confirm" ? false : null)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>
        {dialogState.mode === "prompt" && <div className="px-6 pb-2"><label className="mb-1.5 block text-sm font-medium text-slate-700">{dialogState.inputLabel}</label><textarea autoFocus rows={3} value={inputValue} onChange={(event) => setInputValue(event.target.value)} placeholder={dialogState.inputPlaceholder} className="w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100" /></div>}
        <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <Button type="button" variant="outline" onClick={() => close(dialogState.mode === "confirm" ? false : null)}>Cancel</Button>
          <Button type="button" variant={dialogState.danger ? "danger" : "primary"} disabled={dialogState.mode === "prompt" && dialogState.required && !inputValue.trim()} onClick={() => close(dialogState.mode === "prompt" ? inputValue : true)}>{dialogState.confirmLabel ?? (dialogState.mode === "prompt" ? "Continue" : "Confirm")}</Button>
        </div>
      </section>
    </div>
  );

  return { confirm, prompt, dialog };
}
