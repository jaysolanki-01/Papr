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

export function createMcpServer(supabase: SupabaseClient<any>, companyId: string): Server {
  const server = new Server(
    { name: "papr", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "list_clients",
        description: "List all clients for the company",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "list_invoices",
        description: "List invoices with optional status filter. Statuses: draft, issued, partially_paid, paid, overdue, cancelled",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"],
              description: "Filter by status",
            },
          },
          required: [],
        },
      },
      {
        name: "get_invoice_summary",
        description: "Get total revenue, outstanding, and overdue amounts",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "list_proposals",
        description: "List proposals with optional status filter",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["draft", "sent", "accepted", "rejected", "expired", "cancelled"],
              description: "Filter by status",
            },
          },
          required: [],
        },
      },
      {
        name: "list_expenses",
        description: "List recent expenses",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Max results (default 20)" },
          },
          required: [],
        },
      },
      {
        name: "get_expense_summary",
        description: "Get total expenses by category",
        inputSchema: { type: "object", properties: {}, required: [] },
      },
      {
        name: "list_payments",
        description: "List recent payments received",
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
      if (name === "list_clients") {
        const { data, error } = await supabase
          .from("clients")
          .select("id, client_name, email, phone, city, created_at")
          .eq("company_id", companyId)
          .eq("is_archived", false)
          .order("client_name");
        if (error) throw error;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      }

      if (name === "list_invoices") {
        let query = supabase
          .from("invoices")
          .select("id, invoice_number, client_name_snapshot, status, grand_total_paise, outstanding_paise, due_date, invoice_date")
          .eq("company_id", companyId)
          .order("invoice_date", { ascending: false })
          .limit(50);
        if (a.status) query = query.eq("status", a.status);
        const { data, error } = await query;
        if (error) throw error;
        const rows = (data as any[]).map((inv) => ({
          id: inv.id,
          invoice_number: inv.invoice_number,
          client: inv.client_name_snapshot,
          status: inv.status,
          total: formatINR(inv.grand_total_paise),
          outstanding: formatINR(inv.outstanding_paise),
          due_date: inv.due_date,
          invoice_date: inv.invoice_date,
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "get_invoice_summary") {
        const { data, error } = await supabase
          .from("invoices")
          .select("status, grand_total_paise, outstanding_paise, amount_paid_paise")
          .eq("company_id", companyId)
          .neq("status", "cancelled");
        if (error) throw error;
        const summary = { total_billed: 0, collected: 0, outstanding: 0, overdue: 0 };
        for (const inv of data as any[]) {
          summary.total_billed += inv.grand_total_paise;
          summary.collected += inv.amount_paid_paise;
          summary.outstanding += inv.outstanding_paise;
          if (inv.status === "overdue") summary.overdue += inv.outstanding_paise;
        }
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              total_billed: formatINR(summary.total_billed),
              collected: formatINR(summary.collected),
              outstanding: formatINR(summary.outstanding),
              overdue: formatINR(summary.overdue),
            }, null, 2),
          }],
        };
      }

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
        // Fetch client names separately to avoid join aliasing issues
        const clientIds = [...new Set((data as any[]).map((p) => p.client_id))];
        let clientMap: Record<string, string> = {};
        if (clientIds.length > 0) {
          const { data: clients } = await supabase
            .from("clients")
            .select("id, client_name")
            .in("id", clientIds);
          clientMap = Object.fromEntries((clients ?? []).map((c: any) => [c.id, c.client_name]));
        }
        const rows = (data as any[]).map((p) => ({
          id: p.id,
          proposal_number: p.proposal_number,
          project_title: p.project_title,
          client: clientMap[p.client_id] ?? "Unknown",
          status: p.status,
          total: formatINR(p.total_paise),
          proposal_date: p.proposal_date,
          expiry_date: p.expiry_date,
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "list_expenses") {
        const limit = a.limit ?? 20;
        const { data, error } = await supabase
          .from("expenses")
          .select("id, expense_name, category, vendor, amount_paise, gst_amount_paise, expense_date, payment_method")
          .eq("company_id", companyId)
          .eq("is_archived", false)
          .order("expense_date", { ascending: false })
          .limit(limit);
        if (error) throw error;
        const rows = (data as any[]).map((e) => ({
          id: e.id,
          name: e.expense_name,
          category: e.category,
          vendor: e.vendor,
          amount: formatINR(e.amount_paise),
          gst: formatINR(e.gst_amount_paise),
          date: e.expense_date,
          payment_method: e.payment_method,
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "get_expense_summary") {
        const { data, error } = await supabase
          .from("expenses")
          .select("category, amount_paise")
          .eq("company_id", companyId)
          .eq("is_archived", false);
        if (error) throw error;
        const byCategory: Record<string, number> = {};
        let total = 0;
        for (const e of data as any[]) {
          const cat = e.category ?? "Uncategorized";
          byCategory[cat] = (byCategory[cat] ?? 0) + e.amount_paise;
          total += e.amount_paise;
        }
        const formatted: Record<string, string> = {};
        for (const [k, v] of Object.entries(byCategory)) formatted[k] = formatINR(v);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({ total: formatINR(total), by_category: formatted }, null, 2),
          }],
        };
      }

      if (name === "list_payments") {
        const limit = a.limit ?? 20;
        // Fetch payments; join invoice for invoice_number, then client via client_id
        const { data, error } = await supabase
          .from("payments")
          .select("id, amount_paise, payment_date, payment_method, transaction_id, invoice_id, client_id")
          .eq("company_id", companyId)
          .order("payment_date", { ascending: false })
          .limit(limit);
        if (error) throw error;

        const invoiceIds = [...new Set((data as any[]).map((p) => p.invoice_id))];
        const clientIds = [...new Set((data as any[]).map((p) => p.client_id))];

        let invoiceMap: Record<string, string> = {};
        let clientMap: Record<string, string> = {};

        if (invoiceIds.length > 0) {
          const { data: invs } = await supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds);
          invoiceMap = Object.fromEntries((invs ?? []).map((i: any) => [i.id, i.invoice_number]));
        }
        if (clientIds.length > 0) {
          const { data: clients } = await supabase.from("clients").select("id, client_name").in("id", clientIds);
          clientMap = Object.fromEntries((clients ?? []).map((c: any) => [c.id, c.client_name]));
        }

        const rows = (data as any[]).map((p) => ({
          id: p.id,
          amount: formatINR(p.amount_paise),
          date: p.payment_date,
          method: p.payment_method,
          transaction_id: p.transaction_id,
          invoice: invoiceMap[p.invoice_id] ?? p.invoice_id,
          client: clientMap[p.client_id] ?? "Unknown",
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    } catch (err: any) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
    }
  });

  return server;
}
