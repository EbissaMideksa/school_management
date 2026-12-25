export const dynamic = "force-dynamic";

import { requirePermission } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePermission("dashboard.view");

  return (
    <AppShell user={session.user} permissions={session.permissions}>
      {children}
    </AppShell>
  );
}