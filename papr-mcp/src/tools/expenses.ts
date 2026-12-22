/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { getSupabase, formatINR } from "../client.js";

export const expenseTools = [
  {
    name: "list_expenses",
    description: "List expenses from Papr. Filter by category or date range.",
    inputSchema: z.object({
      category: z.string().optional().describe("Filter by category name"),
      from_date: z.string().optional().describe("Start date YYYY-MM-DD"),
      to_date: z.string().optional().describe("End date YYYY-MM-DD"),
      limit: z.number().optional().default(50),
    }),
    async handler(input: { category?: string; from_date?: string; to_date?: string; limit?: number }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("expenses")
        .select("id, expense_name, category, vendor, expense_date, amount_paise, gst_amount_paise, payment_method, notes")
        .eq("company_id", companyId)
        .eq("is_archived", false)
        .order("expense_date", { ascending: false });

      if (input.category) query = query.ilike("category", `%${input.category}%`);
      if (input.from_date) query = query.gte("expense_date", input.from_date);
      if (input.to_date) query = query.lte("expense_date", input.to_date);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return (data as any[]).map((exp) => ({
        id: exp.id,
        name: exp.expense_name,
        category: exp.category,
        vendor: exp.vendor,
        date: exp.expense_date,
        amount: formatINR(exp.amount_paise),
        gst: formatINR(exp.gst_amount_paise),
        total: formatINR(exp.amount_paise + exp.gst_amount_paise),
        payment_method: exp.payment_method,
        notes: exp.notes,
      }));
    },
  },

  {
    name: "get_expense_summary",
    description: "Get total expenses grouped by category for a date range.",
    inputSchema: z.object({
      from_date: z.string().optional().describe("Start date YYYY-MM-DD"),
      to_date: z.string().optional().describe("End date YYYY-MM-DD"),
    }),
    async handler(input: { from_date?: string; to_date?: string }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("expenses")
        .select("category, amount_paise, gst_amount_paise")
        .eq("company_id", companyId)
        .eq("is_archived", false);

      if (input.from_date) query = query.gte("expense_date", input.from_date);
      if (input.to_date) query = query.lte("expense_date", input.to_date);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      const byCategory: Record<string, number> = {};
      let totalPaise = 0;

      for (const exp of (data as any[]) ?? []) {
        const cat = exp.category ?? "Uncategorised";
        const amt = exp.amount_paise + exp.gst_amount_paise;
        byCategory[cat] = (byCategory[cat] ?? 0) + amt;
        totalPaise += amt;
      }

      return {
        total: formatINR(totalPaise),
        count: data?.length ?? 0,
        by_category: Object.fromEntries(
          Object.entries(byCategory)
            .sort(([, a], [, b]) => b - a)
            .map(([cat, paise]) => [cat, formatINR(paise)])
        ),
      };
    },
  },
];
