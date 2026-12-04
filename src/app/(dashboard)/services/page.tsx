import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getServices } from "@/app/actions/services";
import { ServiceList } from "@/components/services/service-list";
import type { UserRole } from "@/types";

export default async function ServicesPage() {

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  if (!hasPermission(role, "services:view")) {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard");
  }

  const services = await getServices({ showInactive: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Services</h1>
        <p className="text-sm text-muted-foreground">
          Manage your service catalogue.
        </p>
      </div>
      <ServiceList
        services={services}
        canManage={hasPermission(role, "services:manage")}
      />
    </div>
  );
}
