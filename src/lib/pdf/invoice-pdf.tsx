import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  Svg,
  Path,
  Circle,
  Font,
} from "@react-pdf/renderer";
import fs from "fs";
import path from "path";
import { fmtCurrency, fmtDate, numberToWords } from "./helpers";
import type { Invoice, InvoiceItem, Company, CompanySettings } from "@/types";
import { DEJAVU_SANS_B64, DEJAVU_SANS_BOLD_B64 } from "./font-data";

// ─── Font registration ────────────────────────────────────────────────────────
// Fonts are embedded as base64 constants (font-data.ts) — no filesystem or
// network dependencies at runtime; always bundled with the serverless function.
Font.register({
  family: "DejaVuSans",
  fonts: [
    { src: `data:font/truetype;base64,${DEJAVU_SANS_B64}` },
    { src: `data:font/truetype;base64,${DEJAVU_SANS_B64}`, fontStyle: "italic" },
    { src: `data:font/truetype;base64,${DEJAVU_SANS_BOLD_B64}`, fontWeight: "bold" },
    { src: `data:font/truetype;base64,${DEJAVU_SANS_BOLD_B64}`, fontWeight: "bold", fontStyle: "italic" },
  ],
});
Font.register({
  family: "DejaVuSans-Bold",
  fonts: [
    { src: `data:font/truetype;base64,${DEJAVU_SANS_BOLD_B64}` },
    { src: `data:font/truetype;base64,${DEJAVU_SANS_BOLD_B64}`, fontStyle: "italic" },
  ],
});
Font.registerHyphenationCallback(w => [w]);

function loadAsset(filename: string, mime: string): string {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public", filename));
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch { return ""; }
}

const RED = "#C0392B";
const BLACK = "#1a1a1a";
const BORDER = "#cbd5e1";
const TABLE_BORDER = "#94a3b8";
const MUTED = "#64748b";
const LIGHT = "#f8fafc";

/* ---- tiny SVG icon helpers (react-pdf SVG support) ---- */
function IconPin() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z" fill={MUTED} />
    </Svg>
  );
}
function IconMail() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" fill={MUTED} />
    </Svg>
  );
}
function IconPhone() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" fill={MUTED} />
    </Svg>
  );
}
function IconGlobe() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill={MUTED} />
    </Svg>
  );
}
function IconCalendar() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M20 3h-1V1h-2v2H7V1H5v2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 18H4V8h16v13z" fill={MUTED} />
    </Svg>
  );
}
function IconPerson() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill={RED} />
    </Svg>
  );
}
function IconTruck() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5S5.17 15.5 6 15.5s1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" fill={RED} />
    </Svg>
  );
}
function IconBank() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zM11.5 1L2 6v2h19V6l-9.5-5z" fill={RED} />
    </Svg>
  );
}
function IconDeclaration() {
  return (
    <Svg width={8} height={8} viewBox="0 0 24 24">
      <Path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" fill={RED} />
    </Svg>
  );
}

