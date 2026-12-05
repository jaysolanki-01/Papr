"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/guard";

export interface DeletedInvoice {
  id: string;
  invoice_number: string | null;
  client_name_snapshot: string;
  grand_total_paise: number;
  status: string;
  deleted_at: string;
  client: { client_name: string } | { client_name: string }[] | null;
}

export interface DeletedProposal {
  id: string;
  proposal_number: string | null;
  project_title: string;
  total_paise: number;
  status: string;
  deleted_at: string;
  client: { client_name: string } | { client_name: string }[] | null;
}

export interface TrashItems {
  invoices: DeletedInvoice[];
  proposals: DeletedProposal[];
}

export async function getTrashItems(): Promise<TrashItems> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const [invoicesResult, proposalsResult] = await Promise.all([
    admin
      .from("invoices")
      .select("id, invoice_number, client_name_snapshot, grand_total_paise, status, deleted_at, client:clients(client_name)")
      .eq("company_id", profile.company_id)
      .eq("is_deleted", true)
      .order("deleted_at", { ascending: false }),
    admin
      .from("proposals")
      .select("id, proposal_number, project_title, total_paise, status, deleted_at, client:clients(client_name)")
      .eq("company_id", profile.company_id)
      .eq("is_deleted", true)
      .order("deleted_at", { ascending: false }),
  ]);

  return {
    invoices: (invoicesResult.data ?? []) as DeletedInvoice[],
    proposals: (proposalsResult.data ?? []) as DeletedProposal[],
  };
}
