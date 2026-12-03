import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { fmtCurrency, fmtDate, numberToWords } from "./helpers";
import type { Invoice, InvoiceItem, Company, CompanySettings } from "@/types";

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
  invoiceTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: RED },
  invoiceNumber: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 3 },
  invoiceMeta: { fontSize: 8, color: "#475569", marginTop: 2 },
  separator: { borderBottomWidth: 1, borderBottomColor: "#e2e8f0", marginHorizontal: 30 },
  separatorAccent: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },
  twoCol: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 12, gap: 30 },
  halfCol: { flex: 1 },
  sectionLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: RED, marginBottom: 5, textTransform: "uppercase", letterSpacing: 1 },
  bold: { fontFamily: "Helvetica-Bold" },
  fieldLabel: { fontSize: 8, color: MUTED },
  fieldValue: { fontSize: 9, marginTop: 1, marginBottom: 3 },
  table: { marginHorizontal: 30, marginTop: 10, borderWidth: 0.5, borderColor: BORDER },
  thRow: { flexDirection: "row", backgroundColor: RED },
  tdRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER },
  tdRowAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, backgroundColor: "#fafafa" },
  th: { paddingVertical: 5, paddingHorizontal: 4, color: "white", fontFamily: "Helvetica-Bold", fontSize: 8 },
  td: { paddingVertical: 5, paddingHorizontal: 4, fontSize: 9 },
  right: { textAlign: "right" },
  colSr: { width: 25 },
  colDesc: { flex: 1 },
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
  declBox: { marginHorizontal: 30, marginTop: 12, padding: 8, borderLeftWidth: 2, borderLeftColor: RED, backgroundColor: LIGHT_BG },
  bottomSection: { flexDirection: "row", marginHorizontal: 30, marginTop: 15, gap: 30 },
  bankBox: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 10 },
  bankRow: { flexDirection: "row", paddingVertical: 1.5 },
  bankLabel: { width: 80, color: MUTED, fontSize: 8 },
  bankValue: { flex: 1, fontSize: 8 },
  sigBox: { flex: 1, alignItems: "flex-end", justifyContent: "flex-end", paddingBottom: 5 },
  sigLine: { width: 150, borderBottomWidth: 1, borderBottomColor: BLACK, marginBottom: 5, marginTop: 25 },
  footer: { position: "absolute", bottom: 20, left: 30, right: 30, borderTopWidth: 0.5, borderTopColor: BORDER, paddingTop: 6, textAlign: "center", fontSize: 7, color: MUTED },
});

interface InvoicePdfProps {
  invoice: Invoice;
  items: InvoiceItem[];
  company: Company;
  settings: CompanySettings;
  clientPhone?: string | null;
  clientEmail?: string | null;
}

