/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { getSupabase } from "../client.js";

export const clientTools = [
  {
    name: "list_clients",
    description: "List all clients in Papr. Optionally filter by name or archived status.",
    inputSchema: z.object({
      search: z.string().optional().describe("Filter by client name or company name"),
      include_archived: z.boolean().optional().default(false).describe("Include archived clients"),
      limit: z.number().optional().default(50).describe("Max results (default 50)"),
    }),
    async handler(input: { search?: string; include_archived?: boolean; limit?: number }) {
      const { supabase, companyId } = await getSupabase();

      let query = supabase
        .from("clients")
        .select("id, client_name, company_name, email, phone, city, state, gstin, is_archived, created_at")
        .eq("company_id", companyId)
        .eq("is_deleted", false)
        .order("client_name");

      if (!input.include_archived) query = query.eq("is_archived", false);
      if (input.search) query = query.or(`client_name.ilike.%${input.search}%,company_name.ilike.%${input.search}%`);
      if (input.limit) query = query.limit(input.limit);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return (data as any[]).map((c) => ({
        id: c.id,
        name: c.client_name,
        company: c.company_name,
        email: c.email,
        phone: c.phone,
        location: [c.city, c.state].filter(Boolean).join(", ") || null,
        gstin: c.gstin,
        archived: c.is_archived,
        created_at: c.created_at,
      }));
    },
  },

  {
    name: "get_client",
    description: "Get full details of a specific client by ID.",
    inputSchema: z.object({
      client_id: z.string().describe("The client's UUID"),
    }),
    async handler(input: { client_id: string }) {
      const { supabase, companyId } = await getSupabase();

      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("id", input.client_id)
        .eq("company_id", companyId)
        .eq("is_deleted", false)
        .single();

      if (error) throw new Error(error.message);
      return data;
    },
  },
];
