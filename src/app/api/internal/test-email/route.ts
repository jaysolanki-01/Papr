import { NextRequest, NextResponse } from "next/server";
import { personas, ALL_TEMPLATES } from "@/lib/mail/previews";
import { renderTemplate, type TemplateName } from "@/lib/mail/templates";
import { sendPaprEmail, paprMailConfigured } from "@/lib/mail/papr-mailer";


/**
 * Sends ONE sample email (made-up person) to an address you have allowed. Never touches real customers.
 * POST /api/internal/test-email  { "to": "you@example.com", "template": "welcome", "persona": "new" }
 * Needs: Authorization: Bearer CRON_SECRET, and the address listed in EMAIL_TEST_ALLOWLIST (comma-separated).
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { to?: string; template?: string; persona?: string };
  const to = (body.to ?? "").trim().toLowerCase();
  const allow = (process.env.EMAIL_TEST_ALLOWLIST ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!to || !allow.includes(to)) return NextResponse.json({ error: "That address is not in EMAIL_TEST_ALLOWLIST." }, { status: 403 });
  if (!paprMailConfigured()) return NextResponse.json({ error: "PAPR_SMTP_* variables are not set." }, { status: 503 });
  const template = ALL_TEMPLATES.find((t) => t === body.template) as TemplateName | undefined;
  if (!template) return NextResponse.json({ error: `template must be one of ${ALL_TEMPLATES.join(", ")}` }, { status: 400 });
  const now = new Date();
  const persona = personas(now).find((p) => p.id === (body.persona ?? "new")) ?? personas(now)[0];
  const email = renderTemplate(template, persona.ctx, now);
  try {
    await sendPaprEmail({ to, subject: `[TEST] ${email.subject}`, html: email.html, text: email.text, unsubscribeUrl: email.unsubscribeUrl });
  } catch {
    return NextResponse.json({ error: "Sending failed. Check the PAPR_SMTP_* settings." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
