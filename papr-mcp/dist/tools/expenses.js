"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.expenseTools = void 0;
/* eslint-disable @typescript-eslint/no-explicit-any */
const zod_1 = require("zod");
const client_js_1 = require("../client.js");
exports.expenseTools = [
    {
        name: "list_expenses",
        description: "List expenses from Papr. Filter by category or date range.",
        inputSchema: zod_1.z.object({
            category: zod_1.z.string().optional().describe("Filter by category name"),
            from_date: zod_1.z.string().optional().describe("Start date YYYY-MM-DD"),
            to_date: zod_1.z.string().optional().describe("End date YYYY-MM-DD"),
            limit: zod_1.z.number().optional().default(50),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("expenses")
                .select("id, expense_name, category, vendor, expense_date, amount_paise, gst_amount_paise, payment_method, notes")
                .eq("company_id", companyId)
                .eq("is_archived", false)
                .order("expense_date", { ascending: false });
            if (input.category)
                query = query.ilike("category", `%${input.category}%`);
            if (input.from_date)
                query = query.gte("expense_date", input.from_date);
            if (input.to_date)
                query = query.lte("expense_date", input.to_date);
            if (input.limit)
                query = query.limit(input.limit);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            return data.map((exp) => ({
                id: exp.id,
                name: exp.expense_name,
                category: exp.category,
                vendor: exp.vendor,
                date: exp.expense_date,
                amount: (0, client_js_1.formatINR)(exp.amount_paise),
                gst: (0, client_js_1.formatINR)(exp.gst_amount_paise),
                total: (0, client_js_1.formatINR)(exp.amount_paise + exp.gst_amount_paise),
                payment_method: exp.payment_method,
                notes: exp.notes,
            }));
        },
    },
    {
        name: "get_expense_summary",
        description: "Get total expenses grouped by category for a date range.",
        inputSchema: zod_1.z.object({
            from_date: zod_1.z.string().optional().describe("Start date YYYY-MM-DD"),
            to_date: zod_1.z.string().optional().describe("End date YYYY-MM-DD"),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("expenses")
                .select("category, amount_paise, gst_amount_paise")
                .eq("company_id", companyId)
                .eq("is_archived", false);
            if (input.from_date)
                query = query.gte("expense_date", input.from_date);
            if (input.to_date)
                query = query.lte("expense_date", input.to_date);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            const byCategory = {};
            let totalPaise = 0;
            for (const exp of data ?? []) {
                const cat = exp.category ?? "Uncategorised";
                const amt = exp.amount_paise + exp.gst_amount_paise;
                byCategory[cat] = (byCategory[cat] ?? 0) + amt;
                totalPaise += amt;
            }
            return {
                total: (0, client_js_1.formatINR)(totalPaise),
                count: data?.length ?? 0,
                by_category: Object.fromEntries(Object.entries(byCategory)
                    .sort(([, a], [, b]) => b - a)
                    .map(([cat, paise]) => [cat, (0, client_js_1.formatINR)(paise)])),
            };
        },
    },
];
//# sourceMappingURL=expenses.js.map