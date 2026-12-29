import { esc } from "./format";

export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in").replace(/\/$/, "");
export const PRIVACY_URL = "https://www.paprnow.in/privacy";
export const ADDRESS = "Sarvopaya Private Limited, PNTC, C-1102, Times Of India Press Rd, Vejalpur, Ahmedabad, Gujarat 380015";
const ACCENT = "#ED2830";

export interface EmailSpec {
  subject: string;
  /** Hidden preview text shown by mail apps next to the subject. */
  preheader: string;
  greeting: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  afterButton?: string[];
  unsubscribeUrl?: string;
}
export interface RenderedEmail { subject: string; html: string; text: string; unsubscribeUrl?: string }

const P = "margin:0 0 16px;font-size:16px;line-height:1.55;color:#1a1a1a;";

/** One structure produces both the HTML and the plain-text version, so they never drift apart. */
export function renderEmail(s: EmailSpec): RenderedEmail {
  const paras = (list: string[]) => list.map((p) => `<p style="${P}">${esc(p)}</p>`).join("");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(s.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(s.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Helvetica,Arial,sans-serif;">
<tr><td style="background:#000000;padding:22px 28px;border-bottom:3px solid ${ACCENT};"><img src="${APP_URL}/email-logo.png" width="120" alt="Papr" style="display:block;border:0;height:auto;"></td></tr>
<tr><td style="padding:28px;">
<p style="${P}">${esc(s.greeting)}</p>
${paras(s.paragraphs)}
${s.button ? `<p style="margin:24px 0;"><a href="${esc(s.button.url)}" style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:8px;">${esc(s.button.label)}</a></p>` : ""}
${paras(s.afterButton ?? [])}
<p style="${P}margin-bottom:0;">Sam</p>
</td></tr>
<tr><td style="padding:18px 28px;background:#fafafa;border-top:1px solid #eeeeee;font-size:12px;line-height:1.5;color:#6b6b6b;">
${esc(ADDRESS)}<br>
<a href="${PRIVACY_URL}" style="color:#6b6b6b;">Privacy Policy</a>${s.unsubscribeUrl ? ` · <a href="${esc(s.unsubscribeUrl)}" style="color:#6b6b6b;">Stop these tips</a>` : ""}
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    s.greeting,
    "",
    ...s.paragraphs.flatMap((p) => [p, ""]),
    ...(s.button ? [`${s.button.label}: ${s.button.url}`, ""] : []),
    ...(s.afterButton ?? []).flatMap((p) => [p, ""]),
    "Sam",
    "",
    "--",
    ADDRESS,
    `Privacy Policy: ${PRIVACY_URL}`,
    ...(s.unsubscribeUrl ? [`Stop these tips: ${s.unsubscribeUrl}`] : []),
  ].join("\n");

  return { subject: s.subject, html, text, unsubscribeUrl: s.unsubscribeUrl };
}

/** Everything above the footer, for the "under 120 words" check. */
export function bodyWordCount(s: EmailSpec): number {
  const t = [s.greeting, ...s.paragraphs, s.button?.label ?? "", ...(s.afterButton ?? []), "Sam"].join(" ");
  return t.split(/\s+/).filter(Boolean).length;
}
