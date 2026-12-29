import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";


const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const page = (title: string, body: string, status = 200) =>
  new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:Helvetica,Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.5"><h1 style="font-size:22px">${title}</h1>${body}</body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

async function unsubscribe(token: string | null): Promise<boolean> {
  if (!token || !UUID.test(token)) return false;
  const { data } = await createAdminClient().from("email_preferences").update({ getting_started_unsubscribed: true, updated_at: new Date().toISOString() }).eq("unsubscribe_token", token).select("company_id");
  return (data?.length ?? 0) === 1;
}

/** The link in the email only shows a confirmation button (mail scanners open links, so a GET must not unsubscribe anyone). */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  if (!UUID.test(t)) return page("This link is not valid", "<p>The link may have expired. Reply to any email from us and we will sort it out.</p>", 400);
  return page("Stop the getting-started tips?", `<p>You will no longer get these tips. Account, trial, payment and security emails will still reach you.</p><form method="post" action="/api/email/unsubscribe?t=${t}"><button style="background:#ED2830;color:#fff;border:0;border-radius:8px;padding:12px 22px;font-size:16px;font-weight:bold;cursor:pointer">Stop the tips</button></form>`);
}

/** Used by the confirmation button and by mail apps' one-click unsubscribe (RFC 8058). */
export async function POST(req: NextRequest) {
  const ok = await unsubscribe(req.nextUrl.searchParams.get("t"));
  if (!ok) return page("This link is not valid", "<p>The link may have expired. Reply to any email from us and we will sort it out.</p>", 400);
  return page("Done, no more tips", "<p>You will not get the getting-started tips again. Account, trial, payment and security emails will still reach you.</p>");
}