export function InvoicePdf({ invoice, items, company, settings, clientPhone, clientEmail }: InvoicePdfProps) {
  const companyAddr = [company.address_line1, company.address_line2, company.city, company.state, company.pincode]
    .filter(Boolean)
    .join(", ");
  const isGst = invoice.is_gst_invoice;
  const isDraft = !invoice.invoice_number;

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
            {company.pan && <Text style={s.companyDetail}>PAN: {company.pan}</Text>}
            {company.cin && <Text style={s.companyDetail}>CIN: {company.cin}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.invoiceTitle}>{isGst ? "TAX INVOICE" : "INVOICE"}</Text>
            {isDraft ? (
              <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: MUTED, marginTop: 3 }}>DRAFT</Text>
            ) : (
              <Text style={s.invoiceNumber}>{invoice.invoice_number}</Text>
            )}
            <Text style={s.invoiceMeta}>Date: {fmtDate(invoice.invoice_date)}</Text>
            {invoice.due_date && <Text style={s.invoiceMeta}>Due Date: {fmtDate(invoice.due_date)}</Text>}
          </View>
        </View>

        <View style={s.separatorAccent} />

        {/* Bill To + Supply Details */}
        <View style={s.twoCol}>
          <View style={s.halfCol}>
            <Text style={s.sectionLabel}>Bill To</Text>
            <Text style={[s.fieldValue, s.bold]}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot && <Text style={s.fieldValue}>{invoice.client_address_snapshot}</Text>}
            {invoice.client_gstin_snapshot && (
              <View>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={s.fieldValue}>{invoice.client_gstin_snapshot}</Text>
              </View>
            )}
            {clientPhone && (
              <View>
                <Text style={s.fieldLabel}>Mobile</Text>
                <Text style={s.fieldValue}>{clientPhone}</Text>
              </View>
            )}
            {clientEmail && (
              <View>
                <Text style={s.fieldLabel}>Email</Text>
                <Text style={s.fieldValue}>{clientEmail}</Text>
              </View>
            )}
          </View>
          {isGst && (
            <View style={s.halfCol}>
              <Text style={s.sectionLabel}>Supply Details</Text>
              {invoice.supplier_gstin && (
                <View>
                  <Text style={s.fieldLabel}>Supplier GSTIN</Text>
                  <Text style={s.fieldValue}>{invoice.supplier_gstin}</Text>
                </View>
              )}
              {invoice.place_of_supply && (
                <View>
                  <Text style={s.fieldLabel}>Place of Supply</Text>
                  <Text style={s.fieldValue}>{invoice.place_of_supply}</Text>
                </View>
              )}
              <Text style={s.fieldLabel}>Supply Type</Text>
              <Text style={s.fieldValue}>
                {invoice.is_interstate ? "Interstate (IGST)" : "Intrastate (CGST + SGST)"}
              </Text>
            </View>
          )}
        </View>

        <View style={s.separator} />

        {/* Items Table */}
        <View style={s.table}>
          <View style={s.thRow}>
            <View style={s.colSr}><Text style={s.th}>Sr.</Text></View>
            <View style={s.colDesc}><Text style={s.th}>Description</Text></View>
            <View style={s.colHsn}><Text style={s.th}>HSN/SAC</Text></View>
            <View style={s.colQty}><Text style={[s.th, s.right]}>Qty</Text></View>
            <View style={s.colRate}><Text style={[s.th, s.right]}>Rate</Text></View>
            <View style={s.colTax}><Text style={[s.th, s.right]}>Tax %</Text></View>
            <View style={s.colAmt}><Text style={[s.th, s.right]}>Amount</Text></View>
          </View>
          {items.map((item, i) => (
            <View key={item.id} style={i % 2 === 1 ? s.tdRowAlt : s.tdRow}>
              <View style={s.colSr}><Text style={s.td}>{i + 1}</Text></View>
              <View style={s.colDesc}><Text style={s.td}>{item.description}</Text></View>
              <View style={s.colHsn}><Text style={s.td}>{item.hsn_sac || "-"}</Text></View>
              <View style={s.colQty}>
                <Text style={[s.td, s.right]}>{item.quantity} {item.unit}</Text>
              </View>
              <View style={s.colRate}>
                <Text style={[s.td, s.right]}>{fmtCurrency(item.rate_paise)}</Text>
              </View>
              <View style={s.colTax}>
                <Text style={[s.td, s.right]}>
                  {item.igst_percent > 0
                    ? `${item.igst_percent}%`
                    : item.cgst_percent > 0
                      ? `${item.cgst_percent + item.sgst_percent}%`
                      : "0%"}
                </Text>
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
              <Text style={s.totValue}>{fmtCurrency(invoice.subtotal_paise)}</Text>
            </View>
            {invoice.discount_amount_paise > 0 && (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Discount</Text>
                <Text style={s.totValue}>-{fmtCurrency(invoice.discount_amount_paise)}</Text>
              </View>
            )}
            {isGst && !invoice.is_interstate && (
              <>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>CGST</Text>
                  <Text style={s.totValue}>{fmtCurrency(invoice.cgst_amount_paise)}</Text>
                </View>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>SGST</Text>
                  <Text style={s.totValue}>{fmtCurrency(invoice.sgst_amount_paise)}</Text>
                </View>
              </>
            )}
            {isGst && invoice.is_interstate && (
              <View style={s.totRow}>
                <Text style={s.totLabel}>IGST</Text>
                <Text style={s.totValue}>{fmtCurrency(invoice.igst_amount_paise)}</Text>
              </View>
            )}
            {!isGst && invoice.total_tax_paise > 0 && (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Tax</Text>
                <Text style={s.totValue}>{fmtCurrency(invoice.total_tax_paise)}</Text>
              </View>
            )}
            <View style={s.grandRow}>
              <Text style={s.grandText}>Grand Total</Text>
              <Text style={s.grandText}>{fmtCurrency(invoice.grand_total_paise)}</Text>
            </View>
          </View>
        </View>

        {/* Amount in words */}
        <View style={s.wordsRow}>
          <Text style={{ fontSize: 8, fontStyle: "italic" }}>
            Amount in words: {numberToWords(invoice.grand_total_paise)}
          </Text>
        </View>

        {/* Declaration */}
        <View style={s.declBox}>
          <Text style={[s.sectionLabel, { marginBottom: 3 }]}>Declaration</Text>
          <Text style={{ fontSize: 8, lineHeight: 1.4 }}>
            We declare that this invoice shows the actual price of the services described and that all
            particulars are true and correct.
          </Text>
        </View>

        {/* Bank Details + Signature */}
        <View style={s.bottomSection}>
          {settings.bank_account_number ? (
            <View style={s.bankBox}>
              <Text style={[s.sectionLabel, { marginBottom: 5 }]}>Bank Details</Text>
              {settings.bank_name && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Bank Name</Text>
                  <Text style={s.bankValue}>{settings.bank_name}</Text>
                </View>
              )}
              {settings.bank_account_name && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Account Name</Text>
                  <Text style={s.bankValue}>{settings.bank_account_name}</Text>
                </View>
              )}
              <View style={s.bankRow}>
                <Text style={s.bankLabel}>Account No.</Text>
                <Text style={[s.bankValue, s.bold]}>{settings.bank_account_number}</Text>
              </View>
              {settings.bank_ifsc && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>IFSC Code</Text>
                  <Text style={[s.bankValue, s.bold]}>{settings.bank_ifsc}</Text>
                </View>
              )}
              {settings.bank_branch && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>Branch</Text>
                  <Text style={s.bankValue}>{settings.bank_branch}</Text>
                </View>
              )}
              {settings.bank_upi_id && (
                <View style={s.bankRow}>
                  <Text style={s.bankLabel}>UPI ID</Text>
                  <Text style={s.bankValue}>{settings.bank_upi_id}</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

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

        {/* Payment Terms & Notes */}
        {invoice.payment_terms && (
          <View style={{ marginHorizontal: 30, marginTop: 10 }}>
            <Text style={[s.fieldLabel, s.bold]}>Payment Terms</Text>
            <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.payment_terms}</Text>
          </View>
        )}
        {invoice.notes && (
          <View style={{ marginHorizontal: 30, marginTop: 6 }}>
            <Text style={[s.fieldLabel, s.bold]}>Notes</Text>
            <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.notes}</Text>
          </View>
        )}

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