const s = StyleSheet.create({
  page: { paddingBottom: 52, fontSize: 9, fontFamily: "DejaVuSans", color: BLACK, backgroundColor: "white" },
  bar: { height: 5, backgroundColor: RED },

  /* header */
  header: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 30, paddingTop: 18, paddingBottom: 14 },
  logo: { width: 148, maxHeight: 60 },
  tagline: { fontSize: 7.5, color: MUTED, letterSpacing: 0.5, marginTop: 4 },
  companyName: { fontSize: 9, fontFamily: "DejaVuSans-Bold", marginTop: 8 },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  companyLine: { fontSize: 7.5, color: "#475569" },
  titleWrap: { alignItems: "flex-end" },
  title: { fontSize: 20, fontFamily: "DejaVuSans-Bold", color: RED },
  invoiceNo: { fontSize: 10.5, fontFamily: "DejaVuSans-Bold", marginTop: 5 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  metaLabel: { fontSize: 7.5, color: MUTED, width: 72 },
  metaVal: { fontSize: 7.5, color: BLACK },

  /* dividers */
  divider: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },

  /* two-col sections */
  cols: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 10, gap: 14 },
  box: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: LIGHT },
  secLabelRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 7 },
  secLabel: { fontSize: 7.5, fontFamily: "DejaVuSans-Bold", color: RED, textTransform: "uppercase", letterSpacing: 0.8 },
  bold: { fontFamily: "DejaVuSans-Bold" },
  fieldLabel: { fontSize: 7.5, color: MUTED, marginTop: 4 },
  fieldVal: { fontSize: 8.5, marginTop: 1 },

  /* table */
  table: { marginHorizontal: 30, marginTop: 8, borderWidth: 0.5, borderColor: TABLE_BORDER },
  thRow: { flexDirection: "row", backgroundColor: RED },
  tdRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER },
  tdRowAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: TABLE_BORDER, backgroundColor: "#fafafa" },
  right: { textAlign: "right" },
  hc: { paddingVertical: 6, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: "rgba(255,255,255,0.3)" },
  hcEnd: { paddingVertical: 6, paddingHorizontal: 5 },
  hText: { color: "white", fontFamily: "DejaVuSans-Bold", fontSize: 7.5 },
  dc: { paddingVertical: 5, paddingHorizontal: 5, borderRightWidth: 0.5, borderRightColor: BORDER },
  dcEnd: { paddingVertical: 5, paddingHorizontal: 5 },
  cSr: { width: 24 },
  cDesc: { flex: 1 },
  cHsn: { width: 52 },
  cQty: { width: 30 },
  cRate: { width: 68 },
  cTax: { width: 36 },
  cAmt: { width: 76 },

  /* totals */
  totWrap: { flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 30, marginTop: 8 },
  totBox: { width: 230, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, overflow: "hidden" },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingHorizontal: 10 },
  totLabel: { color: MUTED, fontSize: 8.5 },
  totVal: { fontFamily: "DejaVuSans-Bold", fontSize: 8.5 },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7, paddingHorizontal: 10, backgroundColor: RED, marginTop: 2 },
  grandText: { color: "white", fontFamily: "DejaVuSans-Bold", fontSize: 11 },

  /* words */
  wordsRow: { marginHorizontal: 30, marginTop: 8, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: LIGHT, borderRadius: 3, borderWidth: 0.5, borderColor: BORDER },

  /* bottom */
  bottom: { flexDirection: "row", marginHorizontal: 30, marginTop: 12, gap: 14 },
  bankBox: { flex: 1.5, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: LIGHT },
  bankRow: { flexDirection: "row", paddingVertical: 2, alignItems: "flex-start", flexWrap: "nowrap" },
  bankLbl: { width: 58, color: MUTED, fontSize: 6, flexShrink: 0 },
  bankVal: { flex: 1, fontSize: 6, fontFamily: "DejaVuSans-Bold", flexShrink: 1 },
  declBox: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 4, padding: 10, backgroundColor: LIGHT },

  /* footer */
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, borderTopWidth: 0.5, borderTopColor: BORDER, paddingVertical: 7, paddingHorizontal: 30, flexDirection: "row", justifyContent: "space-between", backgroundColor: "white" },
  footerText: { fontSize: 7, color: MUTED },
});

interface InvoicePdfProps {
  invoice: Invoice;
  items: InvoiceItem[];
  company: Company;
  settings: CompanySettings;
  logoSrc?: string;
  signatureSrc?: string;
  qrSrc?: string;
  clientPhone?: string | null;
  clientEmail?: string | null;
}

function fmtWebsite(url: string | null): string {
  if (!url) return "";
  let s = url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (!s.startsWith("www.")) s = "www." + s;
  return s;
}

