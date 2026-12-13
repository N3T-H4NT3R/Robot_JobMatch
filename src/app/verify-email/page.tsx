import { VerifyEmailClient } from "./verify-email-client";
import { VerifyInvitationEmail } from "@/components/invitations/VerifyInvitationEmail";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; email?: string; token?: string }>;
}) {
  const { role, email, token } = await searchParams;
  if (token) return <VerifyInvitationEmail initialToken={token} />;
  const accountRole = role === "employer" ? "employer" : "candidate";
  return <VerifyEmailClient role={accountRole} email={email ?? ""} />;
}
