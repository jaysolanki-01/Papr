import { connection } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getExpenses } from "@/app/actions/expenses";
import { ExpenseList } from "@/components/expenses/expense-list";
import type { UserRole } from "@/types";

export const instant = false;

export default async function ExpensesPage() {
  await connection();

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const expenses = await getExpenses();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Expenses</h1>
        <p className="text-sm text-muted-foreground">
          Track and categorize business expenses.
        </p>
      </div>
      <ExpenseList
        expenses={expenses}
        canManage={hasPermission(role, "expenses:manage")}
      />
    </div>
  );
}
