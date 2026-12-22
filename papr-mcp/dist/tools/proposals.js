"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.proposalTools = void 0;
/* eslint-disable @typescript-eslint/no-explicit-any */
const zod_1 = require("zod");
const client_js_1 = require("../client.js");
exports.proposalTools = [
    {
        name: "list_proposals",
        description: "List proposals from Papr. Filter by status or client.",
        inputSchema: zod_1.z.object({
            status: zod_1.z.enum(["draft", "pending_approval", "approved", "changes_requested", "sent", "accepted", "rejected", "expired", "cancelled"]).optional(),
            client_id: zod_1.z.string().optional().describe("Filter by client UUID"),
            limit: zod_1.z.number().optional().default(50),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            let query = supabase
                .from("proposals")
                .select("id, proposal_number, project_title, proposal_date, expiry_date, status, total_paise, client_id, clients(client_name, company_name)")
                .eq("company_id", companyId)
                .eq("is_deleted", false)
                .order("proposal_date", { ascending: false });
            if (input.status)
                query = query.eq("status", input.status);
            if (input.client_id)
                query = query.eq("client_id", input.client_id);
            if (input.limit)
                query = query.limit(input.limit);
            const { data, error } = await query;
            if (error)
                throw new Error(error.message);
            return data.map((p) => ({
                id: p.id,
                number: p.proposal_number,
                title: p.project_title,
                date: p.proposal_date,
                expiry: p.expiry_date,
                status: p.status,
                total: (0, client_js_1.formatINR)(p.total_paise),
                client: p.clients?.client_name ?? null,
                company: p.clients?.company_name ?? null,
            }));
        },
    },
    {
        name: "get_proposal",
        description: "Get full details of a specific proposal including line items and content sections.",
        inputSchema: zod_1.z.object({
            proposal_id: zod_1.z.string().describe("The proposal's UUID"),
        }),
        async handler(input) {
            const { supabase, companyId } = await (0, client_js_1.getSupabase)();
            const [proposalRes, itemsRes] = await Promise.all([
                supabase
                    .from("proposals")
                    .select("*")
                    .eq("id", input.proposal_id)
                    .eq("company_id", companyId)
                    .eq("is_deleted", false)
                    .single(),
                supabase
                    .from("proposal_items")
                    .select("*")
                    .eq("proposal_id", input.proposal_id)
                    .order("sort_order"),
            ]);
            if (proposalRes.error)
                throw new Error(proposalRes.error.message);
            const p = proposalRes.data;
            return {
                ...p,
                subtotal: (0, client_js_1.formatINR)(p.subtotal_paise),
                discount_amount: (0, client_js_1.formatINR)(p.discount_amount_paise),
                tax_amount: (0, client_js_1.formatINR)(p.tax_amount_paise),
                total: (0, client_js_1.formatINR)(p.total_paise),
                items: (itemsRes.data ?? []).map((item) => ({
                    ...item,
                    rate: (0, client_js_1.formatINR)(item.rate_paise),
                    total: (0, client_js_1.formatINR)(item.total_paise),
                })),
            };
        },
    },
];
//# sourceMappingURL=proposals.js.map