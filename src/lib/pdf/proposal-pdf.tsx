import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { fmtCurrency, fmtDate, numberToWords } from "./helpers";
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";

const RED = "#C0392B";
const BLACK = "#1a1a1a";
const BORDER = "#94a3b8";
const MUTED = "#64748b";
const LIGHT_BG = "#f8fafc";

const s = StyleSheet.create({
  page: { paddingBottom: 60, fontSize: 9, fontFamily: "Helvetica", color: BLACK },
  accentBar: { height: 4, backgroundColor: RED },
  header: { flexDirection: "row", justifyContent: "space-between", padding: 30, paddingBottom: 15 },
  brandName: { fontSize: 20, fontFamily: "Helvetica-Bold", color: BLACK, letterSpacing: 2 },
  companySubtitle: { fontSize: 8, color: MUTED, marginTop: 1 },
  companyDetail: { fontSize: 8, color: "#475569", marginTop: 1.5 },
  proposalTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: RED },
  proposalNumber: { fontSize: 10, color: "#475569", marginTop: 3 },
  proposalMeta: { fontSize: 8, color: "#475569", marginTop: 2 },
  separatorAccent: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },
  separator: { borderBottomWidth: 1, borderBottomColor: "#e2e8f0", marginHorizontal: 30 },
  twoCol: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 12, gap: 30 },
  halfCol: { flex: 1 },
  sectionLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: RED, marginBottom: 5, textTransform: "uppercase", letterSpacing: 1 },
  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6, marginHorizontal: 30, color: BLACK },
  bold: { fontFamily: "Helvetica-Bold" },
  fieldLabel: { fontSize: 8, color: MUTED },
  fieldValue: { fontSize: 9, marginTop: 1, marginBottom: 3 },
  table: { marginHorizontal: 30, marginTop: 8, borderWidth: 0.5, borderColor: BORDER },
  thRow: { flexDirection: "row", backgroundColor: RED },
  tdRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER },
  tdRowAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, backgroundColor: "#fafafa" },
  th: { paddingVertical: 5, paddingHorizontal: 4, color: "white", fontFamily: "Helvetica-Bold", fontSize: 8 },
  td: { paddingVertical: 5, paddingHorizontal: 4, fontSize: 9 },
  right: { textAlign: "right" },
  colSr: { width: 25 },
  colService: { flex: 1 },
  colHsn: { width: 55 },
  colQty: { width: 40 },
  colRate: { width: 65 },
  colTax: { width: 45 },
  colAmt: { width: 70 },
  totalsWrap: { flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 30, marginTop: 8 },
  totalsBox: { width: 220 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, paddingHorizontal: 6 },
  totLabel: { color: MUTED, fontSize: 9 },
  totValue: { fontFamily: "Helvetica-Bold", fontSize: 9, textAlign: "right" },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, paddingHorizontal: 6, backgroundColor: RED, marginTop: 3 },
  grandText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 10 },
  wordsRow: { marginHorizontal: 30, marginTop: 8, padding: 6, backgroundColor: LIGHT_BG, borderRadius: 2 },
  textBlock: { marginHorizontal: 30, fontSize: 9, lineHeight: 1.5, marginBottom: 8 },
  bottomSection: { flexDirection: "row", marginHorizontal: 30, marginTop: 15, gap: 30 },
  sigBox: { flex: 1, alignItems: "flex-end", justifyContent: "flex-end", paddingBottom: 5 },
  sigLine: { width: 150, borderBottomWidth: 1, borderBottomColor: BLACK, marginBottom: 5, marginTop: 25 },
  footer: { position: "absolute", bottom: 20, left: 30, right: 30, borderTopWidth: 0.5, borderTopColor: BORDER, paddingTop: 6, textAlign: "center", fontSize: 7, color: MUTED },
});

interface ProposalPdfProps {
  proposal: Proposal & {
    client_name: string;
    client_email?: string | null;
    client_phone?: string | null;
    client_gstin?: string | null;
    client_address?: string | null;
  };
  items: ProposalItem[];
  company: Company;
  settings: CompanySettings;
}

