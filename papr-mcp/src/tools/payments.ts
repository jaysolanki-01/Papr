/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { getSupabase, formatINR } from "../client.js";

export const paymentTools = [
  {
    name: "list_payments",
    description: "List payments recorded in Papr. Filter by client or date range.",
    inputSchema: z.object({
      client_id: z.string().optional().describe("Filter by client UUID"),
      from_date: z.string().optional().describe("Start date YYYY-MM-DD"),
      to_date: z.string().optional().describe("End date YYYY-MM-DD"),
      limit: z.number().optional().default(50),
    }),
    async handler(input: { client_id?: string; from_date?: string; to_date?: string; limit?: number }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("payments")
        .select("id, payment_date, amount_paise, payment_method, transaction_id, notes, clients(client_name, company_name), invoices(invoice_number)")
        .eq("company_id", companyId)
        .order("payment_date", { ascending: false });

      if (input.client_id) query = query.eq("client_id", input.client_id);
      if (input.from_date) query = query.gte("payment_date", input.from_date);
      if (input.to_date) query = query.lte("payment_date", input.to_date);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return (data as any[]).map((p) => ({
        id: p.id,
        date: p.payment_date,
        amount: formatINR(p.amount_paise),
        method: p.payment_method,
        transaction_id: p.transaction_id,
        client: p.clients?.client_name ?? null,
        invoice: p.invoices?.invoice_number ?? null,
        notes: p.notes,
      }));
    },
  },
];
