import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { fmtCurrency, fmtDate } from "./helpers";
import type { Invoice, InvoiceItem, Company, CompanySettings } from "@/types";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  companyName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  companyDetail: { fontSize: 8, color: "#64748b", marginTop: 2 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 6, color: "#0f172a" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  label: { color: "#64748b", fontSize: 9 },
  bold: { fontFamily: "Helvetica-Bold" },
  tableHeader: { flexDirection: "row", backgroundColor: "#f1f5f9", padding: 6, borderRadius: 2, marginBottom: 2 },
  tableRow: { flexDirection: "row", padding: 6, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  col1: { flex: 3 },
  col2: { flex: 1, textAlign: "right" },
  col3: { flex: 1.5, textAlign: "right" },
  col4: { flex: 1.2, textAlign: "right" },
  col5: { flex: 1.5, textAlign: "right" },
  totalsRow: { flexDirection: "row", justifyContent: "flex-end", paddingVertical: 2, paddingRight: 6 },
  totalsLabel: { width: 140, textAlign: "right", color: "#64748b" },
  totalsValue: { width: 100, textAlign: "right", fontFamily: "Helvetica-Bold" },
  grandTotal: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  separator: { borderBottomWidth: 1, borderBottomColor: "#e2e8f0", marginVertical: 8 },
  box: { borderWidth: 0.5, borderColor: "#e2e8f0", borderRadius: 3, padding: 10, marginBottom: 8 },
  twoCol: { flexDirection: "row", gap: 20 },
  halfCol: { flex: 1 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, fontSize: 8, color: "#94a3b8", textAlign: "center" },
  bankRow: { flexDirection: "row", paddingVertical: 1 },
  bankLabel: { width: 100, color: "#64748b" },
});

interface InvoicePdfProps {
  invoice: Invoice;
  items: InvoiceItem[];
  company: Company;
  settings: CompanySettings;
}

