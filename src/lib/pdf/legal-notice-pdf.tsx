import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import { fmtCurrency, fmtDate } from "./helpers";
import type { Invoice, Company, CompanySettings } from "@/types";
import { INTER_REGULAR_B64, INTER_BOLD_B64 } from "./inter-font-data";

Font.register({
  family: "Inter",
  fonts: [
    { src: INTER_REGULAR_B64 },
    { src: INTER_BOLD_B64, fontWeight: "bold" },
  ],
});
Font.registerHyphenationCallback((w) => [w]);

const BLACK = "#1a1a1a";
const MUTED = "#64748b";
const BORDER = "#cbd5e1";
const RED = "#C0392B";

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9, color: BLACK, paddingHorizontal: 52, paddingVertical: 48 },
  heading: { fontSize: 14, fontWeight: "bold", textAlign: "center", marginBottom: 4 },
  subheading: { fontSize: 9, textAlign: "center", color: MUTED, marginBottom: 20 },
  section: { marginBottom: 14 },
  label: { fontSize: 8, color: MUTED, marginBottom: 2, fontWeight: "bold", textTransform: "uppercase", letterSpacing: 0.5 },
  value: { fontSize: 9, lineHeight: 1.5 },
  bold: { fontWeight: "bold" },
  divider: { borderBottom: `1px solid ${BORDER}`, marginVertical: 14 },
  redAccent: { backgroundColor: RED, height: 3, marginBottom: 20 },
  bodyText: { fontSize: 9, lineHeight: 1.7, marginBottom: 8 },
  indent: { marginLeft: 16, marginBottom: 6 },
  noticeBox: { border: `1.5px solid ${RED}`, borderRadius: 4, padding: 12, marginVertical: 14 },
  noticeTitle: { fontSize: 10, fontWeight: "bold", color: RED, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  disclaimer: { fontSize: 7.5, color: MUTED, lineHeight: 1.5, marginTop: 24, borderTop: `1px solid ${BORDER}`, paddingTop: 10 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  col: { flex: 1 },
  signatory: { marginTop: 36, alignItems: "flex-end" },
  sigLine: { borderTop: `1px solid ${BLACK}`, width: 160, marginBottom: 4 },
  sigName: { fontWeight: "bold", fontSize: 9 },
  sigTitle: { fontSize: 8, color: MUTED },
});

export interface LegalNoticeData {
  company: Company;
  settings: CompanySettings;
  invoice: Invoice;
  noticePeriodDays: number;
  noticeDate: string;
  advocateName?: string | null;
  advocateBarNo?: string | null;
  legalAddress?: string | null;
}

function companyAddress(c: Company): string {
  return [c.address_line1, c.address_line2, c.city, c.state, c.pincode]
    .filter(Boolean)
    .join(", ");
}

