"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceTools = void 0;
/* eslint-disable @typescript-eslint/no-explicit-any */
const zod_1 = require("zod");
const client_js_1 = require("../client.js");
exports.invoiceTools = [
    {
        name: "list_invoices",
        description: "List invoices from Papr. Filter by status, client, or date range.",
        inputSchema: zod_1.z.object({
            status: zod_1.z.enum(["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"]).optional(),
            client_id: zod_1.z.string().optional().describe("Filter by client UUID"),
            from_date: zod_1.z.string().optional().describe("Start date YYYY-MM-DD"),
            to_date: zod_1.z.string().optional().describe("End date YYYY-MM-DD"),
            limit: zod_1.z.number().optional().default(50),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("invoices")
                .select("id, invoice_number, invoice_date, due_date, status, client_name_snapshot, grand_total_paise, amount_paid_paise, outstanding_paise")
                .eq("company_id", companyId)
                .eq("is_deleted", false)
                .order("invoice_date", { ascending: false });
            if (input.status)
                query = query.eq("status", input.status);
            if (input.client_id)
                query = query.eq("client_id", input.client_id);
            if (input.from_date)
                query = query.gte("invoice_date", input.from_date);
            if (input.to_date)
                query = query.lte("invoice_date", input.to_date);
            if (input.limit)
                query = query.limit(input.limit);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            return data.map((inv) => ({
                id: inv.id,
                number: inv.invoice_number,
                date: inv.invoice_date,
                due_date: inv.due_date,
                status: inv.status,
                client: inv.client_name_snapshot,
                total: (0, client_js_1.formatINR)(inv.grand_total_paise),
                paid: (0, client_js_1.formatINR)(inv.amount_paid_paise),
                outstanding: (0, client_js_1.formatINR)(inv.outstanding_paise),
            }));
        },
    },
    {
        name: "get_invoice",
        description: "Get full details of a specific invoice including all line items.",
        inputSchema: zod_1.z.object({
            invoice_id: zod_1.z.string().describe("The invoice's UUID"),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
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
            if (invRes.error)
                throw new Error(invRes.error.message);
            const inv = invRes.data;
            return {
                ...inv,
                grand_total: (0, client_js_1.formatINR)(inv.grand_total_paise),
                amount_paid: (0, client_js_1.formatINR)(inv.amount_paid_paise),
                outstanding: (0, client_js_1.formatINR)(inv.outstanding_paise),
                items: (itemsRes.data ?? []).map((item) => ({
                    ...item,
                    rate: (0, client_js_1.formatINR)(item.rate_paise),
                    total: (0, client_js_1.formatINR)(item.total_paise),
                })),
            };
        },
    },
    {
        name: "get_invoice_summary",
        description: "Get financial summary — total invoiced, collected, and outstanding amounts.",
        inputSchema: zod_1.z.object({
            from_date: zod_1.z.string().optional().describe("Start date YYYY-MM-DD"),
            to_date: zod_1.z.string().optional().describe("End date YYYY-MM-DD"),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("invoices")
                .select("status, grand_total_paise, amount_paid_paise, outstanding_paise")
                .eq("company_id", companyId)
                .eq("is_deleted", false)
                .neq("status", "cancelled");
            if (input.from_date)
                query = query.gte("invoice_date", input.from_date);
            if (input.to_date)
                query = query.lte("invoice_date", input.to_date);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            let totalInvoiced = 0, totalCollected = 0, totalOutstanding = 0;
            const countByStatus = {};
            for (const inv of data ?? []) {
                totalInvoiced += inv.grand_total_paise;
                totalCollected += inv.amount_paid_paise;
                totalOutstanding += inv.outstanding_paise;
                countByStatus[inv.status] = (countByStatus[inv.status] ?? 0) + 1;
            }
            return {
                total_invoiced: (0, client_js_1.formatINR)(totalInvoiced),
                total_collected: (0, client_js_1.formatINR)(totalCollected),
                total_outstanding: (0, client_js_1.formatINR)(totalOutstanding),
                count_by_status: countByStatus,
                total_invoices: data?.length ?? 0,
            };
        },
    },
];
//# sourceMappingURL=invoices.js.map