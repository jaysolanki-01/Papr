/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { getSupabase, formatINR } from "../client.js";

export const invoiceTools = [
  {
    name: "list_invoices",
    description: "List invoices from Papr. Filter by status, client, or date range.",
    inputSchema: z.object({
      status: z.enum(["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"]).optional(),
      client_id: z.string().optional().describe("Filter by client UUID"),
      from_date: z.string().optional().describe("Start date YYYY-MM-DD"),
      to_date: z.string().optional().describe("End date YYYY-MM-DD"),
      limit: z.number().optional().default(50),
    }),
    async handler(input: { status?: string; client_id?: string; from_date?: string; to_date?: string; limit?: number }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("invoices")
        .select("id, invoice_number, invoice_date, due_date, status, client_name_snapshot, grand_total_paise, amount_paid_paise, outstanding_paise")
        .eq("company_id", companyId)
        .eq("is_deleted", false)
        .order("invoice_date", { ascending: false });

      if (input.status) query = query.eq("status", input.status);
      if (input.client_id) query = query.eq("client_id", input.client_id);
      if (input.from_date) query = query.gte("invoice_date", input.from_date);
      if (input.to_date) query = query.lte("invoice_date", input.to_date);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return (data as any[]).map((inv) => ({
        id: inv.id,
        number: inv.invoice_number,
        date: inv.invoice_date,
        due_date: inv.due_date,
        status: inv.status,
        client: inv.client_name_snapshot,
        total: formatINR(inv.grand_total_paise),
        paid: formatINR(inv.amount_paid_paise),
        outstanding: formatINR(inv.outstanding_paise),
      }));
    },
  },

  {
    name: "get_invoice",
    description: "Get full details of a specific invoice including all line items.",
    inputSchema: z.object({
      invoice_id: z.string().describe("The invoice's UUID"),
    }),
    async handler(input: { invoice_id: string }) {
      const { supabase, companyId } = await getSupabase();

      const [invRes, itemsRes] = await Promise.all([
        supabase
          .from("invoices")
          .select("*")
          .eq("id", input.invoice_id)
          .eq("company_id", companyId)
          .eq("is_deleted", false)
          .single(),
        supabase
          .from("invoice_items")
          .select("*")
          .eq("invoice_id", input.invoice_id)
          .order("sort_order"),
      ]);

      if (invRes.error) throw new Error(invRes.error.message);
      const inv = invRes.data as any;

      return {
        ...inv,
        grand_total: formatINR(inv.grand_total_paise),
        amount_paid: formatINR(inv.amount_paid_paise),
        outstanding: formatINR(inv.outstanding_paise),
        items: (itemsRes.data as any[] ?? []).map((item) => ({
          ...item,
          rate: formatINR(item.rate_paise),
          total: formatINR(item.total_paise),
        })),
      };
    },
  },

  {
    name: "get_invoice_summary",
    description: "Get financial summary — total invoiced, collected, and outstanding amounts.",
    inputSchema: z.object({
      from_date: z.string().optional().describe("Start date YYYY-MM-DD"),
      to_date: z.string().optional().describe("End date YYYY-MM-DD"),
    }),
    async handler(input: { from_date?: string; to_date?: string }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("invoices")
        .select("status, grand_total_paise, amount_paid_paise, outstanding_paise")
        .eq("company_id", companyId)
        .eq("is_deleted", false)
        .neq("status", "cancelled");

      if (input.from_date) query = query.gte("invoice_date", input.from_date);
      if (input.to_date) query = query.lte("invoice_date", input.to_date);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      let totalInvoiced = 0, totalCollected = 0, totalOutstanding = 0;
      const countByStatus: Record<string, number> = {};

      for (const inv of (data as any[]) ?? []) {
        totalInvoiced += inv.grand_total_paise;
        totalCollected += inv.amount_paid_paise;
        totalOutstanding += inv.outstanding_paise;
        countByStatus[inv.status] = (countByStatus[inv.status] ?? 0) + 1;
      }

      return {
        total_invoiced: formatINR(totalInvoiced),
        total_collected: formatINR(totalCollected),
        total_outstanding: formatINR(totalOutstanding),
        count_by_status: countByStatus,
        total_invoices: data?.length ?? 0,
      };
    },
  },
];
