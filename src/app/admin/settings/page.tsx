import { AccountSettings } from "@/components/account/AccountSettings";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export default function AdminAccountSettingsPage() {
  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Account settings</h1>
          <p className="mt-1 text-sm text-slate-600">Manage your admin account information and password.</p>
        </header>
        <AccountSettings />
      </div>
    </DashboardLayout>
  );
}
