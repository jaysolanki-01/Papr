import { connection } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getPayments } from "@/app/actions/payments";
import { PaymentList } from "@/components/payments/payment-list";
import type { UserRole } from "@/types";

export const instant = false;

export default async function PaymentsPage() {
  await connection();

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const payments = await getPayments();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payments</h1>
        <p className="text-sm text-muted-foreground">
          Record and track payment transactions.
        </p>
      </div>
      <PaymentList
        payments={payments}
        canRecord={hasPermission(role, "payments:record")}
      />
    </div>
  );
}
