import nodemailer from "nodemailer";

/**
 * Papr's own mail, sent from sam@paprnow.in. It uses only these environment variables and never a customer's SMTP settings.
 *   PAPR_SMTP_HOST, PAPR_SMTP_PORT, PAPR_SMTP_USER, PAPR_SMTP_PASS
 *   PAPR_MAIL_FROM_EMAIL (default sam@paprnow.in), PAPR_MAIL_FROM_NAME (default "Sam from Papr"), PAPR_MAIL_REPLY_TO (default support@paprnow.in)
 */
export function paprMailConfigured(): boolean {
  return Boolean(process.env.PAPR_SMTP_HOST && process.env.PAPR_SMTP_USER && process.env.PAPR_SMTP_PASS);
}

export interface OutgoingEmail { to: string; subject: string; html: string; text: string; unsubscribeUrl?: string }

export async function sendPaprEmail(m: OutgoingEmail): Promise<void> {
  if (!paprMailConfigured()) throw new Error("Papr mail is not configured (PAPR_SMTP_* variables are missing).");
  const port = Number(process.env.PAPR_SMTP_PORT ?? 465);
  const transporter = nodemailer.createTransport({
    host: process.env.PAPR_SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.PAPR_SMTP_USER, pass: process.env.PAPR_SMTP_PASS },
  });
  const fromEmail = process.env.PAPR_MAIL_FROM_EMAIL ?? "sam@paprnow.in";
  await transporter.sendMail({
    from: { name: process.env.PAPR_MAIL_FROM_NAME ?? "Sam from Papr", address: fromEmail },
    replyTo: process.env.PAPR_MAIL_REPLY_TO ?? "support@paprnow.in",
    to: m.to,
    subject: m.subject,
    html: m.html,
    text: m.text,
    headers: m.unsubscribeUrl
      ? { "List-Unsubscribe": `<${m.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
      : undefined,
  });
}
