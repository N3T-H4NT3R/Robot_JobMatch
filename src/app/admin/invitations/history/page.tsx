"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, History, RefreshCw, UserRound } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { invitationService, InvitationApiError, type Invitation } from "@/lib/api/services/invitation";

function invitationErrorMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : "";
  if (/connection|network|failed to fetch|fetch failed|econn|backend could not be reached|timed out/i.test(message)) {
    return "The invitation service is temporarily unavailable. Please try again.";
  }
  if (error instanceof InvitationApiError && error.status >= 500) {
    return "The invitation service could not complete the request. Please try again.";
  }
  return message || fallback;
}

type InvitationFilter = "all" | "verified" | "unverified" | "sent";

function invitationWasSent(invitation: Invitation) {
  return invitation.is_sent || invitation.is_verified;
}

const FILTERS: { value: InvitationFilter; label: string }[] = [
  { value: "all", label: "All invitations" },
  { value: "verified", label: "Email verified" },
  { value: "unverified", label: "Email unverified" },
  { value: "sent", label: "Sent" },
];

export default function AdminInvitationHistoryPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [filter, setFilter] = useState<InvitationFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const filteredInvitations = invitations.filter((invitation) => {
    if (filter === "verified") return invitation.is_verified;
    if (filter === "unverified") return !invitation.is_verified;
    if (filter === "sent") return invitationWasSent(invitation);
    return true;
  });

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      setInvitations(await invitationService.list());
    } catch (error) {
      setErrorMessage(invitationErrorMessage(error, "Could not load invitation history. Please try again."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sendInvitation = async (invitation: Invitation) => {
    if (typeof invitation.id !== "number") {
      setNotice("");
      setErrorMessage("Cannot send this invitation because the API response is missing its ID. The backend must include an invitation ID before it can be sent or resent.");
      return;
    }
    const id = invitation.id;
    setBusyId(id);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await invitationService.updateSendingState(id, true);
      setNotice(result.message);
      await refresh();
    } catch (error) {
      setErrorMessage(invitationErrorMessage(error, "Could not send the invitation. Please try again."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/admin/invitations" className="inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:underline">
              <ArrowLeft className="h-4 w-4" /> Candidate invitations
            </Link>
            <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold text-slate-900">
              <History className="h-6 w-6 text-primary-700" /> Invitation history
            </h1>
            <p className="mt-2 text-sm text-slate-600">Filter invitations by email verification and sending status.</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="gap-2" isLoading={isLoading} onClick={refresh}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </header>

        {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errorMessage}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><UserRound className="h-5 w-5" /></span>
            <div>
              <h2 className="font-semibold text-slate-900">Candidate invitations</h2>
              <p className="text-sm text-slate-500">{filteredInvitations.length} {filteredInvitations.length === 1 ? "invitation" : "invitations"}</p>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Filter invitations">
            {FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`invitation-filter-${value}`}
                aria-controls="invitation-history-panel"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${filter === value ? "border-primary-600 text-primary-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id="invitation-history-panel" aria-labelledby={`invitation-filter-${filter}`}>
            {isLoading ? (
              <p role="status" className="py-12 text-center text-sm text-slate-500">Loading invitations...</p>
            ) : filteredInvitations.length ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Email verified</th>
                      <th className="px-4 py-3">Invitation sent</th>
                      <th className="px-4 py-3">Expires</th>
                      <th className="sticky right-0 z-10 min-w-28 bg-slate-50 px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvitations.map((invitation) => {
                      const wasSent = invitationWasSent(invitation);

                      return (
                        <tr key={invitation.id ?? invitation.email_address}>
                          <td className="px-4 py-3 font-medium text-slate-900">{invitation.full_name}</td>
                          <td className="px-4 py-3">{invitation.email_address}</td>
                          <td className="px-4 py-3">{invitation.is_verified ? "Verified" : "Unverified"}</td>
                          <td className="px-4 py-3">{wasSent ? "Sent" : "Not sent"}</td>
                          <td className="px-4 py-3">{invitation.expires_date ? new Date(invitation.expires_date).toLocaleString() : "—"}</td>
                          <td className="sticky right-0 z-10 bg-white px-4 py-3 shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.45)]">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="min-w-24 text-accent-700 hover:bg-accent-50 hover:text-accent-800"
                              isLoading={busyId === invitation.id}
                              disabled={busyId !== null}
                              title={typeof invitation.id !== "number" ? "The invitation API did not provide an identifier." : undefined}
                              onClick={() => void sendInvitation(invitation)}
                            >
                              {invitation.is_verified ? "Resend" : "Send"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 py-14 text-center">
                <UserRound className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm text-slate-600">No invitations match this filter.</p>
              </div>
            )}
          </div>

        </section>
      </div>
    </DashboardLayout>
  );
}
