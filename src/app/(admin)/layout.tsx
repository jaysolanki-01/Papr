import { connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/guard";
import { AdminShell } from "@/components/layout/admin-shell";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const profile = await requireSuperAdmin();

  return <AdminShell profile={profile}>{children}</AdminShell>;
}
