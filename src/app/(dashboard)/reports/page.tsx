import { connection } from "next/server";
import { requirePermission } from "@/lib/auth/guard";
import { FinancialReportView } from "@/components/reports/financial-report";

export const instant = false;

export default async function ReportsPage() {
  await connection();
  await requirePermission("reports:full");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Financial Reports
        </h1>
        <p className="text-sm text-muted-foreground">
          Revenue, expenses, and business analytics for the selected period.
        </p>
      </div>
      <FinancialReportView />
    </div>
  );
}
