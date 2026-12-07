interface ProposalEmailData {
  proposalNumber: string | null;
  clientName: string;
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  projectTitle: string;
  proposalDate: string;
  expiryDate: string | null;
  totalAmount: string;
  pdfUrl: string;
}

export function buildProposalEmailHtml(d: ProposalEmailData): string {
  const ref = d.proposalNumber ? `Proposal ${d.proposalNumber}` : "Proposal";
  const expiry = d.expiryDate
    ? `<p style="margin:0 0 6px;font-size:13px;color:#aaa;">Valid until: <strong style="color:#e5e5e5;">${d.expiryDate}</strong></p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${ref}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f0f;padding:40px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#1a1a1a;border-radius:8px;overflow:hidden;">

      <!-- Header -->
      <tr><td style="padding:28px 36px;border-bottom:1px solid #2a2a2a;">
        <p style="margin:0;font-size:13px;color:#888;letter-spacing:1px;">${d.companyName.toUpperCase()}</p>
        <h1 style="margin:6px 0 0;font-size:22px;font-weight:700;color:#fff;">${ref}</h1>
      </td></tr>

      <!-- Greeting -->
      <tr><td style="padding:28px 36px 0;">
        <p style="margin:0 0 14px;font-size:15px;color:#e5e5e5;">Dear ${d.clientName},</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#aaa;">
          Please find attached the proposal for <strong style="color:#e5e5e5;">${d.projectTitle}</strong>.
          We look forward to working with you.
        </p>
      </td></tr>

      <!-- Summary box -->
      <tr><td style="padding:0 36px 24px;">
        <div style="background:#252525;border-radius:6px;padding:20px 24px;">
          <p style="margin:0 0 6px;font-size:13px;color:#aaa;">Proposal Date: <strong style="color:#e5e5e5;">${d.proposalDate}</strong></p>
          ${expiry}
          <p style="margin:16px 0 0;font-size:22px;font-weight:700;color:#fff;">Total: ${d.totalAmount}</p>
        </div>
      </td></tr>

      <!-- CTA -->
      <tr><td style="padding:0 36px 32px;">
        <a href="${d.pdfUrl}"
           style="display:inline-block;background:#fff;color:#111;font-size:14px;font-weight:600;padding:12px 28px;border-radius:6px;text-decoration:none;">
          View / Download PDF
        </a>
      </td></tr>

      <!-- Footer -->
      <tr><td style="padding:20px 36px;border-top:1px solid #2a2a2a;">
        <p style="margin:0;font-size:13px;color:#555;">${d.companyName}${d.companyEmail ? " · " + d.companyEmail : ""}${d.companyPhone ? " · " + d.companyPhone : ""}</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}
