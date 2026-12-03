import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { fmtCurrency, fmtDate } from "./helpers";
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  companyDetail: { fontSize: 8, color: "#64748b", marginTop: 2 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#64748b", marginBottom: 16 },
  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 6, color: "#0f172a" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  label: { color: "#64748b" },
  tableHeader: { flexDirection: "row", backgroundColor: "#f1f5f9", padding: 6, borderRadius: 2, marginBottom: 2 },
  tableRow: { flexDirection: "row", padding: 6, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  col1: { flex: 3 },
  col2: { flex: 1, textAlign: "right" },
  col3: { flex: 1.5, textAlign: "right" },
  col4: { flex: 1, textAlign: "right" },
  col5: { flex: 1.5, textAlign: "right" },
  bold: { fontFamily: "Helvetica-Bold" },
  totalsRow: { flexDirection: "row", justifyContent: "flex-end", paddingVertical: 2, paddingRight: 6 },
  totalsLabel: { width: 120, textAlign: "right", color: "#64748b" },
  totalsValue: { width: 100, textAlign: "right", fontFamily: "Helvetica-Bold" },
  grandTotal: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  separator: { borderBottomWidth: 1, borderBottomColor: "#e2e8f0", marginVertical: 8 },
  textBlock: { marginBottom: 12, lineHeight: 1.5 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, fontSize: 8, color: "#94a3b8", textAlign: "center" },
});

interface ProposalPdfProps {
  proposal: Proposal & { client_name: string };
  items: ProposalItem[];
  company: Company;
  settings: CompanySettings;
}

export function ProposalPdf({ proposal, items, company, settings }: ProposalPdfProps) {
  const companyAddress = [company.address_line1, company.address_line2, company.city, company.state, company.pincode]
    .filter(Boolean)
    .join(", ");

  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.companyName}>{company.name}</Text>
            {companyAddress && <Text style={s.companyDetail}>{companyAddress}</Text>}
            {company.email && <Text style={s.companyDetail}>{company.email}</Text>}
            {company.phone && <Text style={s.companyDetail}>{company.phone}</Text>}
            {company.gstin && <Text style={s.companyDetail}>GSTIN: {company.gstin}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.title}>PROPOSAL</Text>
            {proposal.proposal_number && (
              <Text style={s.companyDetail}>{proposal.proposal_number}</Text>
            )}
            <Text style={s.companyDetail}>Date: {fmtDate(proposal.proposal_date)}</Text>
            {proposal.expiry_date && (
              <Text style={s.companyDetail}>Valid Until: {fmtDate(proposal.expiry_date)}</Text>
            )}
          </View>
        </View>

        {/* Client and Project */}
        <View style={{ marginBottom: 12 }}>
          <Text style={s.label}>Prepared for</Text>
          <Text style={s.bold}>{proposal.client_name}</Text>
        </View>

        <Text style={s.sectionTitle}>{proposal.project_title}</Text>
        {proposal.project_description && (
          <Text style={s.textBlock}>{proposal.project_description}</Text>
        )}

        {/* Line Items Table */}
        <Text style={s.sectionTitle}>Pricing</Text>
        <View style={s.tableHeader}>
          <Text style={[s.col1, s.bold]}>Service</Text>
          <Text style={[s.col2, s.bold]}>Qty</Text>
          <Text style={[s.col3, s.bold]}>Rate</Text>
          <Text style={[s.col4, s.bold]}>Tax</Text>
          <Text style={[s.col5, s.bold]}>Total</Text>
        </View>
        {items.map((item) => (
          <View key={item.id} style={s.tableRow}>
            <View style={s.col1}>
              <Text>{item.service_name}{item.is_optional ? " (optional)" : ""}</Text>
              {item.description ? <Text style={s.label}>{item.description}</Text> : null}
            </View>
            <Text style={s.col2}>{item.quantity} {item.unit}</Text>
            <Text style={s.col3}>{fmtCurrency(item.rate_paise)}</Text>
            <Text style={s.col4}>{item.tax_percent}%</Text>
            <Text style={s.col5}>{fmtCurrency(item.total_paise)}</Text>
          </View>
        ))}

        <View style={s.separator} />

        {/* Totals */}
        <View style={s.totalsRow}>
          <Text style={s.totalsLabel}>Subtotal:</Text>
          <Text style={s.totalsValue}>{fmtCurrency(proposal.subtotal_paise)}</Text>
        </View>
        {proposal.discount_amount_paise > 0 && (
          <View style={s.totalsRow}>
            <Text style={s.totalsLabel}>
              Discount ({proposal.discount_type === "percentage" ? `${proposal.discount_value}%` : "fixed"}):
            </Text>
            <Text style={s.totalsValue}>-{fmtCurrency(proposal.discount_amount_paise)}</Text>
          </View>
        )}
        <View style={s.totalsRow}>
          <Text style={s.totalsLabel}>Tax:</Text>
          <Text style={s.totalsValue}>{fmtCurrency(proposal.tax_amount_paise)}</Text>
        </View>
        <View style={[s.totalsRow, { marginTop: 4 }]}>
          <Text style={[s.totalsLabel, s.grandTotal]}>Total:</Text>
          <Text style={[s.totalsValue, s.grandTotal]}>{fmtCurrency(proposal.total_paise)}</Text>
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

        {/* Signatory */}
        {settings.authorized_signatory_name && (
          <View style={{ marginTop: 30 }}>
            <Text style={s.bold}>{settings.authorized_signatory_name}</Text>
            {settings.authorized_signatory_title && (
              <Text style={s.label}>{settings.authorized_signatory_title}</Text>
            )}
            <Text style={s.label}>{company.name}</Text>
          </View>
        )}

        {/* Footer */}
        <Text style={s.footer}>
          {company.name}
          {company.cin ? ` | CIN: ${company.cin}` : ""}
          {company.gstin ? ` | GSTIN: ${company.gstin}` : ""}
        </Text>
      </Page>
    </Document>
  );
}
