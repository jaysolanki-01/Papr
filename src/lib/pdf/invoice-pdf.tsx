import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import fs from "fs";
import path from "path";
import { fmtCurrency, fmtDate, numberToWords } from "./helpers";
import type { Invoice, InvoiceItem, Company, CompanySettings } from "@/types";

let LOGO_SRC = "";
try {
  const buf = fs.readFileSync(path.join(process.cwd(), "public", "sarvopaya-logo.png"));
  LOGO_SRC = `data:image/png;base64,${buf.toString("base64")}`;
} catch { /* logo will be hidden if file missing */ }

let SIG_SRC = "";
try {
  const buf = fs.readFileSync(path.join(process.cwd(), "public", "signature.png"));
  SIG_SRC = `data:image/png;base64,${buf.toString("base64")}`;
} catch { /* signature will fall back to line */ }

let UPI_QR_SRC = "";
try {
  const buf = fs.readFileSync(path.join(process.cwd(), "public", "upi-qr.jpg"));
  UPI_QR_SRC = `data:image/jpeg;base64,${buf.toString("base64")}`;
} catch { /* QR hidden if file missing */ }

const RED = "#C0392B";
const BLACK = "#1a1a1a";
const BORDER = "#cbd5e1";
const TABLE_BORDER = "#94a3b8";
const MUTED = "#64748b";
const LIGHT = "#f8fafc";

