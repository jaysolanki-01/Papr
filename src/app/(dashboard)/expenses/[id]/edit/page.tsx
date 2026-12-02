import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getExpense } from "@/app/actions/expenses";
import { ExpenseForm } from "@/components/expenses/expense-form";

export const instant = false;

export default async function EditExpensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  await requirePermission("expenses:manage");
  const expense = await getExpense(id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/expenses/${id}`}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Edit Expense
          </h1>
          <p className="text-sm text-muted-foreground">
            Update details for {expense.expense_name}.
          </p>
        </div>
      </div>
      <ExpenseForm expense={expense} />
    </div>
  );
}
