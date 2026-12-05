import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const instant = false;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getAuthenticatedProfile();

  return (
    <DashboardShell profile={profile}>{children}</DashboardShell>
  );
}
