export interface MonthlyReportData {
  monthLabel: string;
  companyName: string;
  ownerName: string;
  appUrl: string;
  // Financial
  invoicedPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  // Invoices this month
  invoicesIssued: number;
  invoicesPaid: number;
  invoicesOverdue: number;
  // Proposals this month
  proposalsCreated: number;
  proposalsAccepted: number;
  // Clients
  newClients: number;
}

function fmt(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function statTile(label: string, value: string, accent: string): string {
  return `
    <td style="width:50%;padding:8px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="background:#242424;border:1px solid #333;border-radius:8px;padding:16px 18px;">
            <p style="margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.7px;color:#888;">${label}</p>
            <p style="margin:0;font-size:20px;font-weight:700;color:${accent};">${value}</p>
          </td>
        </tr>
      </table>
    </td>`;
}

function countTile(label: string, value: number, accent: string): string {
  return statTile(label, String(value), accent);
}

export function buildMonthlyReportHtml(d: MonthlyReportData): string {
  const collectionRate = d.invoicedPaise > 0
    ? Math.round((d.collectedPaise / d.invoicedPaise) * 100)
    : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Monthly Report — ${d.monthLabel}</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:40px auto;">
  <tr><td style="background:#1a1a1a;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Header -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#1a1a2e 0%,#16213e 100%);padding:32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#6366f1;">Monthly Business Report</p>
          <p style="margin:0;font-size:26px;font-weight:700;color:#fff;">${d.monthLabel}</p>
          <p style="margin:8px 0 0;font-size:13px;color:#aaa;">
            Hi ${d.ownerName}, here's how <strong style="color:#e5e5e5;">${d.companyName}</strong> performed this month.
          </p>
        </td>
      </tr>
    </table>

    <!-- Financial Overview -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:24px 24px 8px;">
          <p style="margin:0 0 14px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.6px;color:#888;">Financial Overview</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              ${statTile("Total Invoiced", fmt(d.invoicedPaise), "#a5b4fc")}
              ${statTile("Collected", fmt(d.collectedPaise), "#34d399")}
            </tr>
            <tr>
              ${statTile("Outstanding", fmt(d.outstandingPaise), "#fb923c")}
              ${statTile("Collection Rate", `${collectionRate}%`, collectionRate >= 80 ? "#34d399" : collectionRate >= 50 ? "#fbbf24" : "#f87171")}
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Divider -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="padding:0 24px;"><div style="border-top:1px solid #2a2a2a;margin:16px 0;"></div></td></tr>
    </table>

    <!-- Invoices this month -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:8px 24px 8px;">
          <p style="margin:0 0 14px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.6px;color:#888;">Invoices This Month</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              ${countTile("Issued", d.invoicesIssued, "#a5b4fc")}
              ${countTile("Paid", d.invoicesPaid, "#34d399")}
            </tr>
            <tr>
              ${countTile("Overdue", d.invoicesOverdue, d.invoicesOverdue > 0 ? "#f87171" : "#888")}
              ${countTile("New Clients", d.newClients, "#fbbf24")}
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Divider -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="padding:0 24px;"><div style="border-top:1px solid #2a2a2a;margin:16px 0;"></div></td></tr>
    </table>

    <!-- Proposals this month -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:8px 24px 8px;">
          <p style="margin:0 0 14px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.6px;color:#888;">Proposals This Month</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              ${countTile("Created", d.proposalsCreated, "#a5b4fc")}
              ${countTile("Accepted", d.proposalsAccepted, "#34d399")}
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- CTA -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:24px 32px 32px;text-align:center;">
          <a href="${d.appUrl}/dashboard"
             style="display:inline-block;padding:12px 28px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;letter-spacing:.2px;">
            View Full Dashboard →
          </a>
        </td>
      </tr>
    </table>

    <!-- Footer -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#141414;padding:20px 32px;border-top:1px solid #2a2a2a;text-align:center;">
          <p style="margin:0;font-size:11px;color:#555;">
            This report was automatically generated for ${d.companyName}.<br />
            Manage your reports at <a href="${d.appUrl}/settings" style="color:#6366f1;text-decoration:none;">${d.appUrl}/settings</a>
          </p>
        </td>
      </tr>
    </table>

  </td></tr>
</table>
</body>
</html>`;
}
