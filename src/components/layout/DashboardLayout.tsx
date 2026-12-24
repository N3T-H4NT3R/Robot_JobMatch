"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  ChevronRight,
  X,
  User,
  LayoutDashboard,
  FileText,
  Calendar,
  Search,
  Bookmark,
  ShieldCheck,
  CreditCard,
  History,
  AlertTriangle,
  Briefcase,
  TrendingUp,
  MessageSquareText,
  Building2,
  UserPlus,
  Bot,
} from "lucide-react";
import { NotificationCenter } from "./NotificationCenter";
import { EmployerUsageNotices } from "./EmployerUsageNotices";
import { SignOutButton } from "./SignOutButton";
import { getAccountImage, type AccountImageRole } from "@/lib/api/services/account-image";

interface DashboardLayoutProps {
  children: React.ReactNode;
  role: "candidate" | "employer" | "admin";
}

export function DashboardLayout({ children, role }: DashboardLayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(80);
  const [isSessionVerified, setIsSessionVerified] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [accountImageUrl, setAccountImageUrl] = useState("");
  const pathname = usePathname();

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (!response.ok) throw new Error("Session is not active.");
        const result = (await response.json()) as { account?: { role?: string; name?: string; email?: string } };
        if (!result.account || result.account.role !== role) {
          window.location.replace(`/login?role=${role}`);
          return;
        }
        if (active) {
          setAccountName(result.account.name?.trim() || result.account.email?.trim() || "");
          setIsSessionVerified(true);
        }
      } catch {
        if (active) window.location.replace(`/login?role=${role}`);
      }
    };

    const updateAccountName = (event: Event) => {
      const detail = (event as CustomEvent<{ first_name?: string; middle_name?: string; last_name?: string; imageUrl?: string }>).detail;
      const name = [detail.first_name, detail.middle_name, detail.last_name].filter(Boolean).join(" ").trim();
      if (active && name) setAccountName(name);
      if (active && detail.imageUrl) setAccountImageUrl(detail.imageUrl);
    };

    window.addEventListener("rohobot:profile-updated", updateAccountName);
    void verifySession();
    return () => {
      active = false;
      window.removeEventListener("rohobot:profile-updated", updateAccountName);
    };
  }, [role]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isSessionVerified || role === "admin") return;
    let active = true;
    void getAccountImage(role as AccountImageRole)
      .then((url) => { if (active) setAccountImageUrl(url); })
      .catch((error: unknown) => { console.error("Could not load account image.", error); });
    return () => { active = false; };
  }, [isSessionVerified, role]);

  const navItems = {
    candidate: [
      { name: "Overview", href: "/candidate", icon: LayoutDashboard },
      { name: "My Profile", href: "/candidate/profile", icon: User },
      { name: "Interviews", href: "/candidate/interviews", icon: Calendar },
      { name: "My Placements", href: "/candidate/placements", icon: Briefcase },
      { name: "Requests", href: "/candidate/applications", icon: Briefcase },
      { name: "Events", href: "/candidate/events", icon: Calendar },
      { name: "Feedback", href: "/candidate/feedback", icon: MessageSquareText },
    ],
    employer: [
      { name: "Overview", href: "/employer", icon: LayoutDashboard },
      { name: "Search Talent", href: "/employer/search", icon: Search },
      { name: "Saved Talent", href: "/employer/saved", icon: Bookmark },
      { name: "Organization", href: "/employer/profile", icon: Building2 },
      { name: "Organization documents", href: "/employer/profile/documents", icon: FileText },
      { name: "Placements", href: "/employer/placements", icon: Briefcase },
      { name: "Recruitment requests", href: "/employer/applications", icon: Briefcase },
      { name: "Interviews", href: "/employer/interviews", icon: Calendar },
      { name: "Subscription", href: "/employer/subscription", icon: FileText },
      { name: "Subscription usage", href: "/employer/subscription-usage", icon: FileText },
      { name: "Feedback", href: "/employer/feedback", icon: MessageSquareText },
    ],
    admin: [
      { name: "Overview", href: "/admin", icon: LayoutDashboard },
      { name: "Candidate Invitations", href: "/admin/invitations", icon: UserPlus },
      { name: "Invitation History", href: "/admin/invitations/history", icon: History },
      { name: "Candidate Review", href: "/admin/verifications", icon: ShieldCheck },
      { name: "Organization Review", href: "/admin/organizations", icon: Building2 },
      { name: "Decline Monitoring", href: "/admin/decline-monitoring", icon: AlertTriangle },
      { name: "Confidential Feedback", href: "/admin/feedback", icon: MessageSquareText },
      { name: "Events", href: "/admin/events", icon: Calendar },
      { name: "Recruitment controls", href: "/admin/recruitment", icon: Briefcase },
      { name: "Rohobot Assistant", href: "/admin/assistant", icon: Bot },
      { name: "Finance & Payments", href: "/admin/finance", icon: CreditCard },
      { name: "Placement Funnel", href: "/admin/placements", icon: TrendingUp },
    ],
  };

  const currentNav = navItems[role] || [];
  const overviewHref = currentNav[0]?.href ?? "/";
  const activeNavHref = currentNav
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .reduce((activeHref, item) => item.href.length > activeHref.length ? item.href : activeHref, "");
  const roleTitle = {
    candidate: "Professional",
    employer: "Employer",
    admin: "Rohobot Admin",
  }[role];
  const displayName = accountName || roleTitle;
  const accountInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "RH";
  const accountHref = role === "candidate" ? "/candidate/settings" : role === "employer" ? "/employer/settings" : "/admin/settings";
  const accountDestination = "Account settings";
  const isSidebarCollapsed = sidebarWidth <= 112;
  if (!isSessionVerified) {
    return <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)]"><p role="status" className="text-sm text-slate-600">Checking your session...</p></main>;
  }

  return (
    <div className="relative min-h-screen flex bg-[var(--color-background)]">
      <div className="brand-ribbon fixed inset-x-0 top-0 z-30 h-1" aria-hidden="true" />
      {/* Desktop Sidebar */}
      <aside style={{ width: `${sidebarWidth}px` }} className="fixed left-0 top-1 z-20 hidden h-[calc(100dvh-0.25rem)] flex-col border-r border-slate-200 bg-white transition-[width] duration-500 ease-in-out motion-reduce:transition-none md:flex">
        <div className={`h-16 flex items-center border-b border-slate-100 transition-[padding] duration-500 ease-in-out ${isSidebarCollapsed ? "justify-center px-2" : "px-6"}`}>
          <Link
            href={overviewHref}
            aria-label={`Rohobot ${roleTitle} overview`}
            className={`flex items-center gap-2 overflow-hidden text-xl font-bold text-primary-700 ${isSidebarCollapsed ? "justify-center" : ""}`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-600 text-sm font-bold text-white shadow-sm">
              RH
            </span>
            <span className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] duration-500 ease-in-out ${isSidebarCollapsed ? "max-w-0 -translate-x-2 opacity-0" : "max-w-28 translate-x-0 opacity-100"}`}>Rohobot</span>
          </Link>
        </div>
        <nav className={`flex-1 space-y-1 overflow-y-auto transition-[padding] duration-500 ease-in-out ${isSidebarCollapsed ? "p-3" : "p-4"}`}>
          <div className={`mb-4 overflow-hidden px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 transition-[height,opacity] duration-300 ease-in-out ${isSidebarCollapsed ? "h-0 opacity-0" : "h-4 opacity-100"}`}>
            {roleTitle} portal
          </div>
          {currentNav.map((item) => {
            const isActive = item.href === activeNavHref;
            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                title={isSidebarCollapsed ? item.name : undefined}
                className={`flex items-center rounded-lg py-2.5 text-sm font-medium transition-[gap,padding,background-color,color] duration-500 ease-in-out ${isSidebarCollapsed ? "justify-center px-2" : "gap-3 px-3"} ${
                  isActive
                    ? "bg-primary-50 text-primary-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <item.icon
                  className={`w-5 h-5 ${isActive ? "text-primary-600" : "text-slate-400"}`}
                />
                <span className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-400 ease-in-out ${isSidebarCollapsed ? "max-w-0 opacity-0" : "max-w-52 opacity-100"}`}>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        <div className={`border-t border-slate-100 transition-[padding] duration-500 ease-in-out ${isSidebarCollapsed ? "p-3" : "p-4"}`}>
          <SignOutButton role={role} collapsed={isSidebarCollapsed} />
        </div>
        <button
          type="button"
          aria-label={isSidebarCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
          aria-expanded={!isSidebarCollapsed}
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setSidebarWidth((width) => width <= 112 ? 256 : 80)}
          className="group absolute right-0 top-1/2 flex h-11 w-7 translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-[0_2px_10px_rgba(15,23,42,0.12)] transition-all duration-200 hover:scale-105 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          <ChevronRight className={`h-4 w-4 transition-transform duration-500 ease-in-out group-hover:translate-x-0.5 ${isSidebarCollapsed ? "rotate-0" : "rotate-180"}`} aria-hidden="true" />
        </button>
      </aside>

      {/* Main Content Area */}
      <div style={{ marginLeft: `${sidebarWidth}px` }} className="flex min-w-0 flex-1 flex-col transition-[margin] duration-500 ease-in-out motion-reduce:transition-none max-md:!ml-0">
        {/* Topbar */}
        <header className="sticky top-1 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isMobileMenuOpen}
              className="rounded-md p-2 text-slate-600 hover:bg-primary-50 hover:text-primary-800"
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            {/* Replaced static bell with the functional NotificationCenter */}
            <NotificationCenter role={role} />
            
            <Link
              href={accountHref}
              title={displayName}
              aria-label={`${accountDestination} for ${displayName}`}
              className="group relative flex items-center rounded-full text-xs font-bold text-primary-800 transition hover:text-primary-900 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary-200 bg-primary-100">
                {accountImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={accountImageUrl} alt="" className="h-full w-full object-cover" />
                ) : accountInitials}
              </span>
              <span className="pointer-events-none absolute right-0 top-full mt-2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        {role === "employer" && <EmployerUsageNotices />}

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            />
            <section className="absolute inset-y-0 left-0 flex w-[min(86vw,22rem)] flex-col bg-white shadow-2xl">
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
                <Link href={overviewHref} onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 text-lg font-bold text-slate-900">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-600 text-sm font-bold text-white shadow-sm">RH</span>
                  Rohobot
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="border-b border-slate-100 px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{roleTitle} portal</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-800">{displayName}</p>
              </div>
              <nav aria-label={`${roleTitle} navigation`} className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
                {currentNav.map((item) => {
                  const isActive = item.href === activeNavHref;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-primary-50 text-primary-800"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <item.icon className={`h-5 w-5 shrink-0 ${isActive ? "text-primary-700" : "text-slate-400"}`} />
                      {item.name}
                    </Link>
                  );
                })}
              </nav>
              <div className="shrink-0 border-t border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <SignOutButton role={role} />
              </div>
            </section>
          </div>
        )}

        {/* Page Content */}
        <main className="min-w-0 w-full flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full min-w-0 max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
