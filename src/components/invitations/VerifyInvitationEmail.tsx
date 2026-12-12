"use client";

import { useEffect, useRef, useState } from "react";
import { invitationService } from "@/lib/api/services/invitation";

export function VerifyInvitationEmail({ initialToken = "" }: { initialToken?: string }) {
  const token = initialToken.trim();
  const requestedToken = useRef("");
  const [errorMessage, setErrorMessage] = useState(
    token ? "" : "This verification link is missing its token.",
  );

  useEffect(() => {
    if (!token || requestedToken.current === token) return;
    requestedToken.current = token;

    void invitationService.verifyEmail(token).catch((error: unknown) => {
      setErrorMessage(error instanceof Error ? error.message : "Could not verify the invitation email.");
    });
  }, [token]);

  if (!errorMessage) return null;

  return <main className="p-6 text-center text-sm text-red-700" role="alert">{errorMessage}</main>;
}