export function InvoicePdf({ invoice, items, company, settings, logoSrc, signatureSrc, qrSrc, clientPhone, clientEmail }: InvoicePdfProps) {
  const LOGO_SRC = logoSrc || loadAsset("logo-full.png", "image/png");
  const SIG_SRC = signatureSrc || null;
  const UPI_QR_SRC = qrSrc || null;
  const addr1 = company.address_line1 || "";
  const addr2 = company.address_line2 || "";
  const cityLine = [company.city, company.state].filter(Boolean).join(", ") + (company.pincode ? " - " + company.pincode : "");
  const fullAddr = [addr1, addr2, cityLine].filter(Boolean).join(", ");

  const isGst = invoice.is_gst_invoice;
  const isDraft = !invoice.invoice_number;
  const invCurrency: string = invoice.currency ?? "INR";
  const invExchangeRate: number = invoice.exchange_rate ?? 1;

  function fmt(paise: number): string {
    if (invCurrency === "INR") return fmtCurrency(paise);
    const foreign = paise / (invExchangeRate * 100);
    const parts = foreign.toFixed(2).split(".");
    return `${invCurrency} ${parts[0]}.${parts[1]}`;
  }

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.bar} />

        {/* HEADER */}
        <View style={s.header}>
          <View style={{ maxWidth: 290 }}>
            {LOGO_SRC
              ? <Image src={LOGO_SRC} style={s.logo} />
              : <Text style={{ fontSize: 20, fontFamily: "DejaVuSans-Bold" }}>{company.name.toUpperCase()}</Text>}
            <Text style={s.tagline}>Innovate  •  Automate  •  Grow</Text>
            <Text style={s.companyName}>{company.name}</Text>
            {fullAddr ? (
              <View style={s.iconRow}>
                <IconPin /><Text style={s.companyLine}>{fullAddr}</Text>
              </View>
            ) : null}
            {company.email ? (
              <View style={s.iconRow}>
                <IconMail /><Text style={s.companyLine}>{company.email}</Text>
              </View>
            ) : null}
            {company.phone ? (
              <View style={s.iconRow}>
                <IconPhone /><Text style={s.companyLine}>{company.phone}</Text>
              </View>
            ) : null}
            {company.website ? (
              <View style={s.iconRow}>
                <IconGlobe /><Text style={s.companyLine}>{fmtWebsite(company.website)}</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              {company.gstin ? <Text style={[s.companyLine, { fontFamily: "DejaVuSans-Bold" }]}>GSTIN: {company.gstin}</Text> : null}
              {company.pan ? <Text style={[s.companyLine, { fontFamily: "DejaVuSans-Bold" }]}>PAN: {company.pan}</Text> : null}
              {company.cin ? <Text style={s.companyLine}>CIN: {company.cin}</Text> : null}
            </View>
          </View>

          <View style={s.titleWrap}>
            <Text style={s.title}>INVOICE</Text>
            {isDraft
              ? <Text style={{ fontSize: 10, fontFamily: "DejaVuSans-Bold", color: MUTED, marginTop: 4 }}>DRAFT</Text>
              : <Text style={s.invoiceNo}>Invoice No. : {invoice.invoice_number}</Text>}
            <View style={{ marginTop: 6, gap: 1 }}>
              <View style={s.metaRow}>
                <IconCalendar />
                <Text style={s.metaLabel}>Invoice Date :</Text>
                <Text style={s.metaVal}>{fmtDate(invoice.invoice_date)}</Text>
              </View>
              {invoice.due_date ? (
                <View style={s.metaRow}>
                  <IconCalendar />
                  <Text style={s.metaLabel}>Due Date      :</Text>
                  <Text style={s.metaVal}>{fmtDate(invoice.due_date)}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View style={s.divider} />

        {/* BILL TO + SUPPLY */}
        <View style={s.cols}>
          <View style={s.box}>
            <View style={s.secLabelRow}>
              <IconPerson /><Text style={s.secLabel}>Bill To</Text>
            </View>
            <Text style={[s.bold, { fontSize: 10 }]}>{invoice.client_name_snapshot}</Text>
            {invoice.client_address_snapshot ? (
              <View style={[s.iconRow, { marginTop: 4 }]}>
                <IconPin />
                <Text style={{ fontSize: 8, color: "#475569", flex: 1, lineHeight: 1.4 }}>{invoice.client_address_snapshot}</Text>
              </View>
            ) : null}
            {invoice.client_gstin_snapshot ? (
              <View style={{ marginTop: 4 }}>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={[s.fieldVal, s.bold]}>{invoice.client_gstin_snapshot}</Text>
              </View>
            ) : null}
            {invoice.is_gst_invoice && invoice.place_of_supply ? (
              <View style={{ marginTop: 4 }}>
                <Text style={s.fieldLabel}>Place of supply</Text>
                <Text style={s.fieldVal}>{invoice.place_of_supply} ({invoice.is_interstate ? "IGST" : "CGST + SGST"})</Text>
              </View>
            ) : null}
            {clientPhone ? (
              <View style={[s.iconRow, { marginTop: 3 }]}>
                <IconPhone /><Text style={s.companyLine}>{clientPhone}</Text>
              </View>
            ) : null}
            {clientEmail ? (
              <View style={[s.iconRow, { marginTop: 2 }]}>
                <IconMail /><Text style={s.companyLine}>{clientEmail}</Text>
              </View>
            ) : null}
          </View>

        </View>

        {/* ITEMS TABLE */}
        <View style={s.table}>
          <View style={s.thRow} minPresenceAhead={80}>
            <View style={[s.hc, s.cSr]}><Text style={s.hText}>Sr.</Text></View>
            <View style={[s.hc, s.cDesc]}><Text style={s.hText}>Description</Text></View>
            <View style={[s.hc, s.cHsn]}><Text style={s.hText}>HSN/SAC</Text></View>
            <View style={[s.hc, s.cQty]}><Text style={[s.hText, s.right]}>Qty</Text></View>
            <View style={[s.hc, s.cRate]}><Text style={[s.hText, s.right]}>Rate (Rs.)</Text></View>
            <View style={[s.hc, s.cTax]}><Text style={[s.hText, s.right]}>Tax</Text></View>
            <View style={[s.hcEnd, s.cAmt]}><Text style={[s.hText, s.right]}>Amount (Rs.)</Text></View>
          </View>
          {(() => {
            let srNum = 0;
            return items.map((item, i) => {
              if (item.is_heading) {
                return (
                  <View key={item.id} style={[s.tdRow, { backgroundColor: "#f1f5f9" }]}>
                    <View style={[s.dc, s.cSr]}><Text style={{ fontSize: 8.5 }}> </Text></View>
                    <View style={[s.dc, { flex: 1, paddingRight: 4 }]}>
                      <Text style={{ fontSize: 9, fontFamily: "DejaVuSans-Bold" }}>{item.description}</Text>
                    </View>
                    <View style={[s.dcEnd, s.cAmt]}><Text style={{ fontSize: 8.5 }}> </Text></View>
                  </View>
                );
              }
              srNum += 1;
              const isSubItem = !!item.parent_item_id;
              const taxStr = item.igst_percent > 0
                ? `${item.igst_percent}%`
                : item.cgst_percent > 0
                  ? `${item.cgst_percent + item.sgst_percent}%`
                  : "0%";
              return (
                <View key={item.id} style={i % 2 === 1 ? s.tdRowAlt : s.tdRow}>
                  <View style={[s.dc, s.cSr]}><Text style={{ fontSize: 8.5 }}>{srNum}</Text></View>
                  <View style={[s.dc, s.cDesc]}>
                    {isSubItem ? (
                      <Text style={{ fontSize: 8.5, color: MUTED, marginLeft: 6 }}>
                        {"  └ "}{item.description}
                      </Text>
                    ) : (
                      <Text style={{ fontSize: 8.5 }}>{item.description}</Text>
                    )}
                    {Number(item.discount_amount_paise) > 0 ? (
                      <Text style={{ fontSize: 7, color: MUTED, marginTop: 1, marginLeft: isSubItem ? 12 : 0 }}>
                        {Number(item.discount_percent) > 0
                          ? `Discount ${Number(item.discount_percent)}%: -${fmtCurrency(item.discount_amount_paise)}`
                          : `Discount: -${fmtCurrency(item.discount_amount_paise)}`}
                      </Text>
                    ) : null}
                    {item.unit && item.unit !== "unit" ? (
                      <Text style={{ fontSize: 7, color: MUTED, marginTop: 1, marginLeft: isSubItem ? 12 : 0 }}>Unit: {item.unit}</Text>
                    ) : null}
                  </View>
                  <View style={[s.dc, s.cHsn]}><Text style={{ fontSize: 8.5 }}>{item.hsn_sac || "-"}</Text></View>
                  <View style={[s.dc, s.cQty]}><Text style={[{ fontSize: 8.5 }, s.right]}>{item.quantity}</Text></View>
                  <View style={[s.dc, s.cRate]}><Text style={[{ fontSize: 8.5 }, s.right]}>{fmt(item.rate_paise)}</Text></View>
                  <View style={[s.dc, s.cTax]}><Text style={[{ fontSize: 8.5 }, s.right]}>{taxStr}</Text></View>
                  <View style={[s.dcEnd, s.cAmt]}>
                    <Text style={[{ fontSize: 8.5, fontFamily: "DejaVuSans-Bold" }, s.right]}>
                      {fmt(item.total_paise)}
                    </Text>
                  </View>
                </View>
              );
            });
          })()}
        </View>

        {/* TOTALS */}
        <View style={s.totWrap} wrap={false}>
          <View style={s.totBox}>
            <View style={s.totRow}>
              <Text style={s.totLabel}>Subtotal</Text>
              <Text style={s.totVal}>{fmt(invoice.subtotal_paise)}</Text>
            </View>
            {invoice.discount_amount_paise > 0 ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Discount</Text>
                <Text style={s.totVal}>-{fmt(invoice.discount_amount_paise)}</Text>
              </View>
            ) : null}
            {isGst && !invoice.is_interstate ? (
              <>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>CGST (9%)</Text>
                  <Text style={s.totVal}>{fmt(invoice.cgst_amount_paise)}</Text>
                </View>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>SGST (9%)</Text>
                  <Text style={s.totVal}>{fmt(invoice.sgst_amount_paise)}</Text>
                </View>
              </>
            ) : null}
            {isGst && invoice.is_interstate ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>IGST</Text>
                <Text style={s.totVal}>{fmt(invoice.igst_amount_paise)}</Text>
              </View>
            ) : null}
            {!isGst && invoice.total_tax_paise > 0 ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>Tax</Text>
                <Text style={s.totVal}>{fmt(invoice.total_tax_paise)}</Text>
              </View>
            ) : null}
            <View style={s.grandRow}>
              <Text style={s.grandText}>Grand Total</Text>
              <Text style={s.grandText}>{fmt(invoice.grand_total_paise)}</Text>
            </View>
            {invoice.amount_paid_paise > 0 ? (
              <>
                <View style={s.totRow}>
                  <Text style={s.totLabel}>Amount Paid</Text>
                  <Text style={[s.totVal, { color: "#16a34a" }]}>-{fmt(invoice.amount_paid_paise)}</Text>
                </View>
                <View style={[s.grandRow, { borderTopColor: "#94a3b8" }]}>
                  <Text style={s.grandText}>Balance Due</Text>
                  <Text style={[s.grandText, { color: RED }]}>{fmt(invoice.outstanding_paise)}</Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {/* AMOUNT IN WORDS / EXCHANGE RATE */}
        {invCurrency === "INR" ? (
          <View style={s.wordsRow} wrap={false}>
            <Text style={{ fontSize: 8, color: "#475569" }}>
              <Text style={s.bold}>Amount in Words:  </Text>
              {numberToWords(invoice.grand_total_paise)}
            </Text>
          </View>
        ) : (
          <View style={s.wordsRow} wrap={false}>
            <Text style={{ fontSize: 8, color: "#475569" }}>
              <Text style={s.bold}>Exchange Rate:  </Text>
              {`1 ${invCurrency} = Rs. ${invExchangeRate.toFixed(2)} | Total in INR: ${fmtCurrency(invoice.grand_total_paise)}`}
            </Text>
          </View>
        )}

        {/* BANK + DECLARATION */}
        <View style={s.bottom} wrap={false}>
          {settings.bank_account_number ? (
            <View style={s.bankBox}>
              <View style={s.secLabelRow}>
                <IconBank /><Text style={s.secLabel}>Bank Details</Text>
              </View>
              {/* Bank rows — full width so values never wrap */}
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
                <Text style={s.bankVal}>{settings.bank_account_number}</Text>
              </View>
              {settings.bank_ifsc ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>IFSC Code</Text>
                  <Text style={s.bankVal}>{settings.bank_ifsc}</Text>
                </View>
              ) : null}
              {settings.bank_branch ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>Branch</Text>
                  <Text style={[s.bankVal, { fontFamily: "DejaVuSans" }]}>{settings.bank_branch}</Text>
                </View>
              ) : null}
              {settings.bank_upi_id ? (
                <View style={s.bankRow}>
                  <Text style={s.bankLbl}>UPI ID</Text>
                  <Text style={s.bankVal}>{settings.bank_upi_id}</Text>
                </View>
              ) : null}
              {/* QR below bank rows, centered */}
              {UPI_QR_SRC ? (
                <View style={{ alignItems: "center", marginTop: 8 }}>
                  <Image src={UPI_QR_SRC} style={{ width: 120, height: 120 }} />
                  <Text style={{ fontSize: 6, color: MUTED, marginTop: 3, textAlign: "center" }}>Scan to Pay</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <View style={s.declBox}>
            <View>
              <View style={s.secLabelRow}>
                <IconDeclaration /><Text style={s.secLabel}>Declaration</Text>
              </View>
              <Text style={{ fontSize: 7.5, lineHeight: 1.5, color: "#475569" }}>
                We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", marginTop: 12 }}>
              <Text style={{ fontSize: 7.5, color: MUTED }}>For {company.name}</Text>
              {SIG_SRC
                ? <Image src={SIG_SRC} style={{ width: 90, height: 46, marginTop: 6, marginBottom: 2 }} />
                : <View style={{ width: 130, borderBottomWidth: 1, borderBottomColor: BLACK, marginTop: 20, marginBottom: 4 }} />}
              <Text style={[s.bold, { fontSize: 8.5, color: RED, marginTop: 2 }]}>Authorized Signatory</Text>
              <Text style={{ fontSize: 7.5, color: MUTED }}>
                {settings.authorized_signatory_title || "Director"}
              </Text>
            </View>
          </View>
        </View>

        {/* TERMS + NOTES */}
        {(invoice.payment_terms || invoice.notes) ? (
          <View style={{ marginHorizontal: 30, marginTop: 10 }}>
            {invoice.payment_terms ? (
              <View style={{ marginBottom: 5 }} wrap={false}>
                <Text style={[s.bold, { fontSize: 8, color: RED }]}>Payment Terms</Text>
                <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.payment_terms}</Text>
              </View>
            ) : null}
            {invoice.notes ? (
              <View wrap={false}>
                <Text style={[s.bold, { fontSize: 8, color: RED }]}>Notes</Text>
                <Text style={{ fontSize: 8, lineHeight: 1.4, marginTop: 2 }}>{invoice.notes}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* FOOTER */}
        <View style={s.footer}>
          <Text style={s.footerText}>by Papr</Text>
          <Text style={[s.footerText, { textAlign: "center" }]}>
            {company.name}
            {company.cin ? ` | CIN: ${company.cin}` : ""}
            {company.gstin ? ` | GSTIN: ${company.gstin}` : ""}
            {"\n"}This is a computer-generated invoice and does not require a physical signature.
          </Text>
          {company.website ? (
            <Text style={[s.footerText, { textAlign: "right" }]}>{fmtWebsite(company.website)}</Text>
          ) : <Text style={s.footerText}> </Text>}
        </View>
      </Page>
    </Document>
  );
}
