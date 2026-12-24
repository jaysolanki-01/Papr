import Link from "next/link";
import { Plus, RefreshCw, Pause, Play, Trash2 } from "lucide-react";
import { getRecurringInvoices, toggleRecurringInvoice, deleteRecurringInvoice } from "@/app/actions/recurring";
import { formatDate } from "@/lib/utils/dates";

export const metadata = { title: "Recurring Invoices" };

const FREQ_LABELS: Record<string, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export default async function RecurringPage() {
  const list = await getRecurringInvoices();

  async function handleToggle(id: string, current: boolean) {
    "use server";
    await toggleRecurringInvoice(id, !current);
  }

  async function handleDelete(id: string) {
    "use server";
    await deleteRecurringInvoice(id);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Recurring Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Auto-generate invoices on a schedule.
          </p>
        </div>
        <Link
          href="/recurring/new"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Recurring Invoice
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <RefreshCw className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
          <h3 className="font-medium text-foreground mb-1">No recurring invoices</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Set up a recurring invoice and it will auto-generate on your chosen schedule.
          </p>
          <Link
            href="/recurring/new"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Create One
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-xs text-muted-foreground uppercase tracking-widest">
                <th className="px-4 py-3 text-left font-medium">Title / Client</th>
                <th className="px-4 py-3 text-left font-medium">Frequency</th>
                <th className="px-4 py-3 text-left font-medium">Next Invoice</th>
                <th className="px-4 py-3 text-left font-medium">Last Generated</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {list.map((r) => {
                const client = Array.isArray(r.client) ? r.client[0] : r.client;
                const clientName = client?.company_name || client?.client_name || "—";
                return (
                  <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{clientName}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{FREQ_LABELS[r.frequency] ?? r.frequency}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {r.is_active ? formatDate(r.next_invoice_date) : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {r.last_generated_at ? formatDate(r.last_generated_at.slice(0, 10)) : "Never"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${r.is_active ? "bg-green-950/40 text-green-400" : "bg-muted text-muted-foreground"}`}>
                        {r.is_active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <form action={handleToggle.bind(null, r.id, r.is_active)}>
                          <button
                            type="submit"
                            title={r.is_active ? "Pause" : "Resume"}
                            className="rounded p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          >
                            {r.is_active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          </button>
                        </form>
                        <form action={handleDelete.bind(null, r.id)}>
                          <button
                            type="submit"
                            title="Delete"
                            className="rounded p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            onClick={(e) => {
                              if (!confirm("Delete this recurring invoice? This cannot be undone.")) e.preventDefault();
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
