"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentTools = void 0;
/* eslint-disable @typescript-eslint/no-explicit-any */
const zod_1 = require("zod");
const client_js_1 = require("../client.js");
exports.paymentTools = [
    {
        name: "list_payments",
        description: "List payments recorded in Papr. Filter by client or date range.",
        inputSchema: zod_1.z.object({
            client_id: zod_1.z.string().optional().describe("Filter by client UUID"),
            from_date: zod_1.z.string().optional().describe("Start date YYYY-MM-DD"),
            to_date: zod_1.z.string().optional().describe("End date YYYY-MM-DD"),
            limit: zod_1.z.number().optional().default(50),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("payments")
                .select("id, payment_date, amount_paise, payment_method, transaction_id, notes, clients(client_name, company_name), invoices(invoice_number)")
                .eq("company_id", companyId)
                .order("payment_date", { ascending: false });
            if (input.client_id)
                query = query.eq("client_id", input.client_id);
            if (input.from_date)
                query = query.gte("payment_date", input.from_date);
            if (input.to_date)
                query = query.lte("payment_date", input.to_date);
            if (input.limit)
                query = query.limit(input.limit);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            return data.map((p) => ({
                id: p.id,
                date: p.payment_date,
                amount: (0, client_js_1.formatINR)(p.amount_paise),
                method: p.payment_method,
                transaction_id: p.transaction_id,
                client: p.clients?.client_name ?? null,
                invoice: p.invoices?.invoice_number ?? null,
                notes: p.notes,
            }));
        },
    },
];
//# sourceMappingURL=payments.js.map