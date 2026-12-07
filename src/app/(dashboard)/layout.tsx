import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getUnreadCount } from "@/app/actions/notifications";

export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getAuthenticatedProfile();
  const unreadCount = await getUnreadCount().catch(() => 0);

  return (
    <DashboardShell profile={profile} unreadCount={unreadCount}>
      {children}
    </DashboardShell>
  );
}
