interface ProposalReminderData {
  proposalNumber: string;
  clientName: string;
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  projectTitle: string;
  expiryDate: string | null;
  totalAmount: string;
  pdfUrl: string;
  daysUntilExpiry: number | null;
}

interface InvoiceReminderData {
  invoiceNumber: string;
  dueSoon?: number | null;
  clientName: string;
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  dueDate: string;
  grandTotal: string;
  outstanding: string;
  daysOverdue: number;
  pdfUrl: string;
  upiId?: string | null;
}

export function buildProposalReminderHtml(d: ProposalReminderData): string {
  const isExpiringSoon = d.daysUntilExpiry !== null && d.daysUntilExpiry <= 3;
  const urgencyColor = isExpiringSoon ? "#ef4444" : "#f59e0b";
  const urgencyLabel = d.daysUntilExpiry === 0
    ? "Expires Today"
    : d.daysUntilExpiry === 1
      ? "Expires Tomorrow"
      : d.daysUntilExpiry !== null && d.daysUntilExpiry > 0
        ? `Expires in ${d.daysUntilExpiry} days`
        : "Pending Response";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Proposal Reminder — ${d.proposalNumber}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:40px auto;">
  <tr><td style="background:#1a1a1a;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Header -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#1a1210;padding:28px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#fff;">${d.companyName}</p>
          <p style="margin:6px 0 0;font-size:13px;color:#999;">Following up on your proposal</p>
        </td>
        <td style="background:#1a1210;padding:28px 32px;text-align:right;border-bottom:1px solid #2a2a2a;">
          <span style="display:inline-block;padding:4px 10px;background:${urgencyColor}22;color:${urgencyColor};border-radius:20px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;">${urgencyLabel}</span>
        </td>
      </tr>
    </table>

    <!-- Proposal details -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#ccc;line-height:1.6;">Hello ${d.clientName},<br><br>We wanted to follow up on the proposal we sent you. Please review it at your earliest convenience.</p>

          <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Proposal Number</p>
          <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#fff;">${d.proposalNumber}</p>

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="width:50%;padding-bottom:16px;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Project</p>
                <p style="margin:0;font-size:14px;font-weight:600;color:#e5e5e5;">${d.projectTitle}</p>
              </td>
              <td style="width:50%;padding-bottom:16px;text-align:right;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Prepared For</p>
                <p style="margin:0;font-size:14px;color:#e5e5e5;">${d.clientName}</p>
              </td>
            </tr>
          </table>

          <!-- Total -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#111;border-radius:8px;margin:8px 0 20px;">
            <tr>
              <td style="padding:20px 24px;">
                <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Investment</p>
                <p style="margin:0;font-size:28px;font-weight:700;color:#fff;">${d.totalAmount}</p>
              </td>
              ${d.expiryDate ? `<td style="padding:20px 24px;text-align:right;">
                <p style="margin:0 0 4px;font-size:11px;color:#888;">Valid Until</p>
                <p style="margin:0;font-size:14px;color:${urgencyColor};font-weight:600;">${d.expiryDate}</p>
              </td>` : ""}
            </tr>
          </table>

          <!-- CTA -->
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="text-align:center;padding-bottom:20px;">
                <a href="${d.pdfUrl}" style="display:inline-block;padding:12px 28px;background:#c0392b;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">View Proposal</a>
              </td>
            </tr>
          </table>

          <p style="margin:0;font-size:13px;color:#666;text-align:center;">Questions? Reply to this email or reach us at ${d.companyEmail ?? d.companyPhone ?? d.companyName}.</p>
        </td>
      </tr>
    </table>

    <!-- Footer -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:16px 32px;border-top:1px solid #2a2a2a;text-align:center;">
          <p style="margin:0;font-size:12px;color:#666;">${d.companyName}${d.companyEmail ? ` · ${d.companyEmail}` : ""}${d.companyPhone ? ` · ${d.companyPhone}` : ""}</p>
        </td>
      </tr>
    </table>

  </td></tr>
</table>
</body>
</html>`;
}

export function buildInvoiceReminderHtml(d: InvoiceReminderData): string {
  const isDueSoon = d.dueSoon != null && d.dueSoon > 0;
  const isDueToday = d.daysOverdue === 0 && !isDueSoon;
  const overdueColor = isDueSoon ? "#f59e0b" : "#ef4444";
  const statusLabel = isDueSoon
    ? d.dueSoon === 1 ? "Due Tomorrow" : `Due in ${d.dueSoon} Days`
    : isDueToday
      ? "Due Today"
      : d.daysOverdue === 1 ? "1 Day Overdue" : `${d.daysOverdue} Days Overdue`;
  const bodyText = isDueSoon
    ? `This is a reminder that the following invoice is due soon. Kindly arrange payment before the due date.`
    : isDueToday
      ? `This is a reminder that the following invoice is due today. Please arrange payment at your earliest convenience.`
      : `This is a friendly reminder that the following invoice is overdue. Kindly arrange payment at your earliest convenience.`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Payment Reminder — ${d.invoiceNumber}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:40px auto;">
  <tr><td style="background:#1a1a1a;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Header -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#1a1010;padding:28px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#fff;">${d.companyName}</p>
          <p style="margin:6px 0 0;font-size:13px;color:#999;">Payment reminder</p>
        </td>
        <td style="background:#1a1010;padding:28px 32px;text-align:right;border-bottom:1px solid #2a2a2a;">
          <span style="display:inline-block;padding:4px 10px;background:${overdueColor}22;color:${overdueColor};border-radius:20px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;">${statusLabel}</span>
        </td>
      </tr>
    </table>

    <!-- Invoice details -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:15px;color:#ccc;line-height:1.6;">Hello ${d.clientName},<br><br>${bodyText}</p>

          <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Invoice Number</p>
          <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#fff;">${d.invoiceNumber}</p>

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="width:50%;padding-bottom:16px;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Bill To</p>
                <p style="margin:0;font-size:14px;font-weight:600;color:#e5e5e5;">${d.clientName}</p>
              </td>
              <td style="width:50%;padding-bottom:16px;text-align:right;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Due Date</p>
                <p style="margin:0;font-size:14px;color:${overdueColor};font-weight:600;">${d.dueDate}</p>
              </td>
            </tr>
          </table>

          <!-- Amount -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#111;border-radius:8px;margin:8px 0 20px;">
            <tr>
              <td style="padding:20px 24px;">
                <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Outstanding Amount</p>
                <p style="margin:0;font-size:28px;font-weight:700;color:${overdueColor};">${d.outstanding}</p>
              </td>
              <td style="padding:20px 24px;text-align:right;">
                <p style="margin:0 0 4px;font-size:11px;color:#888;">Invoice Total</p>
                <p style="margin:0;font-size:14px;color:#e5e5e5;font-weight:600;">${d.grandTotal}</p>
              </td>
            </tr>
          </table>

          <!-- CTA -->
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="text-align:center;padding-bottom:20px;">
                <a href="${d.pdfUrl}" style="display:inline-block;padding:12px 28px;background:#c0392b;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">View Invoice</a>
              </td>
            </tr>
          </table>

          ${d.upiId ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#111;border-radius:8px;margin-bottom:20px;">
            <tr>
              <td style="padding:16px 20px;">
                <p style="margin:0 0 4px;font-size:12px;color:#888;">Pay via UPI</p>
                <p style="margin:0;font-size:14px;font-weight:600;color:#e5e5e5;">${d.upiId}</p>
              </td>
            </tr>
          </table>` : ""}

          <p style="margin:0;font-size:13px;color:#666;text-align:center;">Questions? Reply to this email or reach us at ${d.companyEmail ?? d.companyPhone ?? d.companyName}.</p>
        </td>
      </tr>
    </table>

    <!-- Footer -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:16px 32px;border-top:1px solid #2a2a2a;text-align:center;">
          <p style="margin:0;font-size:12px;color:#666;">${d.companyName}${d.companyEmail ? ` · ${d.companyEmail}` : ""}${d.companyPhone ? ` · ${d.companyPhone}` : ""}</p>
        </td>
      </tr>
    </table>

  </td></tr>
</table>
</body>
</html>`;
}
