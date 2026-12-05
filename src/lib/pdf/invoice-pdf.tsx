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
  page: { paddingBottom: 50, fontSize: 9, fontFamily: "Helvetica", color: BLACK },
  bar: { height: 5, backgroundColor: RED },

  /* ---- header ---- */
  header: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 30, paddingTop: 20, paddingBottom: 14 },
  logoWrap: { marginBottom: 4 },
  logo: { width: 148, height: 30 },
  tagline: { fontSize: 7.5, color: MUTED, letterSpacing: 0.8, marginTop: 3 },
  companyName: { fontSize: 8.5, fontFamily: "Helvetica-Bold", color: BLACK, marginTop: 7 },
  companyLine: { fontSize: 7.5, color: "#475569", marginTop: 2 },
  titleWrap: { alignItems: "flex-end" },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", color: RED },
  invoiceNo: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 5, color: BLACK },
  metaRow: { flexDirection: "row", marginTop: 3, gap: 6 },
  metaLabel: { fontSize: 8, color: MUTED },
  metaVal: { fontSize: 8, color: BLACK },

  /* ---- dividers ---- */
  divider: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },
  thinDiv: { borderBottomWidth: 0.5, borderBottomColor: BORDER, marginHorizontal: 30 },

  /* ---- two-col sections ---- */
  cols: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 10, gap: 16 },
  box: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: "#fafafa" },
  secLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: RED, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  fieldLabel: { fontSize: 7.5, color: MUTED, marginTop: 4 },
  fieldVal: { fontSize: 9, marginTop: 1 },

  /* ---- table ---- */
  table: { marginHorizontal: 30, marginTop: 8, borderWidth: 0.5, borderColor: TABLE_BORDER, borderRadius: 2 },
  thRow: { flexDirection: "row", backgroundColor: RED, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  tdRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER },
  tdRowAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER, backgroundColor: "#fafafa" },
  right: { textAlign: "right" },
  hc: { paddingVertical: 6, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: "rgba(255,255,255,0.3)" },
  hcEnd: { paddingVertical: 6, paddingHorizontal: 5 },
  hText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 7.5 },
  dc: { paddingVertical: 5, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: BORDER },
  dcEnd: { paddingVertical: 5, paddingHorizontal: 5 },
  cSr: { width: 25 },
  cDesc: { flex: 1 },
  cHsn: { width: 52 },
  cQty: { width: 32 },
  cRate: { width: 68 },
  cTax: { width: 38 },
  cAmt: { width: 78 },

  /* ---- totals ---- */
  totWrap: { flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 30, marginTop: 8 },
  totBox: { width: 230, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, overflow: "hidden" },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingHorizontal: 10 },
  totLabel: { color: MUTED, fontSize: 9 },
  totVal: { fontFamily: "Helvetica-Bold", fontSize: 9, textAlign: "right" },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7, paddingHorizontal: 10, backgroundColor: RED, marginTop: 2 },
  grandText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 11 },

  /* ---- amount in words ---- */
  wordsRow: { marginHorizontal: 30, marginTop: 8, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: LIGHT, borderRadius: 3, borderWidth: 0.5, borderColor: BORDER },

  /* ---- bottom: bank + declaration ---- */
  bottom: { flexDirection: "row", marginHorizontal: 30, marginTop: 14, gap: 16 },
  bankBox: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: "#fafafa" },
  bankRow: { flexDirection: "row", paddingVertical: 1.5 },
  bankLbl: { width: 82, color: MUTED, fontSize: 8 },
  bankVal: { flex: 1, fontSize: 8 },
  declBox: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: "#fafafa", justifyContent: "space-between" },

  /* ---- footer ---- */
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, borderTopWidth: 0.5, borderTopColor: BORDER, paddingTop: 6, paddingBottom: 8, paddingHorizontal: 30, flexDirection: "row", justifyContent: "space-between", backgroundColor: "white" },
  footerText: { fontSize: 7, color: MUTED },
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
        {/* Top red bar */}
        <View style={s.bar} />

        {/* ========== HEADER ========== */}
        <View style={s.header}>
          <View style={{ maxWidth: 300 }}>
            <View style={s.logoWrap}>
              {LOGO_SRC
                ? <Image src={LOGO_SRC} style={s.logo} />
                : <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", letterSpacing: 2 }}>SARVOPAYA</Text>}
            </View>
            <Text style={s.tagline}>Innovate  •  Automate  •  Grow</Text>
            <Text style={s.companyName}>{company.name}</Text>
            {addr1 ? <Text style={s.companyLine}>📍  {addr1}{addr2 ? `, ${addr2}` : ""}{cityLine.trim() ? `, ${cityLine}` : ""}</Text> : null}
            {company.email ? <Text style={s.companyLine}>✉  {company.email}</Text> : null}
            {company.phone ? <Text style={s.companyLine}>📞  {company.phone}</Text> : null}
            {company.website ? <Text style={s.companyLine}>🌐  {company.website}</Text> : null}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 3 }}>
              {company.gstin ? <Text style={s.companyLine}>GSTIN: {company.gstin}</Text> : null}
              {company.pan ? <Text style={s.companyLine}>PAN: {company.pan}</Text> : null}
              {company.cin ? <Text style={s.companyLine}>CIN: {company.cin}</Text> : null}
            </View>
          </View>

          <View style={s.titleWrap}>
            <Text style={s.title}>{isGst ? "TAX INVOICE" : "INVOICE"}</Text>
            {isDraft
              ? <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: MUTED, marginTop: 4 }}>DRAFT</Text>
              : <Text style={s.invoiceNo}>Invoice No. : {invoice.invoice_number}</Text>}
            <View style={{ marginTop: 6, gap: 2 }}>
              <View style={s.metaRow}>
                <Text style={s.metaLabel}>📅 Invoice Date :</Text>
                <Text style={s.metaVal}>{fmtDate(invoice.invoice_date)}</Text>
              </View>
              {invoice.due_date ? (
                <View style={s.metaRow}>
                  <Text style={s.metaLabel}>📅 Due Date    :</Text>
                  <Text style={s.metaVal}>{fmtDate(invoice.due_date)}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View style={s.divider} />

        {/* ========== BILL-TO + SUPPLY ========== */}
        <View style={s.cols}>
          <View style={s.box}>
            <Text style={s.secLabel}>👤  Bill To</Text>
            <Text style={[s.bold, { fontSize: 10 }]}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot ? (
              <Text style={{ fontSize: 8.5, marginTop: 3, lineHeight: 1.4, color: "#475569" }}>
                📍  {invoice.client_address_snapshot}
              </Text>
            ) : null}
            {invoice.client_gstin_snapshot ? (
              <View style={{ marginTop: 4 }}>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={s.fieldVal}>{invoice.client_gstin_snapshot}</Text>
              </View>
            ) : null}
            {clientPhone ? <Text style={[s.companyLine, { marginTop: 3 }]}>📞  {clientPhone}</Text> : null}
            {clientEmail ? <Text style={[s.companyLine, { marginTop: 2 }]}>✉  {clientEmail}</Text> : null}
          </View>

          <View style={s.box}>
            <Text style={s.secLabel}>🚚  {isGst ? "Supply Details" : "Invoice Details"}</Text>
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
                  {invoice.is_interstate ? "Interstate (IGST)" : "Intra-state (CGST + SGST)"}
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
          <View style={s.thRow}>
            <View style={[s.hc, s.cSr]}><Text style={s.hText}>Sr.</Text></View>
            <View style={[s.hc, s.cDesc]}><Text style={s.hText}>Description</Text></View>
            <View style={[s.hc, s.cHsn]}><Text style={s.hText}>HSN/SAC</Text></View>
            <View style={[s.hc, s.cQty]}><Text style={[s.hText, s.right]}>Qty</Text></View>
            <View style={[s.hc, s.cRate]}><Text style={[s.hText, s.right]}>Rate (₹)</Text></View>
            <View style={[s.hc, s.cTax]}><Text style={[s.hText, s.right]}>Tax</Text></View>
            <View style={[s.hcEnd, s.cAmt]}><Text style={[s.hText, s.right]}>Amount (₹)</Text></View>
          </View>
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
                  <Text style={s.totLabel}>CGST (9%)</Text>
                  <Text style={s.totVal}>{fmtCurrency(invoice.cgst_amount_paise)}</Text>
                </View>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>SGST (9%)</Text>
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
          <Text style={{ fontSize: 8, color: "#475569" }}>
            <Text style={s.bold}>Amount in Words:  </Text>
            {numberToWords(invoice.grand_total_paise)}
          </Text>
        </View>

        {/* ========== BANK DETAILS + DECLARATION (side by side) ========== */}
        <View style={s.bottom}>
          {/* Bank Details */}
          {settings.bank_account_number ? (
            <View style={s.bankBox}>
              <Text style={[s.secLabel, { marginBottom: 7 }]}>🏦  Bank Details</Text>
              <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                {/* QR code on the left */}
                {UPI_QR_SRC ? (
                  <View style={{ alignItems: "center" }}>
                    <Image src={UPI_QR_SRC} style={{ width: 70, height: 70 }} />
                    <Text style={{ fontSize: 6.5, color: MUTED, marginTop: 3, textAlign: "center" }}>Scan to Pay</Text>
                  </View>
                ) : null}
                {/* Account details on the right */}
                <View style={{ flex: 1 }}>
                  {settings.bank_name ? (
                    <View style={s.bankRow}>
                      <Text style={s.bankLbl}>Bank Name</Text>
                      <Text style={[s.bankVal, s.bold]}>: {settings.bank_name}</Text>
                    </View>
                  ) : null}
                  {settings.bank_account_name ? (
                    <View style={s.bankRow}>
                      <Text style={s.bankLbl}>Account Name</Text>
                      <Text style={[s.bankVal, s.bold]}>: {settings.bank_account_name}</Text>
                    </View>
                  ) : null}
                  <View style={s.bankRow}>
                    <Text style={s.bankLbl}>Account No.</Text>
                    <Text style={[s.bankVal, s.bold]}>: {settings.bank_account_number}</Text>
                  </View>
                  {settings.bank_ifsc ? (
                    <View style={s.bankRow}>
                      <Text style={s.bankLbl}>IFSC Code</Text>
                      <Text style={[s.bankVal, s.bold]}>: {settings.bank_ifsc}</Text>
                    </View>
                  ) : null}
                  {settings.bank_branch ? (
                    <View style={s.bankRow}>
                      <Text style={s.bankLbl}>Branch</Text>
                      <Text style={s.bankVal}>: {settings.bank_branch}</Text>
                    </View>
                  ) : null}
                  {settings.bank_upi_id ? (
                    <View style={s.bankRow}>
                      <Text style={s.bankLbl}>UPI ID</Text>
                      <Text style={s.bankVal}>: {settings.bank_upi_id}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          {/* Declaration + Signature */}
          <View style={s.declBox}>
            <View>
              <Text style={[s.secLabel, { marginBottom: 5 }]}>📋  Declaration</Text>
              <Text style={{ fontSize: 8, lineHeight: 1.5, color: "#475569" }}>
                We declare that this invoice shows the actual price of the services described and that all
                particulars are true and correct.
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", marginTop: 10 }}>
              <Text style={{ fontSize: 8, color: MUTED }}>For {company.name}</Text>
              {SIG_SRC
                ? <Image src={SIG_SRC} style={{ width: 90, height: 48, marginTop: 6, marginBottom: 2 }} />
                : <View style={{ width: 130, borderBottomWidth: 1, borderBottomColor: BLACK, marginTop: 20, marginBottom: 4 }} />}
              <Text style={[s.bold, { fontSize: 8.5, color: RED, marginTop: 2 }]}>Authorized Signatory</Text>
              {settings.authorized_signatory_title ? (
                <Text style={{ fontSize: 8, color: MUTED }}>{settings.authorized_signatory_title}</Text>
              ) : (
                <Text style={{ fontSize: 8, color: MUTED }}>Director</Text>
              )}
            </View>
          </View>
        </View>

        {/* ========== TERMS + NOTES ========== */}
        {(invoice.payment_terms || invoice.notes) ? (
          <View style={{ marginHorizontal: 30, marginTop: 10 }}>
            {invoice.payment_terms ? (
              <View style={{ marginBottom: 5 }}>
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
        <View style={s.footer}>
          <Text style={s.footerText}>Building Smarter Business Solutions</Text>
          <Text style={[s.footerText, { textAlign: "center" }]}>
            {company.name}
            {company.cin ? ` | CIN: ${company.cin}` : ""}
            {company.gstin ? ` | GSTIN: ${company.gstin}` : ""}
            {"\n"}This is a computer-generated invoice and does not require a physical signature.
          </Text>
          {company.website ? (
            <Text style={[s.footerText, { textAlign: "right" }]}>🌐 {company.website}</Text>
          ) : null}
        </View>
      </Page>
    </Document>
  );
}
