import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

// GET — return current token (or null)
export async function GET() {
  const profile = await getAuthenticatedProfile();

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("mcp_tokens")
    .select("token, created_at, last_used_at")
    .eq("user_id", profile.id)
    .single();

  return NextResponse.json({ token: data ?? null });
}

// POST — create or rotate token
export async function POST() {
  const profile = await getAuthenticatedProfile();

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("mcp_tokens")
    .upsert(
      { user_id: profile.id, company_id: profile.company_id, token: crypto.randomUUID() },
      { onConflict: "user_id" }
    )
    .select("token, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ token: data });
}

// DELETE — revoke token
export async function DELETE() {
  const profile = await getAuthenticatedProfile();

  const supabase = createAdminClient();
  await supabase.from("mcp_tokens").delete().eq("user_id", profile.id);

  return NextResponse.json({ ok: true });
}
