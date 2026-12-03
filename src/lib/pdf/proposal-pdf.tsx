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
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";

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

const RED = "#C0392B";
const BLACK = "#1a1a1a";
const BORDER = "#cbd5e1";
const TABLE_BORDER = "#94a3b8";
const MUTED = "#64748b";
const LIGHT = "#f8fafc";

const s = StyleSheet.create({
  page: { paddingBottom: 55, fontSize: 9, fontFamily: "Helvetica", color: BLACK },
  bar: { height: 4, backgroundColor: RED },

  header: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 30, paddingTop: 20, paddingBottom: 12 },
  logoWrap: { marginBottom: 6 },
  logo: { width: 140, height: 28 },
  companyLine: { fontSize: 7.5, color: "#475569", marginTop: 1.5 },
  titleWrap: { alignItems: "flex-end" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", color: RED },
  docNo: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 4 },
  meta: { fontSize: 8, color: "#475569", marginTop: 2 },

  divider: { borderBottomWidth: 2, borderBottomColor: RED, marginHorizontal: 30 },
  thinDiv: { borderBottomWidth: 0.5, borderBottomColor: BORDER, marginHorizontal: 30 },

  cols: { flexDirection: "row", paddingHorizontal: 30, paddingVertical: 12, gap: 20 },
  box: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 10 },
  secLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: RED, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  fieldLabel: { fontSize: 7.5, color: MUTED, marginTop: 4 },
  fieldVal: { fontSize: 9, marginTop: 1 },

  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6, marginHorizontal: 30, color: BLACK },
  textBlock: { marginHorizontal: 30, fontSize: 9, lineHeight: 1.5, marginBottom: 8 },

  table: { marginHorizontal: 30, marginTop: 8, borderWidth: 0.5, borderColor: TABLE_BORDER },
  thRow: { flexDirection: "row", backgroundColor: RED },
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

  totWrap: { flexDirection: "row", justifyContent: "flex-end", marginHorizontal: 30, marginTop: 8 },
  totBox: { width: 230 },
  totRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, paddingHorizontal: 8 },
  totLabel: { color: MUTED, fontSize: 9 },
  totVal: { fontFamily: "Helvetica-Bold", fontSize: 9, textAlign: "right" },
  grandRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, paddingHorizontal: 8, backgroundColor: RED, marginTop: 4 },
  grandText: { color: "white", fontFamily: "Helvetica-Bold", fontSize: 11 },

  wordsRow: { marginHorizontal: 30, marginTop: 8, paddingVertical: 5, paddingHorizontal: 8, backgroundColor: LIGHT, borderRadius: 2 },

  bottom: { flexDirection: "row", marginHorizontal: 30, marginTop: 15, gap: 20 },
  sigBox: { flex: 1, alignItems: "flex-end", justifyContent: "flex-end", paddingBottom: 5 },
  sigLine: { width: 150, borderBottomWidth: 1, borderBottomColor: BLACK, marginBottom: 4, marginTop: 20 },

  footer: { position: "absolute", bottom: 16, left: 30, right: 30, borderTopWidth: 0.5, borderTopColor: BORDER, paddingTop: 5, textAlign: "center", fontSize: 7, color: MUTED },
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
  const addr1 = company.address_line1 || "";
  const addr2 = company.address_line2 || "";
  const cityLine = [company.city, company.state].filter(Boolean).join(", ") + (company.pincode ? " - " + company.pincode : "");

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
            {company.gstin ? <Text style={s.companyLine}>GSTIN: {company.gstin}</Text> : null}
          </View>

          <View style={s.titleWrap}>
            <Text style={s.title}>PROPOSAL</Text>
            {proposal.proposal_number ? (
              <Text style={s.docNo}>{proposal.proposal_number}</Text>
            ) : (
              <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: MUTED, marginTop: 4 }}>DRAFT</Text>
            )}
            <Text style={s.meta}>Date: {fmtDate(proposal.proposal_date)}</Text>
            {proposal.expiry_date ? <Text style={s.meta}>Valid Until: {fmtDate(proposal.expiry_date)}</Text> : null}
          </View>
        </View>

        <View style={s.divider} />

        {/* ========== CLIENT + PROJECT ========== */}
        <View style={s.cols}>
          <View style={s.box}>
            <Text style={s.secLabel}>Prepared For</Text>
            <Text style={[s.bold, { fontSize: 10 }]}>{proposal.client_name}</Text>
            {proposal.client_address ? (
              <Text style={{ fontSize: 8.5, marginTop: 3, lineHeight: 1.4 }}>{proposal.client_address}</Text>
            ) : null}
            {proposal.client_gstin ? (
              <View style={{ marginTop: 4 }}>
                <Text style={s.fieldLabel}>GSTIN</Text>
                <Text style={s.fieldVal}>{proposal.client_gstin}</Text>
              </View>
            ) : null}
            {proposal.client_phone ? (
              <View>
                <Text style={s.fieldLabel}>Mobile</Text>
                <Text style={s.fieldVal}>{proposal.client_phone}</Text>
              </View>
            ) : null}
            {proposal.client_email ? (
              <View>
                <Text style={s.fieldLabel}>Email</Text>
                <Text style={s.fieldVal}>{proposal.client_email}</Text>
              </View>
            ) : null}
          </View>

          <View style={s.box}>
            <Text style={s.secLabel}>Project</Text>
            <Text style={[s.bold, { fontSize: 10 }]}>{proposal.project_title}</Text>
            {proposal.project_description ? (
              <Text style={{ fontSize: 8.5, lineHeight: 1.4, color: "#475569", marginTop: 3 }}>
                {proposal.project_description}
              </Text>
            ) : null}
          </View>
        </View>

        {/* ========== PRICING TABLE ========== */}
        <Text style={s.sectionTitle}>Pricing</Text>
        <View style={s.table}>
          <View style={s.thRow}>
            <View style={[s.hc, s.cSr]}><Text style={s.hText}>Sr.</Text></View>
            <View style={[s.hc, s.cDesc]}><Text style={s.hText}>Service</Text></View>
            <View style={[s.hc, s.cHsn]}><Text style={s.hText}>HSN/SAC</Text></View>
            <View style={[s.hc, s.cQty]}><Text style={[s.hText, s.right]}>Qty</Text></View>
            <View style={[s.hc, s.cRate]}><Text style={[s.hText, s.right]}>Rate</Text></View>
            <View style={[s.hc, s.cTax]}><Text style={[s.hText, s.right]}>Tax</Text></View>
            <View style={[s.hcEnd, s.cAmt]}><Text style={[s.hText, s.right]}>Amount</Text></View>
          </View>
          {items.map((item, i) => (
            <View key={item.id} style={i % 2 === 1 ? s.tdRowAlt : s.tdRow}>
              <View style={[s.dc, s.cSr]}><Text style={{ fontSize: 9, paddingLeft: 2 }}>{i + 1}</Text></View>
              <View style={[s.dc, s.cDesc]}>
                <Text style={{ fontSize: 9 }}>
                  {item.service_name}
                  {item.is_optional ? " (optional)" : ""}
                </Text>
                {item.description ? (
                  <Text style={{ fontSize: 7, color: MUTED, marginTop: 1 }}>{item.description}</Text>
                ) : null}
                {item.unit && item.unit !== "unit" ? (
                  <Text style={{ fontSize: 7, color: MUTED, marginTop: 1 }}>Unit: {item.unit}</Text>
                ) : null}
              </View>
              <View style={[s.dc, s.cHsn]}><Text style={{ fontSize: 8.5 }}>{item.hsn_sac || "-"}</Text></View>
              <View style={[s.dc, s.cQty]}><Text style={[{ fontSize: 9 }, s.right]}>{item.quantity}</Text></View>
              <View style={[s.dc, s.cRate]}><Text style={[{ fontSize: 9 }, s.right]}>{fmtCurrency(item.rate_paise)}</Text></View>
              <View style={[s.dc, s.cTax]}><Text style={[{ fontSize: 9 }, s.right]}>{item.tax_percent}%</Text></View>
              <View style={[s.dcEnd, s.cAmt]}>
                <Text style={[{ fontSize: 9, fontFamily: "Helvetica-Bold" }, s.right]}>
                  {fmtCurrency(item.total_paise)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ========== TOTALS ========== */}
        <View style={s.totWrap}>
          <View style={s.totBox}>
            <View style={s.totRow}>
              <Text style={s.totLabel}>Subtotal</Text>
              <Text style={s.totVal}>{fmtCurrency(proposal.subtotal_paise)}</Text>
            </View>
            {proposal.discount_amount_paise > 0 ? (
              <View style={s.totRow}>
                <Text style={s.totLabel}>
                  Discount ({proposal.discount_type === "percentage" ? `${proposal.discount_value}%` : "fixed"})
                </Text>
                <Text style={s.totVal}>-{fmtCurrency(proposal.discount_amount_paise)}</Text>
              </View>
            ) : null}
            <View style={s.totRow}>
              <Text style={s.totLabel}>Tax</Text>
              <Text style={s.totVal}>{fmtCurrency(proposal.tax_amount_paise)}</Text>
            </View>
            <View style={s.grandRow}>
              <Text style={s.grandText}>Total</Text>
              <Text style={s.grandText}>{fmtCurrency(proposal.total_paise)}</Text>
            </View>
          </View>
        </View>

        {/* ========== AMOUNT IN WORDS ========== */}
        <View style={s.wordsRow}>
          <Text style={{ fontSize: 8, fontStyle: "italic", color: "#475569" }}>
            Amount in words: {numberToWords(proposal.total_paise)}
          </Text>
        </View>

        {/* ========== CONTENT SECTIONS ========== */}
        {proposal.scope_of_work ? (
          <>
            <Text style={s.sectionTitle}>Scope of Work</Text>
            <Text style={s.textBlock}>{proposal.scope_of_work}</Text>
          </>
        ) : null}
        {proposal.deliverables ? (
          <>
            <Text style={s.sectionTitle}>Deliverables</Text>
            <Text style={s.textBlock}>{proposal.deliverables}</Text>
          </>
        ) : null}
        {proposal.timeline ? (
          <>
            <Text style={s.sectionTitle}>Timeline</Text>
            <Text style={s.textBlock}>{proposal.timeline}</Text>
          </>
        ) : null}
        {proposal.payment_terms ? (
          <>
            <Text style={s.sectionTitle}>Payment Terms</Text>
            <Text style={s.textBlock}>{proposal.payment_terms}</Text>
          </>
        ) : null}
        {proposal.terms_and_conditions ? (
          <>
            <Text style={s.sectionTitle}>Terms & Conditions</Text>
            <Text style={s.textBlock}>{proposal.terms_and_conditions}</Text>
          </>
        ) : null}

        {/* ========== SIGNATURE ========== */}
        <View style={s.bottom}>
          <View style={{ flex: 1 }} />
          <View style={s.sigBox}>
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
