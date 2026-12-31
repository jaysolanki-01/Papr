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
      {
        name: "create_invoice",
        description: `Create a draft invoice from the user's request.

HOW TO HANDLE A RAW PROMPT:
1. Extract: client name, service(s) with description + rate in ₹ + quantity, any notes or due date.
2. If anything critical is missing, ask ONLY for what's missing before calling this tool:
   - No client name → "Which client is this invoice for?"
   - No rate on a line item → "What is the rate for [service]?"
   - No service description → "What service or product should be on the invoice?"
3. Never assume or invent a rate. Never ask for info already given.
4. Pass client_name (the name as the user said it) — the server matches it automatically. Only pass client_id if you already have the UUID.
5. After creating, confirm the total and link to the user.`,
        inputSchema: {
          type: "object",
          properties: {
            client_id: { type: "string", description: "Client UUID (use this OR client_name, not both)" },
            client_name: { type: "string", description: "Client name as the user said it — server matches by name automatically" },
            items: {
              type: "array",
              description: "Line items — each must have an explicit description and rate",
              items: {
                type: "object",
                properties: {
                  description: { type: "string", description: "Service or product description" },
                  quantity: { type: "number", description: "Quantity (default 1)" },
                  rate: { type: "number", description: "Rate in rupees (₹) — must be explicit, never assumed" },
                  tax_percent: { type: "number", description: "GST % e.g. 18. Default 0." },
                },
                required: ["description", "rate"],
              },
            },
            notes: { type: "string", description: "Optional notes visible on the invoice" },
            due_days: { type: "number", description: "Days until due date from today. Default 15." },
          },
          required: ["items"],
        },
      },
      {
        name: "create_proposal",
        description: `Create a draft proposal from the user's request.

HOW TO HANDLE A RAW PROMPT:
1. Extract: client name, project title, deliverable(s) with description + rate in ₹ + quantity, any notes.
2. If anything critical is missing, ask ONLY for what's missing before calling this tool:
   - No client name → "Which client is this proposal for?"
   - No project title → "What should the project be called?"
   - No rate on a deliverable → "What is the price for [deliverable]?"
   - No deliverable description → "What services or deliverables should be included?"
3. Never assume or invent a rate. Never ask for info already given.
4. Pass client_name (the name as the user said it) — the server matches it automatically. Only pass client_id if you already have the UUID.
5. After creating, confirm the total and link to the user.`,
        inputSchema: {
          type: "object",
          properties: {
            client_id: { type: "string", description: "Client UUID (use this OR client_name, not both)" },
            client_name: { type: "string", description: "Client name as the user said it — server matches by name automatically" },
            project_title: { type: "string", description: "Title of the project or engagement" },
            items: {
              type: "array",
              description: "Deliverables / service line items — each must have an explicit description and rate",
              items: {
                type: "object",
                properties: {
                  description: { type: "string", description: "Deliverable or service description" },
                  quantity: { type: "number", description: "Quantity (default 1)" },
                  rate: { type: "number", description: "Rate in rupees (₹) — must be explicit, never assumed" },
                  tax_percent: { type: "number", description: "GST % e.g. 18. Default 0." },
                },
                required: ["description", "rate"],
              },
            },
            notes: { type: "string", description: "Optional scope of work or notes" },
            valid_days: { type: "number", description: "Days until proposal expires. Default 30." },
          },
          required: ["project_title", "items"],
        },
      },
    ],
  }));

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // Resolve a client by id or name, returning the row or a helpful error message.
  async function resolveClient(clientId?: string, clientName?: string): Promise<
    { client: any; error?: never } | { error: string; client?: never }
  > {
    // If client_id is not a UUID, treat it as a name (handles old schema clients)
    if (clientId && !UUID_RE.test(clientId)) {
      clientName = clientId;
      clientId = undefined;
    }

    if (!clientId && !clientName) {
      const { data } = await supabase
        .from("clients").select("client_name, company_name")
        .eq("company_id", companyId).eq("is_archived", false).order("client_name");
      const list = (data ?? []).map((c: any) => `• ${c.company_name ?? c.client_name}`).join("\n");
      return { error: `Which client is this for? Here are your clients:\n${list}` };
    }

    if (clientId) {
      const { data, error } = await supabase
        .from("clients").select("*").eq("id", clientId).eq("company_id", companyId).single();
      if (error || !data) return { error: "Client not found. Use list_clients to see valid clients." };
      return { client: data };
    }

    // Fuzzy match by client_name or company_name
    const { data } = await supabase
      .from("clients")
      .select("id, client_name, company_name, billing_address, city, state, pincode")
      .eq("company_id", companyId)
      .eq("is_archived", false)
      .or(`client_name.ilike.%${clientName}%,company_name.ilike.%${clientName}%`);

    if (!data || data.length === 0) {
      const { data: all } = await supabase
        .from("clients").select("client_name, company_name")
        .eq("company_id", companyId).eq("is_archived", false).order("client_name");
      const list = (all ?? []).map((c: any) => `• ${c.company_name ?? c.client_name}`).join("\n");
      return { error: `No client found matching "${clientName}". Your clients are:\n${list}\n\nWhich client did you mean?` };
    }

    if (data.length === 1) return { client: data[0] };

    const list = data.map((c: any) => `• ${c.company_name ?? c.client_name}`).join("\n");
    return { error: `Multiple clients match "${clientName}":\n${list}\n\nWhich one did you mean? Please be more specific.` };
  }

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

      // ── CREATE INVOICE ────────────────────────────────────────────────────
      if (name === "create_invoice") {
        const resolved = await resolveClient(a.client_id, a.client_name);
        if (resolved.error) {
          return { content: [{ type: "text", text: resolved.error }] };
        }
        const client = resolved.client;
        const items: any[] = a.items ?? [];
        const dueDays: number = a.due_days ?? 15;

        const today = new Date();
        const dueDate = new Date(today);
        dueDate.setDate(dueDate.getDate() + dueDays);
        const isoToday = today.toISOString().slice(0, 10);
        const isoDue = dueDate.toISOString().slice(0, 10);

        const clientAddress = [client.billing_address, client.city, client.state, client.pincode].filter(Boolean).join(", ");

        // Calculate totals
        let subtotalPaise = 0;
        let totalTaxPaise = 0;
        const lineItems = items.map((it, idx) => {
          const qty = it.quantity ?? 1;
          const rate = it.rate ?? 0;
          const taxPct = it.tax_percent ?? 0;
          const lineTotalPaise = Math.round(qty * rate * 100);
          const taxPaise = Math.round(lineTotalPaise * taxPct / 100);
          subtotalPaise += lineTotalPaise;
          totalTaxPaise += taxPaise;
          return {
            sort_order: idx,
            description: it.description,
            hsn_sac: "",
            quantity: qty,
            unit: "pcs",
            rate_paise: Math.round(rate * 100),
            discount_amount_paise: 0,
            taxable_amount_paise: lineTotalPaise,
            cgst_percent: 0,
            cgst_amount_paise: 0,
            sgst_percent: 0,
            sgst_amount_paise: 0,
            igst_percent: taxPct,
            igst_amount_paise: taxPaise,
            total_tax_paise: taxPaise,
            total_paise: lineTotalPaise + taxPaise,
            is_heading: false,
            parent_item_id: null,
          };
        });

        const grandTotalPaise = subtotalPaise + totalTaxPaise;

        const { data: invoice, error: invErr } = await supabase
          .from("invoices")
          .insert({
            company_id: companyId,
            client_id: client.id,
            invoice_date: isoToday,
            due_date: isoDue,
            invoice_type: "standard",
            is_gst_invoice: false,
            is_interstate: false,
            client_name_snapshot: client.company_name ?? client.client_name,
            client_address_snapshot: clientAddress || null,
            subtotal_paise: subtotalPaise,
            discount_amount_paise: 0,
            taxable_amount_paise: subtotalPaise,
            cgst_amount_paise: 0,
            sgst_amount_paise: 0,
            igst_amount_paise: totalTaxPaise,
            total_tax_paise: totalTaxPaise,
            grand_total_paise: grandTotalPaise,
            amount_paid_paise: 0,
            outstanding_paise: grandTotalPaise,
            notes: a.notes ?? null,
            status: "draft",
          })
          .select("id")
          .single();

        if (invErr || !invoice) {
          return { content: [{ type: "text", text: `Failed to create invoice: ${invErr?.message}` }], isError: true };
        }

        // Insert line items
        if (lineItems.length > 0) {
          await supabase.from("invoice_items").insert(
            lineItems.map((li) => ({ ...li, invoice_id: invoice.id }))
          );
        }

        // Fire platform notification
        await supabase.from("notifications").insert({
          company_id: companyId,
          type: "invoice_created",
          title: `Invoice draft created via Claude AI`,
          body: `For ${client.company_name ?? client.client_name} — ${formatINR(grandTotalPaise)}`,
          link: `/invoices/${invoice.id}`,
          source: "claude_ai",
        });

        return {
          content: [{
            type: "text",
            text: `✅ Invoice draft created successfully!\n\n` +
              `**Client:** ${client.company_name ?? client.client_name}\n` +
              `**Total:** ${formatINR(grandTotalPaise)}\n` +
              `**Due:** ${isoDue}\n` +
              `**Status:** Draft (open it in Papr to review and issue)\n` +
              `**Link:** https://app.paprnow.in/invoices/${invoice.id}`,
          }],
        };
      }

      // ── CREATE PROPOSAL ───────────────────────────────────────────────────
      if (name === "create_proposal") {
        const resolved = await resolveClient(a.client_id, a.client_name);
        if (resolved.error) {
          return { content: [{ type: "text", text: resolved.error }] };
        }
        const client = resolved.client;
        const items: any[] = a.items ?? [];
        const validDays: number = a.valid_days ?? 30;

        const today = new Date();
        const expiryDate = new Date(today);
        expiryDate.setDate(expiryDate.getDate() + validDays);

        let subtotalPaise = 0;
        let totalTaxPaise = 0;
        const lineItems = items.map((it, idx) => {
          const qty = it.quantity ?? 1;
          const rate = it.rate ?? 0;
          const taxPct = it.tax_percent ?? 0;
          const lineTotalPaise = Math.round(qty * rate * 100);
          const taxPaise = Math.round(lineTotalPaise * taxPct / 100);
          subtotalPaise += lineTotalPaise;
          totalTaxPaise += taxPaise;
          return {
            sort_order: idx + 1,
            service_id: null,
            service_name: it.description ?? "",
            description: it.description ?? null,
            quantity: qty,
            unit: "unit",
            rate_paise: Math.round(rate * 100),
            discount_percent: 0,
            discount_amount_paise: 0,
            taxable_amount_paise: lineTotalPaise,
            tax_percent: taxPct,
            tax_amount_paise: taxPaise,
            total_paise: lineTotalPaise + taxPaise,
            is_optional: false,
            phase: null,
            hsn_sac: null,
          };
        });

        const totalPaise = subtotalPaise + totalTaxPaise;

        const { data: proposal, error: propErr } = await supabase
          .from("proposals")
          .insert({
            company_id: companyId,
            client_id: client.id,
            project_title: a.project_title,
            status: "draft",
            subtotal_paise: subtotalPaise,
            tax_amount_paise: totalTaxPaise,
            total_paise: totalPaise,
            notes: a.notes ?? null,
            valid_until: expiryDate.toISOString().slice(0, 10),
          })
          .select("id")
          .single();

        if (propErr || !proposal) {
          return { content: [{ type: "text", text: `Failed to create proposal: ${propErr?.message}` }], isError: true };
        }

        // Insert line items if the table exists
        if (lineItems.length > 0) {
          await supabase.from("proposal_items").insert(
            lineItems.map((li) => ({ ...li, proposal_id: proposal.id }))
          );
        }

        // Fire platform notification
        await supabase.from("notifications").insert({
          company_id: companyId,
          type: "proposal_submitted",
          title: `Proposal created via Claude AI`,
          body: `"${a.project_title}" for ${client.company_name ?? client.client_name} — ${formatINR(totalPaise)}`,
          link: `/proposals/${proposal.id}`,
          source: "claude_ai",
        });

        return {
          content: [{
            type: "text",
            text: `✅ Proposal draft created successfully!\n\n` +
              `**Project:** ${a.project_title}\n` +
              `**Client:** ${client.company_name ?? client.client_name}\n` +
              `**Total:** ${formatINR(totalPaise)}\n` +
              `**Valid until:** ${expiryDate.toISOString().slice(0, 10)}\n` +
              `**Status:** Draft (open it in Papr to review and send)\n` +
              `**Link:** https://app.paprnow.in/proposals/${proposal.id}`,
          }],
        };
      }

      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    } catch (err: any) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
    }
  });

  return server;
}
