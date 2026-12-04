interface InvoiceEmailData {
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  invoiceDate: string;
  dueDate: string | null;
  grandTotal: string;
  amountPaid: string;
  outstanding: string;
  status: string;
  pdfUrl: string;
  upiId?: string | null;
}

export function buildInvoiceEmailHtml(d: InvoiceEmailData): string {
  const statusColor =
    d.status === "overdue" ? "#ef4444" :
    d.status === "paid" ? "#22c55e" :
    "#f59e0b";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Invoice ${d.invoiceNumber}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:40px auto;">
  <tr><td style="background:#1a1a1a;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Header -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#1f1210;padding:28px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#fff;">${d.companyName}</p>
          <p style="margin:6px 0 0;font-size:13px;color:#999;">Invoice from ${d.companyName}</p>
        </td>
        <td style="background:#1f1210;padding:28px 32px;text-align:right;border-bottom:1px solid #2a2a2a;">
          <span style="display:inline-block;padding:4px 10px;background:${statusColor}22;color:${statusColor};border-radius:20px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;">${d.status.replace(/_/g, " ")}</span>
        </td>
      </tr>
    </table>

    <!-- Invoice details -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Invoice Number</p>
          <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#fff;">${d.invoiceNumber}</p>

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="width:50%;padding-bottom:16px;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Bill To</p>
                <p style="margin:0;font-size:14px;font-weight:600;color:#e5e5e5;">${d.clientName}</p>
              </td>
              <td style="width:50%;padding-bottom:16px;text-align:right;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Invoice Date</p>
                <p style="margin:0;font-size:14px;color:#e5e5e5;">${d.invoiceDate}</p>
              </td>
            </tr>
            ${d.dueDate ? `<tr>
              <td></td>
              <td style="text-align:right;padding-bottom:16px;">
                <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Due Date</p>
                <p style="margin:0;font-size:14px;color:#e5e5e5;">${d.dueDate}</p>
              </td>
            </tr>` : ""}
          </table>

          <!-- Amount -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#111;border-radius:8px;margin:8px 0 20px;">
            <tr>
              <td style="padding:20px 24px;">
                <p style="margin:0 0 4px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:.5px;">Grand Total</p>
                <p style="margin:0;font-size:28px;font-weight:700;color:#fff;">${d.grandTotal}</p>
              </td>
              <td style="padding:20px 24px;text-align:right;">
                <p style="margin:0 0 4px;font-size:11px;color:#888;">Paid</p>
                <p style="margin:0 0 8px;font-size:14px;color:#22c55e;font-weight:600;">${d.amountPaid}</p>
                <p style="margin:0 0 4px;font-size:11px;color:#888;">Outstanding</p>
                <p style="margin:0;font-size:14px;color:#f59e0b;font-weight:600;">${d.outstanding}</p>
              </td>
            </tr>
          </table>

          <!-- CTA -->
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="text-align:center;padding-bottom:20px;">
                <a href="${d.pdfUrl}" style="display:inline-block;padding:12px 28px;background:#e53e1e;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Download Invoice PDF</a>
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

export function buildInvoiceWhatsAppText(d: {
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  grandTotal: string;
  outstanding: string;
  dueDate: string | null;
  upiId?: string | null;
  pdfUrl: string;
}): string {
  const lines = [
    `Hello ${d.clientName},`,
    ``,
    `Here is your invoice from *${d.companyName}*:`,
    ``,
    `📄 *Invoice:* ${d.invoiceNumber}`,
    `💰 *Amount:* ${d.grandTotal}`,
    `⏳ *Outstanding:* ${d.outstanding}`,
  ];
  if (d.dueDate) lines.push(`📅 *Due Date:* ${d.dueDate}`);
  if (d.upiId) {
    lines.push(``);
    lines.push(`💳 *Pay via UPI:* ${d.upiId}`);
  }
  lines.push(``);
  lines.push(`📥 *Download Invoice:* ${d.pdfUrl}`);
  lines.push(``);
  lines.push(`Thank you for your business!`);
  return lines.join("\n");
}
