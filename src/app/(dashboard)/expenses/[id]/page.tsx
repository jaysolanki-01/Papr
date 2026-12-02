import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getExpense } from "@/app/actions/expenses";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { ArchiveExpenseButton } from "@/components/expenses/archive-expense-button";
import type { UserRole } from "@/types";

export const instant = false;

export default async function ExpenseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const canManage = hasPermission(role, "expenses:manage");

  const expense = await getExpense(id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/expenses"
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {expense.expense_name}
              </h1>
              {expense.category && (
                <Badge variant="outline">{expense.category}</Badge>
              )}
              {expense.is_archived && (
                <Badge variant="secondary">Archived</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {expense.vendor && `${expense.vendor} · `}
              {formatDate(expense.expense_date)}
            </p>
          </div>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/expenses/${id}/edit`} />}
            >
              <Pencil className="mr-1 h-4 w-4" />
              Edit
            </Button>
            <ArchiveExpenseButton
              expenseId={id}
              isArchived={expense.is_archived}
            />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Amount</p>
            <p className="mt-1 text-lg font-semibold text-red-600 dark:text-red-400">
              {formatCurrency(expense.amount_paise)}
            </p>
          </CardContent>
        </Card>
        {expense.gst_amount_paise > 0 && (
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">
                GST (Input Tax Credit)
              </p>
              <p className="mt-1 text-sm font-medium">
                {formatCurrency(expense.gst_amount_paise)}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Date</span>
            <span>{formatDate(expense.expense_date)}</span>
          </div>
          {expense.category && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Category</span>
              <span>{expense.category}</span>
            </div>
          )}
          {expense.vendor && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Vendor</span>
              <span>{expense.vendor}</span>
            </div>
          )}
          {expense.payment_method && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Payment Method</span>
              <span className="capitalize">
                {expense.payment_method.replace(/_/g, " ")}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {expense.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{expense.notes}</p>
          </CardContent>
        </Card>
      )}

      <div className="text-xs text-muted-foreground">
        Created {formatDate(expense.created_at)}
      </div>
    </div>
  );
}
