"use client";

import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { declineMonitoringService, FlaggedCandidate } from "@/lib/api/services/decline-monitoring";
import { BackendApiError } from "@/lib/api/services/backend-request";
import { AlertTriangle, ShieldCheck, FileText, ChevronDown } from "lucide-react";
import { toast } from "react-toastify";

export default function AdminDeclineMonitoringPage() {
  const [records, setRecords] = useState<FlaggedCandidate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [visibleHistoryCounts, setVisibleHistoryCounts] = useState<Record<number, number>>({});
  
  // Admin Action State
  const [actionModalId, setActionModalId] = useState<number | null>(null);
  const [confirmationName, setConfirmationName] = useState("");
  const [isClearingFlag, setIsClearingFlag] = useState(false);
  const candidateToClear = records.find((candidate) => candidate.id === actionModalId) ?? null;

  const fetchRecords = async () => {
    setIsLoading(true);
    setError("");
    try {
      setRecords(await declineMonitoringService.getDeclineRecords());
    } catch (reason) {
      if (reason instanceof BackendApiError && reason.status === 403) {
        setRecords([]);
        return;
      }
      const message = reason instanceof Error ? reason.message : "Could not load decline records.";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    declineMonitoringService.getDeclineRecords().then((data) => {
      if (!active) return;
      setRecords(data);
    }).catch((error: unknown) => {
      if (!active) return;
      if (error instanceof BackendApiError && error.status === 403) {
        setRecords([]);
        return;
      }
      const message = error instanceof Error ? error.message : "Could not load decline records.";
      setError(message);
      setIsLoading(false);
    }).finally(() => { if (active) setIsLoading(false); });

    return () => {
      active = false;
    };
  }, []);

  const handleAction = async () => {
    if (!candidateToClear || confirmationName.trim() !== candidateToClear.name) return;
    setIsClearingFlag(true);
    try {
      await declineMonitoringService.clearFlag(candidateToClear.id);
      toast.success(`Rejection count reset for ${candidateToClear.name}.`);
      setActionModalId(null);
      setConfirmationName("");
      await fetchRecords();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not reset rejection count.";
      setError(message);
      toast.error(message);
    } finally {
      setIsClearingFlag(false);
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="max-w-5xl mx-auto space-y-6">
        
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-red-500" /> Decline Monitoring
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Review candidates who have exceeded the decline threshold. <span className="font-medium text-slate-700">Note: Flags indicate review, not automatic disqualification.</span>
          </p>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {isLoading ? (
          <div className="text-center py-12 text-slate-500">Loading records...</div>
        ) : (
          <div className="space-y-4">
            {records.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No professional rejection records found.</p>}
            {records.map((candidate) => (
              <div 
                key={candidate.id} 
                className={`bg-white border rounded-xl shadow-sm overflow-hidden transition-all ${
                  candidate.flagStatus === "Flagged" ? "border-red-300 ring-1 ring-red-100" : "border-slate-200"
                }`}
              >
                {/* Summary Row */}
                <div className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <div
                      role="img"
                      aria-label={`${candidate.name} profile photo`}
                      style={candidate.photo ? { backgroundImage: `url("${candidate.photo}")` } : undefined}
                      className={`w-10 h-10 rounded-full bg-cover bg-center flex items-center justify-center font-bold text-sm ${
                      candidate.flagStatus === "Flagged" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"
                    }`}>
                      {!candidate.photo && candidate.name.split(" ").map(n => n[0]).join("")}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        {candidate.name}
                        {candidate.flagStatus === "Flagged" && (
                          <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                            Flagged
                          </span>
                        )}
                      </h3>
                      <p className="text-sm text-slate-500">Rejection Count: {candidate.declineCount}</p>
                    </div>
                  </div>
                  
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setExpandedId(expandedId === candidate.id ? null : candidate.id)}
                    className="gap-2 text-slate-600"
                  >
                    View History <ChevronDown className={`w-4 h-4 transition-transform ${expandedId === candidate.id ? "rotate-180" : ""}`} />
                  </Button>
                </div>

                {/* Expanded History */}
                {expandedId === candidate.id && (
                  <div className="border-t border-slate-100 bg-slate-50 p-5 space-y-4 animate-in slide-in-from-top-2">
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                      <FileText className="w-4 h-4" /> Decline History
                    </h4>
                    <div className="space-y-3">
                      {candidate.declineHistory.slice(0, visibleHistoryCounts[candidate.id] ?? 4).map((history, i) => (
                        <div key={i} className="flex justify-between items-start bg-white p-3 rounded-lg border border-slate-200 text-sm">
                          <div>
                            <p className="font-medium capitalize text-slate-900">{history.employer} · {history.requestType}</p>
                            <p className="mt-1 text-slate-600">{history.reason}</p>
                          </div>
                          <span className="text-xs text-slate-400">{history.date}</span>
                        </div>
                      ))}
                    </div>
                    {(visibleHistoryCounts[candidate.id] ?? 4) < candidate.declineHistory.length && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setVisibleHistoryCounts((current) => ({
                          ...current,
                          [candidate.id]: (current[candidate.id] ?? 4) + 4,
                        }))}
                      >
                        See more
                      </Button>
                    )}

                    {/* Admin Actions */}
                    {candidate.flagStatus === "Flagged" && (
                      <div className="flex gap-2 pt-2">
                        <Button 
                          size="sm" 
                          className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => { setActionModalId(candidate.id); setConfirmationName(""); }}
                        >
                          <ShieldCheck className="w-4 h-4 mr-1" /> Clear Flag
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin Action Modal */}
      {actionModalId && candidateToClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                Clear Candidate Flag
              </h2>
              <p className="text-sm text-slate-500 mt-1">This resets the candidate&apos;s rejection count. Confirm the candidate&apos;s identity before continuing.</p>
            </div>
            <div className="p-6">
              <label className="block text-sm font-medium text-slate-700">Type <span className="font-bold">{candidateToClear.name}</span> to confirm<input type="text" autoComplete="off" value={confirmationName} onChange={(event) => setConfirmationName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-primary-500" /></label>
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
              <Button variant="outline" disabled={isClearingFlag} onClick={() => { setActionModalId(null); setConfirmationName(""); }}>Cancel</Button>
              <Button 
                onClick={handleAction} 
                disabled={confirmationName.trim() !== candidateToClear.name || isClearingFlag}
                variant="primary"
                isLoading={isClearingFlag}
              >
                Clear Flag
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
