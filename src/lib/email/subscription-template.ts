import { formatPaise } from "@/lib/billing/plans";

interface PaymentSuccessProps {
  companyName: string;
  ownerName: string;
  planName: string;
  period: "monthly" | "yearly";
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  expiresAt: string; // formatted date
  invoiceNumber: string;
  invoiceDownloadUrl: string;
}

export function buildPaymentSuccessHtml(p: PaymentSuccessProps): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Subscription Active</title></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
  <tr><td style="background:#111827;padding:28px 40px;">
    <p style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.5px;">Papr</p>
  </td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:24px;color:#111827;">Your subscription is active ✓</h1>
    <p style="margin:0 0 32px;color:#6b7280;font-size:15px;">Hi ${p.ownerName}, thanks for subscribing to Papr. Your ${p.planName} plan is now active.</p>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:24px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 4px;font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.05em;">Plan</p>
        <p style="margin:0;font-size:16px;font-weight:600;color:#111827;">${p.planName} — ${p.period === "monthly" ? "Monthly" : "Annual"}</p>
      </td></tr>
      <tr><td style="padding:0 24px 20px;">
        <p style="margin:0 0 4px;font-size:12px;color:#9ca3af;text-transform:uppercase;letter-spacing:0.05em;">Valid until</p>
        <p style="margin:0;font-size:16px;font-weight:600;color:#111827;">${p.expiresAt}</p>
      </td></tr>
      <tr><td style="padding:0 24px 20px;border-top:1px solid #e5e7eb;padding-top:16px;">
        <p style="margin:0 0 6px;font-size:14px;color:#374151;">Base amount: <strong>${formatPaise(p.baseAmount)}</strong></p>
        <p style="margin:0 0 6px;font-size:14px;color:#374151;">GST (18%): <strong>${formatPaise(p.gstAmount)}</strong></p>
        <p style="margin:0;font-size:16px;font-weight:700;color:#111827;">Total paid: ${formatPaise(p.totalAmount)}</p>
      </td></tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
      <tr>
        <td style="padding:0 8px 0 0;">
          <a href="${p.invoiceDownloadUrl}" style="display:block;text-align:center;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 20px;font-size:14px;font-weight:600;">Download GST Invoice (${p.invoiceNumber})</a>
        </td>
      </tr>
    </table>

    <p style="margin:0;color:#9ca3af;font-size:13px;">This is not an auto-renewing subscription. You'll receive a reminder 7 days before your plan expires.</p>
  </td></tr>
  <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">Papr by Sarvopaya Private Limited · Ahmedabad, Gujarat<br>GSTIN: 24ABVCS4947F1ZT</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

interface PaymentFailedProps {
  ownerName: string;
  planName: string;
  period: "monthly" | "yearly";
  retryUrl: string;
}

export function buildPaymentFailedHtml(p: PaymentFailedProps): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Payment Failed</title></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
  <tr><td style="background:#111827;padding:28px 40px;"><p style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Papr</p></td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:24px;color:#dc2626;">Payment unsuccessful</h1>
    <p style="margin:0 0 24px;color:#6b7280;font-size:15px;">Hi ${p.ownerName}, your payment for the Papr ${p.planName} ${p.period === "monthly" ? "monthly" : "annual"} plan did not go through.</p>
    <a href="${p.retryUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:14px;font-weight:600;">Try again</a>
  </td></tr>
  <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">Papr by Sarvopaya Private Limited · Ahmedabad, Gujarat</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

interface ExpiryReminderProps {
  ownerName: string;
  planName: string;
  daysLeft: number;
  expiresAt: string;
  renewUrl: string;
}

export function buildExpiryReminderHtml(p: ExpiryReminderProps): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Plan Expiring Soon</title></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
  <tr><td style="background:#111827;padding:28px 40px;"><p style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Papr</p></td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:24px;color:#d97706;">Your plan expires in ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}</h1>
    <p style="margin:0 0 8px;color:#6b7280;font-size:15px;">Hi ${p.ownerName}, your Papr ${p.planName} plan expires on <strong>${p.expiresAt}</strong>.</p>
    <p style="margin:0 0 24px;color:#6b7280;font-size:15px;">Renew now to keep uninterrupted access. Your data is never deleted.</p>
    <a href="${p.renewUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:14px;font-weight:600;">Renew plan</a>
  </td></tr>
  <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">Papr by Sarvopaya Private Limited · Ahmedabad, Gujarat</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

interface PlanExpiredProps {
  ownerName: string;
  planName: string;
  renewUrl: string;
}

export function buildPlanExpiredHtml(p: PlanExpiredProps): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Plan Expired</title></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
  <tr><td style="background:#111827;padding:28px 40px;"><p style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Papr</p></td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:24px;color:#dc2626;">Your ${p.planName} plan has expired</h1>
    <p style="margin:0 0 8px;color:#6b7280;font-size:15px;">Hi ${p.ownerName}, your Papr subscription has ended.</p>
    <p style="margin:0 0 24px;color:#6b7280;font-size:15px;">Your data is safe. Renew anytime to regain full access.</p>
    <a href="${p.renewUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 24px;font-size:14px;font-weight:600;">Renew now</a>
  </td></tr>
  <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">Papr by Sarvopaya Private Limited · Ahmedabad, Gujarat</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