export function InvoicePdf({ invoice, items, company, settings }: InvoicePdfProps) {
  const companyAddress = [company.address_line1, company.address_line2, company.city, company.state, company.pincode]
    .filter(Boolean)
    .join(", ");

  const isGst = invoice.is_gst_invoice;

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
            {company.pan && <Text style={s.companyDetail}>PAN: {company.pan}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.title}>{isGst ? "TAX INVOICE" : "INVOICE"}</Text>
            {invoice.invoice_number && (
              <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold" }}>
                {invoice.invoice_number}
              </Text>
            )}
            <Text style={s.companyDetail}>Date: {fmtDate(invoice.invoice_date)}</Text>
            {invoice.due_date && (
              <Text style={s.companyDetail}>Due: {fmtDate(invoice.due_date)}</Text>
            )}
          </View>
        </View>

        {/* Bill To + GST details */}
        <View style={s.twoCol}>
          <View style={s.halfCol}>
            <Text style={s.label}>Bill To</Text>
            <Text style={s.bold}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot && (
              <Text style={{ fontSize: 9, marginTop: 2 }}>{invoice.client_address_snapshot}</Text>
            )}
            {invoice.client_gstin_snapshot && (
              <Text style={[s.label, { marginTop: 2 }]}>GSTIN: {invoice.client_gstin_snapshot}</Text>
            )}
          </View>
          {isGst && (
            <View style={s.halfCol}>
              <Text style={s.label}>GST Details</Text>
              {invoice.supplier_gstin && (
                <Text style={{ fontSize: 9, marginTop: 2 }}>Supplier GSTIN: {invoice.supplier_gstin}</Text>
              )}
              {invoice.place_of_supply && (
                <Text style={{ fontSize: 9, marginTop: 2 }}>Place of Supply: {invoice.place_of_supply}</Text>
              )}
              <Text style={{ fontSize: 9, marginTop: 2 }}>
                {invoice.is_interstate ? "Interstate (IGST)" : "Intrastate (CGST + SGST)"}
              </Text>
            </View>
          )}
        </View>

        {/* Line Items Table */}
        <Text style={s.sectionTitle}>Items</Text>
        <View style={s.tableHeader}>
          <Text style={[s.col1, s.bold]}>Description</Text>
          <Text style={[s.col2, s.bold]}>Qty</Text>
          <Text style={[s.col3, s.bold]}>Rate</Text>
          <Text style={[s.col4, s.bold]}>Tax</Text>
          <Text style={[s.col5, s.bold]}>Total</Text>
        </View>
        {items.map((item) => (
          <View key={item.id} style={s.tableRow}>
            <View style={s.col1}>
              <Text>{item.description}</Text>
              {item.hsn_sac ? <Text style={s.label}>HSN/SAC: {item.hsn_sac}</Text> : null}
            </View>
            <Text style={s.col2}>{item.quantity} {item.unit}</Text>
            <Text style={s.col3}>{fmtCurrency(item.rate_paise)}</Text>
            <Text style={s.col4}>
              {item.igst_percent > 0
                ? `${item.igst_percent}%`
                : item.cgst_percent > 0
                  ? `${item.cgst_percent + item.sgst_percent}%`
                  : "0%"}
            </Text>
            <Text style={s.col5}>{fmtCurrency(item.total_paise)}</Text>
          </View>
        ))}

        <View style={s.separator} />

        {/* Totals */}
        <View style={s.totalsRow}>
          <Text style={s.totalsLabel}>Subtotal:</Text>
          <Text style={s.totalsValue}>{fmtCurrency(invoice.subtotal_paise)}</Text>
        </View>
        {invoice.discount_amount_paise > 0 && (
          <View style={s.totalsRow}>
            <Text style={s.totalsLabel}>Discount:</Text>
            <Text style={s.totalsValue}>-{fmtCurrency(invoice.discount_amount_paise)}</Text>
          </View>
        )}
        {isGst && !invoice.is_interstate && (
          <>
            <View style={s.totalsRow}>
              <Text style={s.totalsLabel}>CGST:</Text>
              <Text style={s.totalsValue}>{fmtCurrency(invoice.cgst_amount_paise)}</Text>
            </View>
            <View style={s.totalsRow}>
              <Text style={s.totalsLabel}>SGST:</Text>
              <Text style={s.totalsValue}>{fmtCurrency(invoice.sgst_amount_paise)}</Text>
            </View>
          </>
        )}
        {isGst && invoice.is_interstate && (
          <View style={s.totalsRow}>
            <Text style={s.totalsLabel}>IGST:</Text>
            <Text style={s.totalsValue}>{fmtCurrency(invoice.igst_amount_paise)}</Text>
          </View>
        )}
        {!isGst && invoice.total_tax_paise > 0 && (
          <View style={s.totalsRow}>
            <Text style={s.totalsLabel}>Tax:</Text>
            <Text style={s.totalsValue}>{fmtCurrency(invoice.total_tax_paise)}</Text>
          </View>
        )}
        <View style={[s.totalsRow, { marginTop: 4 }]}>
          <Text style={[s.totalsLabel, s.grandTotal]}>Grand Total:</Text>
          <Text style={[s.totalsValue, s.grandTotal]}>{fmtCurrency(invoice.grand_total_paise)}</Text>
        </View>

        {/* Bank Details */}
        {settings.bank_account_number && (
          <>
            <Text style={s.sectionTitle}>Bank Details</Text>
            <View style={s.box}>
              {settings.bank_name && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Bank</Text>
                  <Text>{settings.bank_name}</Text>
                </View>
              )}
              {settings.bank_account_name && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Account Name</Text>
                  <Text>{settings.bank_account_name}</Text>
                </View>
              )}
              <View style={s.bankRow}>
                <Text style={s.bankLabel}>Account No.</Text>
                <Text>{settings.bank_account_number}</Text>
              </View>
              {settings.bank_ifsc && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>IFSC</Text>
                  <Text>{settings.bank_ifsc}</Text>
                </View>
              )}
              {settings.bank_branch && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Branch</Text>
                  <Text>{settings.bank_branch}</Text>
                </View>
              )}
              {settings.bank_upi_id && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>UPI</Text>
                  <Text>{settings.bank_upi_id}</Text>
                </View>
              )}
            </View>
          </>
        )}

        {/* Payment Terms & Notes */}
        {invoice.payment_terms && (
          <>
            <Text style={s.sectionTitle}>Payment Terms</Text>
            <Text style={{ lineHeight: 1.5 }}>{invoice.payment_terms}</Text>
          </>
        )}
        {invoice.notes && (
          <>
            <Text style={s.sectionTitle}>Notes</Text>
            <Text style={{ lineHeight: 1.5 }}>{invoice.notes}</Text>
          </>
        )}

        {/* Signatory */}
        {settings.authorized_signatory_name && (
          <View style={{ marginTop: 30 }}>
            <Text style={s.label}>For {company.name}</Text>
            <View style={{ marginTop: 20 }}>
              <Text style={s.bold}>{settings.authorized_signatory_name}</Text>
              {settings.authorized_signatory_title && (
                <Text style={s.label}>{settings.authorized_signatory_title}</Text>
              )}
            </View>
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
