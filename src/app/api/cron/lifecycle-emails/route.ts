import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailsEnabled, processCompany } from "@/lib/mail/lifecycle-sender";


/**
 * Daily trial emails. Scheduled in vercel.json for 03:30 UTC = 09:00 India time (Asia/Kolkata).
 * Secured by CRON_SECRET. Add ?dry=1 to see what would be sent without sending or writing anything.
 * Nothing is sent unless LIFECYCLE_EMAILS_ENABLED=true.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const admin = createAdminClient();
  const now = new Date();
  const { data: companies, error } = await admin.from("companies").select("id").eq("plan", "trial");
  if (error) return NextResponse.json({ error: "Could not load companies" }, { status: 500 });

  const summary: Record<string, number> = {};
  const details: { company: string; type: string; outcome: string }[] = [];
  for (const c of companies ?? []) {
    try {
      for (const r of await processCompany(admin, c.id as string, now, dryRun)) {
        summary[r.outcome] = (summary[r.outcome] ?? 0) + 1;
        details.push({ company: String(c.id).slice(0, 8), type: r.type, outcome: r.outcome });
      }
    } catch (e) {
      summary.error = (summary.error ?? 0) + 1;
      console.error("[lifecycle-emails] company failed", { company: String(c.id).slice(0, 8), message: e instanceof Error ? e.message.slice(0, 120) : "unknown" });
    }
  }
  return NextResponse.json({ enabled: emailsEnabled(), dryRun, companies: companies?.length ?? 0, summary, details });
}
