/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { getSupabase, formatINR } from "../client.js";

export const proposalTools = [
  {
    name: "list_proposals",
    description: "List proposals from Papr. Filter by status or client.",
    inputSchema: z.object({
      status: z.enum(["draft", "pending_approval", "approved", "changes_requested", "sent", "accepted", "rejected", "expired", "cancelled"]).optional(),
      client_id: z.string().optional().describe("Filter by client UUID"),
      limit: z.number().optional().default(50),
    }),
    async handler(input: { status?: string; client_id?: string; limit?: number }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("proposals")
        .select("id, proposal_number, project_title, proposal_date, expiry_date, status, total_paise, client_id, clients(client_name, company_name)")
        .eq("company_id", companyId)
        .eq("is_deleted", false)
        .order("proposal_date", { ascending: false });

      if (input.status) query = query.eq("status", input.status);
      if (input.client_id) query = query.eq("client_id", input.client_id);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return (data as any[]).map((p) => ({
        id: p.id,
        number: p.proposal_number,
        title: p.project_title,
        date: p.proposal_date,
        expiry: p.expiry_date,
        status: p.status,
        total: formatINR(p.total_paise),
        client: p.clients?.client_name ?? null,
        company: p.clients?.company_name ?? null,
      }));
    },
  },

  {
    name: "get_proposal",
    description: "Get full details of a specific proposal including line items and content sections.",
    inputSchema: z.object({
      proposal_id: z.string().describe("The proposal's UUID"),
    }),
    async handler(input: { proposal_id: string }) {
      const { supabase, companyId } = await getSupabase();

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

      if (proposalRes.error) throw new Error(proposalRes.error.message);
      const p = proposalRes.data as any;

      return {
        ...p,
        subtotal: formatINR(p.subtotal_paise),
        discount_amount: formatINR(p.discount_amount_paise),
        tax_amount: formatINR(p.tax_amount_paise),
        total: formatINR(p.total_paise),
        items: (itemsRes.data as any[] ?? []).map((item) => ({
          ...item,
          rate: formatINR(item.rate_paise),
          total: formatINR(item.total_paise),
        })),
      };
    },
  },
];
