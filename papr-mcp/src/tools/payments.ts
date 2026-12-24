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
<<<<<<< HEAD
        .select("id, payment_date, amount_paise, payment_method, transaction_id, notes, clients(client_name, company_name), invoices(invoice_number)")
=======
        .select("id, payment_date, amount_paise, payment_method, transaction_id, notes, client_id, invoice_id")
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
        .eq("company_id", companyId)
        .order("payment_date", { ascending: false });

      if (input.client_id) query = query.eq("client_id", input.client_id);
      if (input.from_date) query = query.gte("payment_date", input.from_date);
      if (input.to_date) query = query.lte("payment_date", input.to_date);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

<<<<<<< HEAD
      return (data as any[]).map((p) => ({
=======
      const rows = data as any[];
      const clientIds = [...new Set(rows.map((p) => p.client_id).filter(Boolean))];
      const invoiceIds = [...new Set(rows.map((p) => p.invoice_id).filter(Boolean))];

      const [clientRes, invoiceRes] = await Promise.all([
        clientIds.length ? supabase.from("clients").select("id, client_name").in("id", clientIds) : Promise.resolve({ data: [] }),
        invoiceIds.length ? supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds) : Promise.resolve({ data: [] }),
      ]);

      const clientMap = Object.fromEntries((clientRes.data ?? []).map((c: any) => [c.id, c.client_name]));
      const invoiceMap = Object.fromEntries((invoiceRes.data ?? []).map((i: any) => [i.id, i.invoice_number]));

      return rows.map((p) => ({
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
        id: p.id,
        date: p.payment_date,
        amount: formatINR(p.amount_paise),
        method: p.payment_method,
        transaction_id: p.transaction_id,
<<<<<<< HEAD
        client: p.clients?.client_name ?? null,
        invoice: p.invoices?.invoice_number ?? null,
=======
        client: clientMap[p.client_id] ?? null,
        invoice: invoiceMap[p.invoice_id] ?? null,
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
        notes: p.notes,
      }));
    },
  },
];
