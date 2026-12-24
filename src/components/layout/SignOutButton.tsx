"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";

type SignOutButtonProps = {
  role: "candidate" | "employer" | "admin";
  collapsed?: boolean;
};

export function SignOutButton({ role, collapsed = false }: SignOutButtonProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error(`Sign-out request failed with status ${response.status}`);
      }

      window.location.replace(`/login?role=${role}`);
    } catch (error) {
      console.error("Failed to sign out.", error);
      setErrorMessage("Could not sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div>
      <Button
        variant="ghost"
        title={collapsed ? "Sign out" : undefined}
        aria-label={collapsed ? "Sign out" : undefined}
        className={`w-full text-accent-700 hover:bg-accent-50 hover:text-accent-800 ${collapsed ? "justify-center px-2" : "justify-start"}`}
        onClick={handleSignOut}
        isLoading={isSigningOut}
      >
        <LogOut className={`h-5 w-5 shrink-0 transition-[margin] duration-500 ease-in-out ${collapsed ? "mr-0" : "mr-3"}`} />
        <span className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ease-in-out ${collapsed ? "max-w-0 opacity-0" : "max-w-20 opacity-100"}`}>Sign out</span>
      </Button>
      {errorMessage && (
        <p role="alert" className="mt-2 px-3 text-xs text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
