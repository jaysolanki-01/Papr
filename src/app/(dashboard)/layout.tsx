import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getUnreadCount } from "@/app/actions/notifications";
import { getTrialStatus } from "@/app/actions/trial";

export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getAuthenticatedProfile();
  const [unreadCount, trial] = await Promise.all([
    getUnreadCount().catch(() => 0),
    getTrialStatus().catch(() => null),
  ]);

  return (
    <DashboardShell profile={profile} unreadCount={unreadCount} trial={trial ?? undefined}>
      {children}
    </DashboardShell>
  );
}
