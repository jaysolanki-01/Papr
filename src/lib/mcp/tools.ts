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
        description: "List invoices with optional status filter",
        inputSchema: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["draft", "sent", "paid", "overdue", "cancelled"],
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
              enum: ["draft", "sent", "accepted", "rejected"],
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
          .select("id, name, email, phone, created_at")
          .eq("company_id", companyId)
          .order("name");
        if (error) throw error;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      }

      if (name === "list_invoices") {
        let query = supabase
          .from("invoices")
          .select("id, invoice_number, client:clients(name), status, total_amount, due_date, issued_date")
          .eq("company_id", companyId)
          .order("issued_date", { ascending: false })
          .limit(50);
        if (a.status) query = query.eq("status", a.status);
        const { data, error } = await query;
        if (error) throw error;
        const rows = (data as any[]).map((inv) => ({
          ...inv,
          total_amount: formatINR(inv.total_amount),
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "get_invoice_summary") {
        const { data, error } = await supabase
          .from("invoices")
          .select("status, total_amount")
          .eq("company_id", companyId);
        if (error) throw error;
        const summary = { total_revenue: 0, outstanding: 0, overdue: 0, draft: 0 };
        for (const inv of data as any[]) {
          if (inv.status === "paid") summary.total_revenue += inv.total_amount;
          else if (inv.status === "sent") summary.outstanding += inv.total_amount;
          else if (inv.status === "overdue") summary.overdue += inv.total_amount;
          else if (inv.status === "draft") summary.draft += inv.total_amount;
        }
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              total_revenue: formatINR(summary.total_revenue),
              outstanding: formatINR(summary.outstanding),
              overdue: formatINR(summary.overdue),
              draft: formatINR(summary.draft),
            }, null, 2),
          }],
        };
      }

      if (name === "list_proposals") {
        let query = supabase
          .from("proposals")
          .select("id, proposal_number, client:clients(name), status, total_amount, created_at")
          .eq("company_id", companyId)
          .order("created_at", { ascending: false })
          .limit(50);
        if (a.status) query = query.eq("status", a.status);
        const { data, error } = await query;
        if (error) throw error;
        const rows = (data as any[]).map((p) => ({
          ...p,
          total_amount: formatINR(p.total_amount),
        }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "list_expenses") {
        const limit = a.limit ?? 20;
        const { data, error } = await supabase
          .from("expenses")
          .select("id, description, category, amount, date, vendor")
          .eq("company_id", companyId)
          .order("date", { ascending: false })
          .limit(limit);
        if (error) throw error;
        const rows = (data as any[]).map((e) => ({ ...e, amount: formatINR(e.amount) }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      if (name === "get_expense_summary") {
        const { data, error } = await supabase
          .from("expenses")
          .select("category, amount")
          .eq("company_id", companyId);
        if (error) throw error;
        const byCategory: Record<string, number> = {};
        let total = 0;
        for (const e of data as any[]) {
          byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
          total += e.amount;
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
        const { data, error } = await supabase
          .from("payments")
          .select("id, amount, payment_date, payment_method, invoice:invoices(invoice_number, client:clients(name))")
          .eq("company_id", companyId)
          .order("payment_date", { ascending: false })
          .limit(limit);
        if (error) throw error;
        const rows = (data as any[]).map((p) => ({ ...p, amount: formatINR(p.amount) }));
        return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
      }

      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    } catch (err: any) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
    }
  });

  return server;
}
