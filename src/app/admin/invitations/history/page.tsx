"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, History, RefreshCw, Trash2, UserRound } from "lucide-react";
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

type InvitationFilter = "verified" | "unverified" | "sent";

function invitationWasSent(invitation: Invitation) {
  return invitation.is_sent;
}

const FILTERS: { value: InvitationFilter; label: string }[] = [
  { value: "verified", label: "Email verified" },
  { value: "unverified", label: "Email unverified" },
  { value: "sent", label: "Sent" },
];

export default function AdminInvitationHistoryPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [filter, setFilter] = useState<InvitationFilter>("verified");
  const [isLoading, setIsLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<{ id: number; action: "send" | "delete" } | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Invitation | null>(null);
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");

  const filteredInvitations = invitations.filter((invitation) => {
    if (filter === "verified") return invitation.is_verified;
    if (filter === "unverified") return !invitation.is_verified;
    if (filter === "sent") return invitationWasSent(invitation);
    return false;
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
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const sendInvitation = async (invitation: Invitation) => {
    if (typeof invitation.id !== "number") {
      setNotice("");
      setErrorMessage("Cannot send this invitation because the API response is missing its ID. The backend must include an invitation ID before it can be sent or resent.");
      return;
    }
    const id = invitation.id;
    setBusyAction({ id, action: "send" });
    setErrorMessage("");
    setNotice("");
    try {
      const result = await invitationService.updateSendingState(id, true);
      setNotice(result.message);
      await refresh();
    } catch (error) {
      setErrorMessage(
        invitationErrorMessage(
          error,
          "The invitation could not be sent because the server request failed. Please try again.",
        ),
      );
    } finally {
      setBusyAction(null);
    }
  };

  const requestDelete = (invitation: Invitation) => {
    setDeleteConfirmationName("");
    setDeleteTarget(invitation);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmationName !== deleteTarget.full_name) {
      setNotice("");
      setErrorMessage("Deletion cancelled: the full name did not match.");
      return;
    }
    const invitation = deleteTarget;
    if (typeof invitation.id !== "number") {
      setNotice("");
      setErrorMessage("Cannot delete this invitation because the API response is missing its ID.");
      return;
    }
    const id = invitation.id;
    setDeleteTarget(null);
    setDeleteConfirmationName("");
    setBusyAction({ id, action: "delete" });
    setErrorMessage("");
    setNotice("");
    try {
      const result = await invitationService.delete(id);
      setInvitations((items) => items.filter((item) => item.id !== id));
      setNotice(result.message);
    } catch (error) {
      setErrorMessage(invitationErrorMessage(error, "Could not delete the invitation. Please try again."));
    } finally {
      setBusyAction(null);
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
                className={`cursor-pointer whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-all active:scale-[0.98] ${filter === value ? "border-primary-600 text-primary-800" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"}`}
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
                      const invitationId = invitation.id;
                      const isSending = busyAction?.id === invitationId && busyAction?.action === "send";
                      const isDeleting = busyAction?.id === invitationId && busyAction?.action === "delete";
                      const isBusy = busyAction !== null;

                      return (
                        <tr key={invitationId ?? invitation.email_address}>
                          <td className="px-4 py-3 font-medium text-slate-900">{invitation.full_name}</td>
                          <td className="px-4 py-3">{invitation.email_address}</td>
                          <td className="px-4 py-3">{invitation.is_verified ? "Verified" : "Unverified"}</td>
                          <td className="px-4 py-3">{wasSent ? "Sent" : "Not sent"}</td>
                          <td className="px-4 py-3">{invitation.expires_date ? new Date(invitation.expires_date).toLocaleString() : "—"}</td>
                          <td className="sticky right-0 z-10 bg-white px-4 py-3 shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.45)]">
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                className="min-w-24"
                                isLoading={isSending}
                                disabled={isBusy || !invitation.is_verified}
                                title={!invitation.is_verified ? "The invitation email must be verified before it can be sent." : undefined}
                                onClick={() => void sendInvitation(invitation)}
                              >
                                {wasSent ? "Resend" : "Send"}
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                className="gap-1.5"
                                isLoading={isDeleting}
                                disabled={isBusy || wasSent}
                                title={wasSent ? "Sent invitations cannot be deleted." : undefined}
                                onClick={() => requestDelete(invitation)}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </Button>
                            </div>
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

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeleteTarget(null);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="delete-invitation-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="delete-invitation-title" className="text-xl font-bold text-slate-900">Delete invitation</h2>
            <p className="mt-2 text-sm text-slate-600">
              This action cannot be undone. Type <strong>{deleteTarget.full_name}</strong> to confirm.
            </p>
            <label className="mt-5 block text-sm font-semibold text-slate-700">
              Full name
              <input
                autoFocus
                value={deleteConfirmationName}
                onChange={(event) => setDeleteConfirmationName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void confirmDelete();
                }}
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                placeholder={deleteTarget.full_name}
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleteConfirmationName !== deleteTarget.full_name}
                onClick={() => void confirmDelete()}
              >
                Delete invitation
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
