"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createExpense, updateExpense } from "@/app/actions/expenses";
import { EXPENSE_CATEGORIES } from "@/lib/utils/constants";
import type { Expense } from "@/types";

interface ExpenseFormProps {
  expense?: Expense;
}

export function ExpenseForm({ expense }: ExpenseFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = expense
        ? await updateExpense(expense.id, formData)
        : await createExpense(formData);

      if (result.error) {
        setError(result.error);
      } else if ("id" in result && result.id) {
        router.push(`/expenses/${result.id}`);
      } else {
        router.push(`/expenses/${expense!.id}`);
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Expense Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="expense_name">Expense Name *</Label>
              <Input
                id="expense_name"
                name="expense_name"
                required
                defaultValue={expense?.expense_name ?? ""}
                placeholder="e.g. Adobe Creative Cloud subscription"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category">Category</Label>
              <select
                id="category"
                name="category"
                defaultValue={expense?.category ?? ""}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="">No category</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vendor">Vendor</Label>
              <Input
                id="vendor"
                name="vendor"
                defaultValue={expense?.vendor ?? ""}
                placeholder="Vendor or payee name"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="expense_date">Date *</Label>
              <Input
                id="expense_date"
                name="expense_date"
                type="date"
                required
                defaultValue={
                  expense?.expense_date?.slice(0, 10) ??
                  new Date().toISOString().slice(0, 10)
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment_method">Payment Method</Label>
              <select
                id="payment_method"
                name="payment_method"
                defaultValue={expense?.payment_method ?? ""}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="">Not specified</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="credit_card">Credit Card</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Amount</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="amount">Amount (INR) *</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                min="0"
                step="0.01"
                required
                defaultValue={
                  expense ? String(expense.amount_paise / 100) : ""
                }
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gst_amount">GST Amount (INR)</Label>
              <Input
                id="gst_amount"
                name="gst_amount"
                type="number"
                min="0"
                step="0.01"
                defaultValue={
                  expense ? String(expense.gst_amount_paise / 100) : "0"
                }
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground">
                Input tax credit claimable GST portion
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={expense?.notes ?? ""}
            placeholder="Additional notes about this expense"
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          render={
            <Link
              href={expense ? `/expenses/${expense.id}` : "/expenses"}
            />
          }
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending
            ? "Saving..."
            : expense
              ? "Update Expense"
              : "Create Expense"}
        </Button>
      </div>
    </form>
  );
}