export function LegalNoticePdf({ data }: { data: LegalNoticeData }) {
  const { company, settings, invoice, noticePeriodDays, noticeDate, advocateName, advocateBarNo, legalAddress } = data;

  const respondByDate = new Date(noticeDate);
  respondByDate.setDate(respondByDate.getDate() + noticePeriodDays);
  const respondBy = fmtDate(respondByDate.toISOString());
  const outstanding = fmtCurrency(invoice.outstanding_paise);
  const hasAdvocate = advocateName && advocateName.trim();
  const senderAddress = legalAddress || companyAddress(company);
  const noticeRef = `LN/${invoice.invoice_number?.replace(/[^A-Z0-9]/gi, "-") ?? "REF"}/${new Date(noticeDate).getFullYear()}`;

  return (
    <Document title={`Legal Notice — ${invoice.invoice_number}`}>
      <Page size="A4" style={s.page}>
        {/* Red top bar */}
        <View style={s.redAccent} />

        {/* Header */}
        <Text style={s.heading}>LEGAL NOTICE</Text>
        <Text style={s.subheading}>
          Ref: {noticeRef} | Date: {fmtDate(noticeDate)}
        </Text>

        <View style={s.divider} />

        {/* From / To */}
        <View style={[s.row, s.section]}>
          <View style={s.col}>
            <Text style={s.label}>From</Text>
            <Text style={[s.value, s.bold]}>{company.name}</Text>
            {senderAddress ? <Text style={s.value}>{senderAddress}</Text> : null}
            {company.gstin ? <Text style={s.value}>GSTIN: {company.gstin}</Text> : null}
            {company.pan ? <Text style={s.value}>PAN: {company.pan}</Text> : null}
            {company.email ? <Text style={s.value}>{company.email}</Text> : null}
            {hasAdvocate && (
              <>
                <Text style={[s.value, { marginTop: 6 }]}>Through Advocate:</Text>
                <Text style={[s.value, s.bold]}>{advocateName}</Text>
                {advocateBarNo ? <Text style={s.value}>Bar Reg. No.: {advocateBarNo}</Text> : null}
              </>
            )}
          </View>
          <View style={[s.col, { paddingLeft: 20 }]}>
            <Text style={s.label}>To</Text>
            <Text style={[s.value, s.bold]}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot ? (
              <Text style={s.value}>{invoice.client_address_snapshot}</Text>
            ) : null}
            {invoice.client_gstin_snapshot ? (
              <Text style={s.value}>GSTIN: {invoice.client_gstin_snapshot}</Text>
            ) : null}
          </View>
        </View>

        <View style={s.divider} />

        {/* Subject */}
        <View style={s.section}>
          <Text style={s.label}>Subject</Text>
          <Text style={[s.value, s.bold]}>
            Legal Notice for Recovery of Outstanding Payment — {invoice.invoice_number} — {outstanding}
          </Text>
        </View>

        {/* Body */}
        <View style={s.section}>
          <Text style={s.bodyText}>
            Under instructions from and on behalf of my/our client, <Text style={s.bold}>{company.name}</Text> (hereinafter referred to as the "Sender"), I/We hereby serve upon you this Legal Notice calling your attention to the following:
          </Text>

          <Text style={s.bodyText}>
            <Text style={s.bold}>1. Background.</Text> The Sender provided services/goods to you, details of which are recorded in Invoice No. <Text style={s.bold}>{invoice.invoice_number}</Text>, dated <Text style={s.bold}>{fmtDate(invoice.invoice_date)}</Text>
            {invoice.due_date ? `, with a due date of ${fmtDate(invoice.due_date)}` : ""}, for a total amount of <Text style={s.bold}>{fmtCurrency(invoice.grand_total_paise)}</Text>.
          </Text>

          <Text style={s.bodyText}>
            <Text style={s.bold}>2. Outstanding Amount.</Text> Despite the due date having passed, the outstanding amount of <Text style={s.bold}>{outstanding}</Text> remains unpaid. The Sender has already made reasonable efforts to collect this payment, including reminders, which you have ignored or failed to respond to.
          </Text>

          <Text style={s.bodyText}>
            <Text style={s.bold}>3. Legal Demand.</Text> You are hereby called upon and required to pay the outstanding sum of <Text style={s.bold}>{outstanding}</Text> along with any applicable interest to the Sender within <Text style={s.bold}>{noticePeriodDays} days</Text> of receipt of this notice, i.e., on or before <Text style={s.bold}>{respondBy}</Text>.
          </Text>

          <Text style={s.bodyText}>
            <Text style={s.bold}>4. Consequences of Non-Payment.</Text> If you fail to make the said payment within the stipulated period, the Sender shall be constrained, without any further notice, to initiate appropriate legal proceedings against you before the competent court/forum for recovery of the outstanding amount along with interest, costs, and damages. Such proceedings may include, but are not limited to:
          </Text>
          <View style={s.indent}>
            <Text style={s.bodyText}>
              (a) A suit for recovery of money under the Code of Civil Procedure, 1908;
            </Text>
            <Text style={s.bodyText}>
              (b) Proceedings under applicable commercial dispute resolution laws;
            </Text>
            <Text style={s.bodyText}>
              (c) Any other remedy available under the laws of India.
            </Text>
          </View>

          <Text style={s.bodyText}>
            <Text style={s.bold}>5. Without Prejudice.</Text> This notice is sent without prejudice to the rights and remedies of the Sender, all of which are expressly reserved.
          </Text>
        </View>

        {/* Notice box */}
        <View style={s.noticeBox}>
          <Text style={s.noticeTitle}>Payment Demand Summary</Text>
          <View style={s.row}>
            <View style={s.col}>
              <Text style={s.label}>Invoice No.</Text>
              <Text style={s.value}>{invoice.invoice_number}</Text>
            </View>
            <View style={s.col}>
              <Text style={s.label}>Invoice Date</Text>
              <Text style={s.value}>{fmtDate(invoice.invoice_date)}</Text>
            </View>
            <View style={s.col}>
              <Text style={s.label}>Amount Due</Text>
              <Text style={[s.value, s.bold, { color: RED }]}>{outstanding}</Text>
            </View>
            <View style={s.col}>
              <Text style={s.label}>Pay By</Text>
              <Text style={[s.value, s.bold]}>{respondBy}</Text>
            </View>
          </View>
        </View>

        {/* Signatory */}
        <View style={s.signatory}>
          <View style={s.sigLine} />
          <Text style={s.sigName}>
            {hasAdvocate ? advocateName : (settings.authorized_signatory_name || company.name)}
          </Text>
          <Text style={s.sigTitle}>
            {hasAdvocate ? `Advocate — Bar Reg. No. ${advocateBarNo || "—"}` : (settings.authorized_signatory_title || "Authorized Signatory")}
          </Text>
          <Text style={[s.sigTitle, { marginTop: 4 }]}>For {company.name}</Text>
        </View>

        {/* Disclaimer */}
        <Text style={s.disclaimer}>
          DISCLAIMER: This legal notice was generated using Papr (papr.app). It is a formal demand document and does not constitute legal advice. The Sender is advised to consult a qualified advocate before initiating any legal proceedings. Papr is not a law firm and does not practice law.
        </Text>
      </Page>
    </Document>
  );
}
