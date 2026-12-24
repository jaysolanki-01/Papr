/* eslint-disable @typescript-eslint/no-explicit-any */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { SupabaseClient } from "@supabase/supabase-js";

function formatINR(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function daysOverdue(dueDateStr: string | null): number {
  if (!dueDateStr) return 0;
  const due = new Date(dueDateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today.getTime() - due.getTime()) / 86400000));
}

function daysUntilDue(dueDateStr: string | null): number {
  if (!dueDateStr) return 0;
  const due = new Date(dueDateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((due.getTime() - today.getTime()) / 86400000);
}

export function createMcpServer(supabase: SupabaseClient<any>, companyId: string): Server {
  const server = new Server(
    { name: "papr", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "get_business_summary",
        description: "Get a full financial overview: revenue, outstanding invoices, overdue amounts, recent payments, and top clients. Use this first when the user asks about their business health or finances.",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "get_pending_invoices",
        description: "Get all unpaid invoices (issued, partially paid, overdue) with client names, amounts, due dates, and days overdue. Use when user asks about pending, unpaid, or overdue invoices.",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "list_invoices",
        description: "List invoices filtered by status. Statuses: draft, issued, partially_paid, paid, overdue, cancelled. Returns analyzed summary with totals.",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"],
            },
            limit: { type: "number", description: "Max results (default 50)" },
          },
          required: [],
        },
      },
      {
        name: "list_clients",
        description: "List all active clients with their contact info and revenue summary.",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "list_proposals",
        description: "List proposals with status and totals. Use to check sent, accepted, or pending proposals.",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["draft", "sent", "accepted", "rejected", "expired", "cancelled"],
            },
          },
          required: [],
        },
      },
      {
        name: "list_expenses",
        description: "List recent expenses with category breakdown and totals.",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Max results (default 20)" },
            category: { type: "string", description: "Filter by category name" },
          },
          required: [],
        },
      },
      {
        name: "list_payments",
        description: "List recent payments received with client and invoice details.",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Max results (default 20)" },
          },
          required: [],
        },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const a = (args ?? {}) as Record<string, any>;

    try {
      // ── GET BUSINESS SUMMARY ─────────────────────────────────────────────
      if (name === "get_business_summary") {
        const [invRes, payRes, clientRes, expRes] = await Promise.all([
          supabase.from("invoices").select("status, grand_total_paise, outstanding_paise, amount_paid_paise, client_name_snapshot, due_date, invoice_number").eq("company_id", companyId).neq("status", "cancelled"),
          supabase.from("payments").select("amount_paise, payment_date, client_id").eq("company_id", companyId).order("payment_date", { ascending: false }).limit(5),
          supabase.from("clients").select("id, client_name").eq("company_id", companyId).eq("is_archived", false),
          supabase.from("expenses").select("amount_paise").eq("company_id", companyId).eq("is_archived", false),
        ]);

        if (invRes.error) throw invRes.error;

        const invoices = invRes.data as any[];
        let totalBilled = 0, totalCollected = 0, totalOutstanding = 0, totalOverdue = 0;
        const overdueInvoices: any[] = [];

        for (const inv of invoices) {
          totalBilled += inv.grand_total_paise;
          totalCollected += inv.amount_paid_paise;
          totalOutstanding += inv.outstanding_paise;
          if (inv.status === "overdue") {
            totalOverdue += inv.outstanding_paise;
            overdueInvoices.push(inv);
          }
        }

        const totalExpenses = (expRes.data as any[] ?? []).reduce((s: number, e: any) => s + e.amount_paise, 0);
        const clientCount = (clientRes.data ?? []).length;

        const clientIdMap = Object.fromEntries((clientRes.data ?? []).map((c: any) => [c.id, c.client_name]));
        const recentPayments = (payRes.data as any[] ?? []).map((p: any) => `  • ${formatINR(p.amount_paise)} from ${clientIdMap[p.client_id] ?? "client"} on ${p.payment_date}`).join("\n");

        const overdueList = overdueInvoices.slice(0, 5)
          .map((inv: any) => `  • ${inv.invoice_number ?? "—"} | ${inv.client_name_snapshot} | ${formatINR(inv.outstanding_paise)} | ${daysOverdue(inv.due_date)} days overdue`)
          .join("\n");

        const lines = [
          "## Papr Business Summary",
          "",
          `**Total Billed:**     ${formatINR(totalBilled)}`,
          `**Collected:**        ${formatINR(totalCollected)}`,
          `**Outstanding:**      ${formatINR(totalOutstanding)}`,
          `**Overdue:**          ${formatINR(totalOverdue)}`,
          `**Total Expenses:**   ${formatINR(totalExpenses)}`,
          `**Active Clients:**   ${clientCount}`,
          "",
        ];

        if (overdueInvoices.length > 0) {
          lines.push(`**Overdue Invoices (${overdueInvoices.length}):**`);
          lines.push(overdueList);
          lines.push("");
        }

        if (recentPayments) {
          lines.push("**Recent Payments:**");
          lines.push(recentPayments);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── GET PENDING INVOICES ─────────────────────────────────────────────
      if (name === "get_pending_invoices") {
        const { data, error } = await supabase
          .from("invoices")
          .select("invoice_number, client_name_snapshot, status, grand_total_paise, outstanding_paise, amount_paid_paise, due_date, invoice_date")
          .eq("company_id", companyId)
          .in("status", ["issued", "partially_paid", "overdue"])
          .order("due_date", { ascending: true });
        if (error) throw error;

        const invoices = data as any[];
        if (invoices.length === 0) {
          return { content: [{ type: "text", text: "No pending invoices. All invoices are paid or in draft." }] };
        }

        let totalOutstanding = 0;
        const lines = ["## Pending Invoices\n"];

        for (const inv of invoices) {
          totalOutstanding += inv.outstanding_paise;
          const days = daysOverdue(inv.due_date);
          const dueLabel = inv.status === "overdue" ? `🔴 ${days} days overdue` : inv.due_date ? `Due in ${daysUntilDue(inv.due_date)} days (${inv.due_date})` : "No due date";
          const paid = inv.amount_paid_paise > 0 ? ` (${formatINR(inv.amount_paid_paise)} already paid)` : "";
          lines.push(`**${inv.invoice_number ?? "Draft"}** — ${inv.client_name_snapshot}`);
          lines.push(`  Amount: ${formatINR(inv.outstanding_paise)}${paid}`);
          lines.push(`  Status: ${inv.status} | ${dueLabel}`);
          lines.push("");
        }

        lines.push(`**Total Outstanding: ${formatINR(totalOutstanding)}**`);
        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── LIST INVOICES ────────────────────────────────────────────────────
      if (name === "list_invoices") {
        let query = supabase
          .from("invoices")
          .select("invoice_number, client_name_snapshot, status, grand_total_paise, outstanding_paise, due_date, invoice_date")
          .eq("company_id", companyId)
          .order("invoice_date", { ascending: false })
          .limit(a.limit ?? 50);
        if (a.status) query = query.eq("status", a.status);
        const { data, error } = await query;
        if (error) throw error;

        const rows = data as any[];
        if (rows.length === 0) return { content: [{ type: "text", text: `No invoices found${a.status ? ` with status "${a.status}"` : ""}.` }] };

        const total = rows.reduce((s, r) => s + r.grand_total_paise, 0);
        const lines = [`## Invoices${a.status ? ` — ${a.status}` : ""} (${rows.length} total, ${formatINR(total)})\n`];

        for (const inv of rows) {
          const overdue = daysOverdue(inv.due_date);
          const overdueTag = inv.status === "overdue" && overdue > 0 ? ` 🔴 ${overdue}d overdue` : "";
          lines.push(`• **${inv.invoice_number ?? "Draft"}** | ${inv.client_name_snapshot} | ${formatINR(inv.grand_total_paise)} | ${inv.status}${overdueTag} | ${inv.invoice_date}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── LIST CLIENTS ─────────────────────────────────────────────────────
      if (name === "list_clients") {
        const { data: clients, error } = await supabase
          .from("clients")
          .select("id, client_name, email, phone, city")
          .eq("company_id", companyId)
          .eq("is_archived", false)
          .order("client_name");
        if (error) throw error;

        const clientIds = (clients as any[]).map((c) => c.id);
        const { data: invData } = await supabase
          .from("invoices")
          .select("client_id, grand_total_paise, outstanding_paise, status")
          .eq("company_id", companyId)
          .in("client_id", clientIds)
          .neq("status", "cancelled");

        const revenueMap: Record<string, { billed: number; outstanding: number }> = {};
        for (const inv of (invData ?? []) as any[]) {
          if (!revenueMap[inv.client_id]) revenueMap[inv.client_id] = { billed: 0, outstanding: 0 };
          revenueMap[inv.client_id].billed += inv.grand_total_paise;
          revenueMap[inv.client_id].outstanding += inv.outstanding_paise;
        }

        const lines = [`## Clients (${clients?.length})\n`];
        for (const c of clients as any[]) {
          const rev = revenueMap[c.id];
          const revStr = rev ? ` | Billed: ${formatINR(rev.billed)}${rev.outstanding > 0 ? `, Outstanding: ${formatINR(rev.outstanding)}` : ""}` : "";
          lines.push(`• **${c.client_name}**${c.city ? ` (${c.city})` : ""}${revStr}`);
          if (c.email) lines.push(`  ${c.email}${c.phone ? ` | ${c.phone}` : ""}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── LIST PROPOSALS ───────────────────────────────────────────────────
      if (name === "list_proposals") {
        let query = supabase
          .from("proposals")
          .select("id, proposal_number, project_title, status, total_paise, proposal_date, expiry_date, client_id")
          .eq("company_id", companyId)
          .order("proposal_date", { ascending: false })
          .limit(50);
        if (a.status) query = query.eq("status", a.status);
        const { data, error } = await query;
        if (error) throw error;

        const rows = data as any[];
        if (rows.length === 0) return { content: [{ type: "text", text: `No proposals found${a.status ? ` with status "${a.status}"` : ""}.` }] };

        const clientIds = [...new Set(rows.map((p) => p.client_id))];
        const { data: clients } = await supabase.from("clients").select("id, client_name").in("id", clientIds);
        const clientMap = Object.fromEntries((clients ?? []).map((c: any) => [c.id, c.client_name]));

        const total = rows.reduce((s, r) => s + r.total_paise, 0);
        const lines = [`## Proposals${a.status ? ` — ${a.status}` : ""} (${rows.length}, ${formatINR(total)})\n`];

        for (const p of rows) {
          const expiry = p.expiry_date ? ` | Expires: ${p.expiry_date}` : "";
          lines.push(`• **${p.proposal_number ?? "—"}** | ${clientMap[p.client_id] ?? "Unknown"} | ${p.project_title} | ${formatINR(p.total_paise)} | ${p.status}${expiry}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── LIST EXPENSES ────────────────────────────────────────────────────
      if (name === "list_expenses") {
        let query = supabase
          .from("expenses")
          .select("expense_name, category, vendor, amount_paise, gst_amount_paise, expense_date, payment_method")
          .eq("company_id", companyId)
          .eq("is_archived", false)
          .order("expense_date", { ascending: false })
          .limit(a.limit ?? 20);
        if (a.category) query = query.ilike("category", `%${a.category}%`);
        const { data, error } = await query;
        if (error) throw error;

        const rows = data as any[];
        if (rows.length === 0) return { content: [{ type: "text", text: "No expenses found." }] };

        const total = rows.reduce((s, e) => s + e.amount_paise, 0);
        const byCategory: Record<string, number> = {};
        for (const e of rows) {
          const cat = e.category ?? "Uncategorized";
          byCategory[cat] = (byCategory[cat] ?? 0) + e.amount_paise;
        }

        const lines = [`## Expenses (${rows.length} records, Total: ${formatINR(total)})\n`];
        lines.push("**By Category:**");
        for (const [cat, amt] of Object.entries(byCategory).sort((a, b) => b[1] - a[1])) {
          lines.push(`  ${cat}: ${formatINR(amt)}`);
        }
        lines.push("\n**Recent Expenses:**");
        for (const e of rows) {
          lines.push(`• ${e.expense_date} | ${e.expense_name} | ${e.category ?? "—"} | ${formatINR(e.amount_paise)}${e.vendor ? ` | ${e.vendor}` : ""}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      // ── LIST PAYMENTS ────────────────────────────────────────────────────
      if (name === "list_payments") {
        const { data, error } = await supabase
          .from("payments")
          .select("amount_paise, payment_date, payment_method, transaction_id, invoice_id, client_id")
          .eq("company_id", companyId)
          .order("payment_date", { ascending: false })
          .limit(a.limit ?? 20);
        if (error) throw error;

        const rows = data as any[];
        if (rows.length === 0) return { content: [{ type: "text", text: "No payments found." }] };

        const invoiceIds = [...new Set(rows.map((p) => p.invoice_id))];
        const clientIds = [...new Set(rows.map((p) => p.client_id))];
        const [invRes, clientRes] = await Promise.all([
          supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds),
          supabase.from("clients").select("id, client_name").in("id", clientIds),
        ]);
        const invoiceMap = Object.fromEntries((invRes.data ?? []).map((i: any) => [i.id, i.invoice_number]));
        const clientMap = Object.fromEntries((clientRes.data ?? []).map((c: any) => [c.id, c.client_name]));

        const total = rows.reduce((s, p) => s + p.amount_paise, 0);
        const lines = [`## Payments Received (${rows.length} records, Total: ${formatINR(total)})\n`];
        for (const p of rows) {
          lines.push(`• ${p.payment_date} | ${clientMap[p.client_id] ?? "—"} | ${formatINR(p.amount_paise)} via ${p.payment_method} | Invoice: ${invoiceMap[p.invoice_id] ?? "—"}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      }

      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    } catch (err: any) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
    }
  });

  return server;
}