const s = StyleSheet.create({
  page: { paddingBottom: 55, fontSize: 9, fontFamily: "Helvetica", color: BLACK },
  bar: { height: 4, backgroundColor: RED },

  /* ---- header ---- */
  header: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 30, paddingTop: 20, paddingBottom: 12 },
  logoWrap: { marginBottom: 6 },
  logo: { width: 140, height: 28 },
  companyLine: { fontSize: 7.5, color: "#475569", marginTop: 1.5 },
  titleWrap: { alignItems: "flex-end" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", color: RED },
  invoiceNo: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 4 },
  meta: { fontSize: 8, color: "#475569", marginTop: 2 },

  /* ---- dividers ---- */
  divider: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },
  thinDiv: { borderBottomWidth: 0.5, borderBottomColor: BORDER, marginHorizontal: 30 },

  /* ---- two-col sections ---- */
  cols: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 12, gap: 20 },
  box: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 10 },
  secLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: RED, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  fieldLabel: { fontSize: 7.5, color: MUTED, marginTop: 4 },
  fieldVal: { fontSize: 9, marginTop: 1 },

  /* ---- table ---- */
  table: { marginHorizontal: 30, marginTop: 10, borderWidth: 0.5, borderColor: TABLE_BORDER },
  thRow: { flexDirection: "row", backgroundColor: RED },
  tdRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER },
  tdRowAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER, backgroundColor: "#fafafa" },
  right: { textAlign: "right" },
  /* header cells */
  hc: { paddingVertical: 6, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: "rgba(255,255,255,0.3)" },
  hcEnd: { paddingVertical: 6, paddingHorizontal: 5 },
  hText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 7.5 },
  /* data cells */
  dc: { paddingVertical: 5, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: BORDER },
  dcEnd: { paddingVertical: 5, paddingHorizontal: 5 },
  /* col widths */
  cSr: { width: 25 },
  cDesc: { flex: 1 },
  cHsn: { width: 52 },
  cQty: { width: 32 },
  cRate: { width: 68 },
  cTax: { width: 38 },
  cAmt: { width: 78 },

  /* ---- totals ---- */
  totWrap: { flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 30, marginTop: 8 },
  totBox: { width: 230 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, paddingHorizontal: 8 },
  totLabel: { color: MUTED, fontSize: 9 },
  totVal: { fontFamily: "Helvetica-Bold", fontSize: 9, textAlign: "right" },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, paddingHorizontal: 8, backgroundColor: RED, marginTop: 4 },
  grandText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 11 },

  /* ---- amount in words ---- */
  wordsRow: { marginHorizontal: 30, marginTop: 8, paddingVertical: 5, paddingHorizontal: 8, backgroundColor: LIGHT, borderRadius: 2 },

  /* ---- declaration ---- */
  declBox: { marginHorizontal: 30, marginTop: 12, padding: 8, borderLeftWidth: 2, borderLeftColor: RED, backgroundColor: LIGHT },

  /* ---- bank + signature ---- */
  bottom: { flexDirection: "row", marginHorizontal: 30, marginTop: 14, gap: 20 },
  bankBox: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 10 },
  bankRow: { flexDirection: "row", paddingVertical: 1.5 },
  bankLbl: { width: 78, color: MUTED, fontSize: 8 },
  bankVal: { flex: 1, fontSize: 8 },
  sigBox: { flex: 1, alignItems: "flex-end", justifyContent: "space-between" },
  sigLine: { width: 150, borderBottomWidth: 1, borderBottomColor: BLACK, marginTop: 20, marginBottom: 4 },

  /* ---- footer ---- */
  footer: { position: "absolute", bottom: 16, left: 30, right: 30, borderTopWidth: 0.5, borderTopColor: BORDER, paddingTop: 5, textAlign: "center", fontSize: 7, color: MUTED },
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
  const addr1 = company.address_line1 || "";
  const addr2 = company.address_line2 || "";
  const cityLine = [company.city, company.state].filter(Boolean).join(", ") + (company.pincode ? " - " + company.pincode : "");

  const isGst = invoice.is_gst_invoice;
  const isDraft = !invoice.invoice_number;

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.bar} />

        {/* ========== HEADER ========== */}
        <View style={s.header}>
          <View style={{ maxWidth: 320 }}>
            <View style={s.logoWrap}>
              {LOGO_SRC ? <Image src={LOGO_SRC} style={s.logo} /> : <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", letterSpacing: 2 }}>SARVOPAYA</Text>}
            </View>
            <Text style={[s.companyLine, { fontFamily: "Helvetica-Bold", fontSize: 8 }]}>{company.name}</Text>
            {addr1 ? <Text style={s.companyLine}>{addr1}</Text> : null}
            {addr2 ? <Text style={s.companyLine}>{addr2}</Text> : null}
            {cityLine.trim() ? <Text style={s.companyLine}>{cityLine}</Text> : null}
            {company.phone ? <Text style={s.companyLine}>Phone: {company.phone}</Text> : null}
            {company.email ? <Text style={s.companyLine}>Email: {company.email}</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
              {company.gstin ? <Text style={s.companyLine}>GSTIN: {company.gstin}</Text> : null}
              {company.pan ? <Text style={s.companyLine}>PAN: {company.pan}</Text> : null}
            </View>
            {company.cin ? <Text style={s.companyLine}>CIN: {company.cin}</Text> : null}
          </View>

          <View style={s.titleWrap}>
            <Text style={s.title}>{isGst ? "TAX INVOICE" : "INVOICE"}</Text>
            {isDraft ? (
              <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: MUTED, marginTop: 4 }}>DRAFT</Text>
            ) : (
              <Text style={s.invoiceNo}>{invoice.invoice_number}</Text>
            )}
            <Text style={s.meta}>Date: {fmtDate(invoice.invoice_date)}</Text>
            {invoice.due_date ? <Text style={s.meta}>Due Date: {fmtDate(invoice.due_date)}</Text> : null}
          </View>
        </View>

        <View style={s.divider} />

        {/* ========== BILL-TO + SUPPLY ========== */}
        <View style={s.cols}>
          <View style={s.box}>
            <Text style={s.secLabel}>Bill To</Text>
            <Text style={[s.bold, { fontSize: 10 }]}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot ? (
              <Text style={{ fontSize: 8.5, marginTop: 3, lineHeight: 1.4 }}>{invoice.client_address_snapshot}</Text>
            ) : null}
            {invoice.client_gstin_snapshot ? (
              <View style={{ marginTop: 4 }}>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={s.fieldVal}>{invoice.client_gstin_snapshot}</Text>
              </View>
            ) : null}
            {clientPhone ? (
              <View>
                <Text style={s.fieldLabel}>Mobile</Text>
                <Text style={s.fieldVal}>{clientPhone}</Text>
              </View>
            ) : null}
            {clientEmail ? (
              <View>
                <Text style={s.fieldLabel}>Email</Text>
                <Text style={s.fieldVal}>{clientEmail}</Text>
              </View>
            ) : null}
          </View>

          <View style={s.box}>
            <Text style={s.secLabel}>{isGst ? "Supply Details" : "Invoice Details"}</Text>
            {isGst && invoice.supplier_gstin ? (
              <View>
                <Text style={s.fieldLabel}>Supplier GSTIN</Text>
                <Text style={s.fieldVal}>{invoice.supplier_gstin}</Text>
              </View>
            ) : null}
            {isGst && invoice.place_of_supply ? (
              <View>
                <Text style={s.fieldLabel}>Place of Supply</Text>
                <Text style={s.fieldVal}>{invoice.place_of_supply}</Text>
              </View>
            ) : null}
            {isGst ? (
              <View>
                <Text style={s.fieldLabel}>Supply Type</Text>
                <Text style={s.fieldVal}>
                  {invoice.is_interstate ? "Interstate (IGST)" : "Intrastate (CGST + SGST)"}
                </Text>
              </View>
            ) : null}
            {!isGst ? (
              <View>
                <Text style={s.fieldLabel}>Invoice Type</Text>
                <Text style={s.fieldVal}>{invoice.invoice_type}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ========== ITEMS TABLE ========== */}
        <View style={s.table}>
          {/* header */}
          <View style={s.thRow}>
            <View style={[s.hc, s.cSr]}><Text style={s.hText}>Sr.</Text></View>
            <View style={[s.hc, s.cDesc]}><Text style={s.hText}>Description</Text></View>
            <View style={[s.hc, s.cHsn]}><Text style={s.hText}>HSN/SAC</Text></View>
            <View style={[s.hc, s.cQty]}><Text style={[s.hText, s.right]}>Qty</Text></View>
            <View style={[s.hc, s.cRate]}><Text style={[s.hText, s.right]}>Rate</Text></View>
            <View style={[s.hc, s.cTax]}><Text style={[s.hText, s.right]}>Tax</Text></View>
            <View style={[s.hcEnd, s.cAmt]}><Text style={[s.hText, s.right]}>Amount</Text></View>
          </View>
          {/* rows */}
          {items.map((item, i) => {
            const taxStr = item.igst_percent > 0
              ? `${item.igst_percent}%`
              : item.cgst_percent > 0
                ? `${item.cgst_percent + item.sgst_percent}%`
                : "0%";
            return (
              <View key={item.id} style={i % 2 === 1 ? s.tdRowAlt : s.tdRow}>
                <View style={[s.dc, s.cSr]}><Text style={{ fontSize: 9, paddingLeft: 2 }}>{i + 1}</Text></View>
                <View style={[s.dc, s.cDesc]}>
                  <Text style={{ fontSize: 9 }}>{item.description}</Text>
                  {item.unit && item.unit !== "unit" ? (
                    <Text style={{ fontSize: 7, color: MUTED, marginTop: 1 }}>Unit: {item.unit}</Text>
                  ) : null}
                </View>
                <View style={[s.dc, s.cHsn]}><Text style={{ fontSize: 8.5 }}>{item.hsn_sac || "-"}</Text></View>
                <View style={[s.dc, s.cQty]}><Text style={[{ fontSize: 9 }, s.right]}>{item.quantity}</Text></View>
                <View style={[s.dc, s.cRate]}><Text style={[{ fontSize: 9 }, s.right]}>{fmtCurrency(item.rate_paise)}</Text></View>
                <View style={[s.dc, s.cTax]}><Text style={[{ fontSize: 9 }, s.right]}>{taxStr}</Text></View>
                <View style={[s.dcEnd, s.cAmt]}>
                  <Text style={[{ fontSize: 9, fontFamily: "Helvetica-Bold" }, s.right]}>
                    {fmtCurrency(item.total_paise)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* ========== TOTALS ========== */}
        <View style={s.totWrap}>
          <View style={s.totBox}>
            <View style={s.totRow}>
              <Text style={s.totLabel}>Subtotal</Text>
              <Text style={s.totVal}>{fmtCurrency(invoice.subtotal_paise)}</Text>
            </View>
            {invoice.discount_amount_paise > 0 ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Discount</Text>
                <Text style={s.totVal}>-{fmtCurrency(invoice.discount_amount_paise)}</Text>
              </View>
            ) : null}
            {isGst && !invoice.is_interstate ? (
              <>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>CGST</Text>
                  <Text style={s.totVal}>{fmtCurrency(invoice.cgst_amount_paise)}</Text>
                </View>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>SGST</Text>
                  <Text style={s.totVal}>{fmtCurrency(invoice.sgst_amount_paise)}</Text>
                </View>
              </>
            ) : null}
            {isGst && invoice.is_interstate ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>IGST</Text>
                <Text style={s.totVal}>{fmtCurrency(invoice.igst_amount_paise)}</Text>
              </View>
            ) : null}
            {!isGst && invoice.total_tax_paise > 0 ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Tax</Text>
                <Text style={s.totVal}>{fmtCurrency(invoice.total_tax_paise)}</Text>
              </View>
            ) : null}
            <View style={s.grandRow}>
              <Text style={s.grandText}>Grand Total</Text>
              <Text style={s.grandText}>{fmtCurrency(invoice.grand_total_paise)}</Text>
            </View>
          </View>
        </View>

        {/* ========== AMOUNT IN WORDS ========== */}
        <View style={s.wordsRow}>
          <Text style={{ fontSize: 8, fontStyle: "italic", color: "#475569" }}>
            Amount in words: {numberToWords(invoice.grand_total_paise)}
          </Text>
        </View>

        {/* ========== DECLARATION ========== */}
        <View style={s.declBox}>
          <Text style={[s.secLabel, { marginBottom: 3 }]}>Declaration</Text>
          <Text style={{ fontSize: 8, lineHeight: 1.4, color: "#475569" }}>
            We declare that this invoice shows the actual price of the services described and that all
            particulars are true and correct.
          </Text>
        </View>

        {/* ========== BANK + SIGNATURE ========== */}
        <View style={s.bottom}>
          {settings.bank_account_number ? (
            <View style={s.bankBox}>
              <Text style={[s.secLabel, { marginBottom: 5 }]}>Bank Details</Text>
              {settings.bank_name ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>Bank Name</Text>
                  <Text style={s.bankVal}>{settings.bank_name}</Text>
                </View>
              ) : null}
              {settings.bank_account_name ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>Account Name</Text>
                  <Text style={s.bankVal}>{settings.bank_account_name}</Text>
                </View>
              ) : null}
              <View style={s.bankRow}>
                <Text style={s.bankLbl}>Account No.</Text>
                <Text style={[s.bankVal, s.bold]}>{settings.bank_account_number}</Text>
              </View>
              {settings.bank_ifsc ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>IFSC Code</Text>
                  <Text style={[s.bankVal, s.bold]}>{settings.bank_ifsc}</Text>
                </View>
              ) : null}
              {settings.bank_branch ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>Branch</Text>
                  <Text style={s.bankVal}>{settings.bank_branch}</Text>
                </View>
              ) : null}
              {settings.bank_upi_id ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>UPI ID</Text>
                  <Text style={s.bankVal}>{settings.bank_upi_id}</Text>
                </View>
              ) : null}
              {UPI_QR_SRC ? (
                <View style={{ marginTop: 8, alignItems: "flex-start" }}>
                  <Image src={UPI_QR_SRC} style={{ width: 72, height: 72 }} />
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <View style={s.sigBox}>
            <View />
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 8, color: MUTED }}>For {company.name}</Text>
              {SIG_SRC ? <Image src={SIG_SRC} style={{ width: 100, height: 60, marginTop: 6, marginBottom: 4 }} /> : <View style={s.sigLine} />}
              <Text style={{ fontSize: 8, color: MUTED }}>Authorized Signatory</Text>
              {settings.authorized_signatory_name ? (
                <Text style={[s.bold, { fontSize: 9, marginTop: 4 }]}>
                  {settings.authorized_signatory_name}
                </Text>
              ) : null}
              {settings.authorized_signatory_title ? (
                <Text style={{ fontSize: 8, color: MUTED }}>{settings.authorized_signatory_title}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* ========== TERMS + NOTES ========== */}
        {(invoice.payment_terms || invoice.notes) ? (
          <View style={{ marginHorizontal: 30, marginTop: 10 }}>
            {invoice.payment_terms ? (
              <View style={{ marginBottom: 6 }}>
                <Text style={[s.bold, { fontSize: 8, color: RED }]}>Payment Terms</Text>
                <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.payment_terms}</Text>
              </View>
            ) : null}
            {invoice.notes ? (
              <View>
                <Text style={[s.bold, { fontSize: 8, color: RED }]}>Notes</Text>
                <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.notes}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ========== FOOTER ========== */}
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