export function ProposalPdf({ proposal, items, company, settings }: ProposalPdfProps) {
  const companyAddr = [company.address_line1, company.address_line2, company.city, company.state, company.pincode]
    .filter(Boolean)
    .join(", ");

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.accentBar} />

        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.brandName}>SARVOPAYA</Text>
            <Text style={s.companySubtitle}>{company.name}</Text>
            {companyAddr && <Text style={s.companyDetail}>{companyAddr}</Text>}
            {company.phone && <Text style={s.companyDetail}>Phone: {company.phone}</Text>}
            {company.email && <Text style={s.companyDetail}>Email: {company.email}</Text>}
            {company.gstin && <Text style={s.companyDetail}>GSTIN: {company.gstin}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.proposalTitle}>PROPOSAL</Text>
            {proposal.proposal_number && (
              <Text style={s.proposalNumber}>{proposal.proposal_number}</Text>
            )}
            <Text style={s.proposalMeta}>Date: {fmtDate(proposal.proposal_date)}</Text>
            {proposal.expiry_date && (
              <Text style={s.proposalMeta}>Valid Until: {fmtDate(proposal.expiry_date)}</Text>
            )}
          </View>
        </View>

        <View style={s.separatorAccent} />

        {/* Client Details */}
        <View style={s.twoCol}>
          <View style={s.halfCol}>
            <Text style={s.sectionLabel}>Prepared For</Text>
            <Text style={[s.fieldValue, s.bold]}>{proposal.client_name}</Text>
            {proposal.client_address && <Text style={s.fieldValue}>{proposal.client_address}</Text>}
            {proposal.client_gstin && (
              <View>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={s.fieldValue}>{proposal.client_gstin}</Text>
              </View>
            )}
            {proposal.client_phone && (
              <View>
                <Text style={s.fieldLabel}>Mobile</Text>
                <Text style={s.fieldValue}>{proposal.client_phone}</Text>
              </View>
            )}
            {proposal.client_email && (
              <View>
                <Text style={s.fieldLabel}>Email</Text>
                <Text style={s.fieldValue}>{proposal.client_email}</Text>
              </View>
            )}
          </View>
          <View style={s.halfCol}>
            <Text style={s.sectionLabel}>Project</Text>
            <Text style={[s.fieldValue, s.bold]}>{proposal.project_title}</Text>
            {proposal.project_description && (
              <Text style={{ fontSize: 8, lineHeight: 1.4, color: "#475569" }}>
                {proposal.project_description}
              </Text>
            )}
          </View>
        </View>

        <View style={s.separator} />

        {/* Pricing Table */}
        <Text style={s.sectionTitle}>Pricing</Text>
        <View style={s.table}>
          <View style={s.thRow}>
            <View style={s.colSr}><Text style={s.th}>Sr.</Text></View>
            <View style={s.colService}><Text style={s.th}>Service</Text></View>
            <View style={s.colHsn}><Text style={s.th}>HSN/SAC</Text></View>
            <View style={s.colQty}><Text style={[s.th, s.right]}>Qty</Text></View>
            <View style={s.colRate}><Text style={[s.th, s.right]}>Rate</Text></View>
            <View style={s.colTax}><Text style={[s.th, s.right]}>Tax %</Text></View>
            <View style={s.colAmt}><Text style={[s.th, s.right]}>Amount</Text></View>
          </View>
          {items.map((item, i) => (
            <View key={item.id} style={i % 2 === 1 ? s.tdRowAlt : s.tdRow}>
              <View style={s.colSr}><Text style={s.td}>{i + 1}</Text></View>
              <View style={s.colService}>
                <Text style={s.td}>
                  {item.service_name}
                  {item.is_optional ? " (optional)" : ""}
                </Text>
                {item.description && (
                  <Text style={{ fontSize: 7, color: MUTED, paddingHorizontal: 4 }}>{item.description}</Text>
                )}
              </View>
              <View style={s.colHsn}><Text style={s.td}>{item.hsn_sac || "-"}</Text></View>
              <View style={s.colQty}>
                <Text style={[s.td, s.right]}>{item.quantity} {item.unit}</Text>
              </View>
              <View style={s.colRate}>
                <Text style={[s.td, s.right]}>{fmtCurrency(item.rate_paise)}</Text>
              </View>
              <View style={s.colTax}>
                <Text style={[s.td, s.right]}>{item.tax_percent}%</Text>
              </View>
              <View style={s.colAmt}>
                <Text style={[s.td, s.right, s.bold]}>{fmtCurrency(item.total_paise)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={s.totalsWrap}>
          <View style={s.totalsBox}>
            <View style={s.totRow}>
              <Text style={s.totLabel}>Subtotal</Text>
              <Text style={s.totValue}>{fmtCurrency(proposal.subtotal_paise)}</Text>
            </View>
            {proposal.discount_amount_paise > 0 && (
              <View style={s.totRow}>
                <Text style={s.totLabel}>
                  Discount ({proposal.discount_type === "percentage" ? `${proposal.discount_value}%` : "fixed"})
                </Text>
                <Text style={s.totValue}>-{fmtCurrency(proposal.discount_amount_paise)}</Text>
              </View>
            )}
            <View style={s.totRow}>
              <Text style={s.totLabel}>Tax</Text>
              <Text style={s.totValue}>{fmtCurrency(proposal.tax_amount_paise)}</Text>
            </View>
            <View style={s.grandRow}>
              <Text style={s.grandText}>Total</Text>
              <Text style={s.grandText}>{fmtCurrency(proposal.total_paise)}</Text>
            </View>
          </View>
        </View>

        {/* Amount in words */}
        <View style={s.wordsRow}>
          <Text style={{ fontSize: 8, fontStyle: "italic" }}>
            Amount in words: {numberToWords(proposal.total_paise)}
          </Text>
        </View>

        {/* Terms sections */}
        {proposal.scope_of_work && (
          <>
            <Text style={s.sectionTitle}>Scope of Work</Text>
            <Text style={s.textBlock}>{proposal.scope_of_work}</Text>
          </>
        )}
        {proposal.deliverables && (
          <>
            <Text style={s.sectionTitle}>Deliverables</Text>
            <Text style={s.textBlock}>{proposal.deliverables}</Text>
          </>
        )}
        {proposal.timeline && (
          <>
            <Text style={s.sectionTitle}>Timeline</Text>
            <Text style={s.textBlock}>{proposal.timeline}</Text>
          </>
        )}
        {proposal.payment_terms && (
          <>
            <Text style={s.sectionTitle}>Payment Terms</Text>
            <Text style={s.textBlock}>{proposal.payment_terms}</Text>
          </>
        )}
        {proposal.terms_and_conditions && (
          <>
            <Text style={s.sectionTitle}>Terms & Conditions</Text>
            <Text style={s.textBlock}>{proposal.terms_and_conditions}</Text>
          </>
        )}

        {/* Signature */}
        <View style={s.bottomSection}>
          <View style={{ flex: 1 }} />
          <View style={s.sigBox}>
            <Text style={{ fontSize: 8, color: MUTED }}>For {company.name}</Text>
            <View style={s.sigLine} />
            <Text style={{ fontSize: 8, color: MUTED, textAlign: "center" }}>Authorized Signatory</Text>
            {settings.authorized_signatory_name && (
              <Text style={[s.bold, { fontSize: 9, marginTop: 3 }]}>
                {settings.authorized_signatory_name}
              </Text>
            )}
            {settings.authorized_signatory_title && (
              <Text style={{ fontSize: 8, color: MUTED }}>{settings.authorized_signatory_title}</Text>
            )}
          </View>
        </View>

        {/* Footer */}
        <Text style={s.footer}>
          {company.name}
          {company.cin ? ` | CIN: ${company.cin}` : ""}
          {company.gstin ? ` | GSTIN: ${company.gstin}` : ""}
          {"\n"}This is a computer-generated document and does not require a physical signature.
        </Text>
      </Page>
    </Document>
  );
}
