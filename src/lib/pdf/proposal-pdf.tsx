import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import fs from "fs";
import path from "path";
import { fmtCurrency, fmtDate, numberToWords } from "./helpers";
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";
import { DEJAVU_SANS_B64, DEJAVU_SANS_BOLD_B64 } from "./font-data";

// ─── Font registration ────────────────────────────────────────────────────────
// Fonts are embedded as base64 constants (font-data.ts) so they are always
// available as part of the JS bundle — no filesystem access or network
// requests needed at runtime, works in every Vercel/edge environment.
// Register all 4 variants so react-pdf can resolve any fontStyle/fontWeight combo.
// We don't have true oblique files so italic maps to the upright face — good enough for PDFs.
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


// ─── Asset loading ───────────────────────────────────────────────────────────
function loadLogoSrc(): string {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public", "sarvopaya-logo.png"));
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch { return ""; }
}

// ─── Design tokens ───────────────────────────────────────────────────────────
const BG     = "#ffffff";
const BLACK  = "#111111";
const TEXT   = "#1a1a1a";
const MUTED  = "#888888";
const BORDER = "#e0e0e0";
const GHOST  = "#f5f5f5";
// Brand red derived from Sarvopaya logo (oklch 0.57 0.22 25 → #db1a2b)
const ACCENT_DEFAULT = "#db1a2b";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function up(str: string) { return str.toUpperCase(); }

function fmtDateLong(dateStr: string): string {
  const d = new Date(dateStr);
  const M = ["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE",
    "JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"];
  return `${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()}`;
}

function parseBullets(text: string): string[] {
  return text
    .split("\n")
    .map(l => l.trim().replace(/^[-*→•]\s*/, "").replace(/^\d+\.\s*/, ""))
    .filter(l => l.length > 0);
}

function splitHalf<T>(arr: T[]): [T[], T[]] {
  const mid = Math.ceil(arr.length / 2);
  return [arr.slice(0, mid), arr.slice(mid)];
}

function parseTermsClauses(text: string): Array<{ num: string; heading: string; body: string }> {
  const lines = text.split("\n").map(l => l.trim()).filter(l => l);
  const clauses: Array<{ num: string; heading: string; body: string }> = [];
  let i = 0;
  while (i < lines.length) {
    const numMatch = lines[i].match(/^(\d+)\s*[·.]\s*(.+)/);
    if (numMatch) {
      const num = String(numMatch[1]).padStart(2, "0");
      const rest = numMatch[2].trim();
      // If colon appears within first 80 chars, split heading : body on first colon
      const colonIdx = rest.indexOf(":");
      let heading: string;
      let inlineBody: string;
      if (colonIdx > 0 && colonIdx < 80) {
        heading = rest.substring(0, colonIdx).trim();
        inlineBody = rest.substring(colonIdx + 1).trim();
      } else {
        heading = rest;
        inlineBody = "";
      }
      i++;
      const bodyLines: string[] = inlineBody ? [inlineBody] : [];
      while (i < lines.length && !lines[i].match(/^\d+\s*[·.]/)) {
        bodyLines.push(lines[i]);
        i++;
      }
      clauses.push({ num, heading, body: bodyLines.join(" ").trim() });
    } else {
      if (clauses.length > 0) {
        const last = clauses[clauses.length - 1];
        last.body += (last.body ? " " : "") + lines[i];
      } else {
        clauses.push({ num: "", heading: "", body: lines[i] });
      }
      i++;
    }
  }
  return clauses;
}

// Returns true only when the string has actual non-whitespace content.
// Prevents blank sections (e.g. scope_of_work = " ") from generating empty pages.
function hasContent(s: string | null | undefined): boolean {
  return !!(s?.trim());
}

// ─── Types ───────────────────────────────────────────────────────────────────
export interface ProposalPdfProps {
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
  logoSrc?: string;
  signatureSrc?: string;
}

type TocEntry = { label: string; pageNum: number };

function computeStructure(
  proposal: ProposalPdfProps["proposal"],
  items: ProposalItem[]
): { tocEntries: TocEntry[]; totalPages: number; serviceItems: ProposalItem[] } {
  // Only create a dedicated service page when the description has enough content
  // to fill it meaningfully — prevents near-blank pages for items with tiny descriptions.
  const serviceItems = items.filter(i => !i.is_optional && (i.description ?? "").trim().length > 30);
  const tocEntries: TocEntry[] = [];
  let p = 3; // cover=1, toc=2

  if (hasContent(proposal.proposed_solution)) {
    tocEntries.push({ label: "Proposed Solution", pageNum: p++ });
  }
  if (hasContent(proposal.scope_of_work) || hasContent(proposal.deliverables)) {
    tocEntries.push({ label: "Project Scope", pageNum: p++ });
  }
  if (hasContent(proposal.assumptions) || hasContent(proposal.proposed_schedule)) {
    tocEntries.push({ label: "Assumptions & Schedule", pageNum: p++ });
  }
  for (const item of serviceItems) {
    tocEntries.push({ label: item.service_name, pageNum: p++ });
  }
  tocEntries.push({ label: "Investment & Pricing", pageNum: p++ });
  if (hasContent(proposal.terms_and_conditions)) {
    tocEntries.push({ label: "Terms & Conditions", pageNum: p++ });
  }
  if (hasContent(proposal.conclusion)) {
    tocEntries.push({ label: "Conclusion", pageNum: p++ });
  }
  tocEntries.push({ label: "Acceptance", pageNum: p });

  return { tocEntries, totalPages: p, serviceItems };
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const HP = 48; // horizontal page margin (≈17 mm — professional A4 gutter)

const s = StyleSheet.create({
  page: { backgroundColor: BG, fontSize: 10, fontFamily: "DejaVuSans", paddingBottom: 60, paddingTop: 14 },

  // ── Cover ──
  coverDecor: {
    position: "absolute", fontSize: 280, fontFamily: "DejaVuSans-Bold",
    color: GHOST, bottom: 56, right: -8, opacity: 0.9,
  },
  coverHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: HP, paddingTop: 28, paddingBottom: 10 },
  coverLogo: { width: 140, height: 28 },
  coverLogoText: { fontSize: 20, fontFamily: "DejaVuSans-Bold", color: BLACK, letterSpacing: 2 },
  coverDocWrap: { alignItems: "flex-end" },
  coverDocLabel: { fontSize: 7, color: MUTED, letterSpacing: 2 },
  coverDocDate: { fontSize: 9, fontFamily: "DejaVuSans-Bold", color: BLACK, marginTop: 4 },

  coverRule: { height: 0.5, backgroundColor: BLACK, marginHorizontal: HP, marginTop: 80 },
  coverMain: { paddingHorizontal: HP, paddingTop: 24 },
  coverPreparedFor: { fontSize: 7, color: MUTED, letterSpacing: 2.5, marginBottom: 12 },
  coverClientName: { fontSize: 34, fontFamily: "DejaVuSans-Bold", color: BLACK, marginBottom: 8, lineHeight: 1.2 },
  coverProjectType: { fontSize: 15, fontFamily: "DejaVuSans", color: MUTED, marginBottom: 12, lineHeight: 1.3 },
  coverTagline: { fontSize: 9.5, color: MUTED, maxWidth: 340, lineHeight: 1.6 },

  coverRule2: { height: 0.5, backgroundColor: BORDER, marginHorizontal: HP, marginTop: 28 },
  coverMeta: { flexDirection: "row", paddingHorizontal: HP, paddingTop: 18 },
  coverMetaItem: { marginRight: 56 },
  coverMetaLabel: { fontSize: 7, color: MUTED, letterSpacing: 1.5, marginBottom: 5 },
  coverMetaValue: { fontSize: 9.5, fontFamily: "DejaVuSans-Bold", color: BLACK },

  coverFooter: { position: "absolute", bottom: 20, left: HP, right: HP, flexDirection: "row", justifyContent: "space-between" },
  coverFooterText: { fontSize: 7, color: MUTED, lineHeight: 1.4 },

  // ── Inner page chrome ──
  breadcrumbWrap: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: HP, paddingTop: 12, paddingBottom: 10,
    borderTopWidth: 2, borderTopColor: ACCENT_DEFAULT,
  },
  breadcrumbText: { fontSize: 7, color: MUTED, letterSpacing: 1.2 },
  breadcrumbDivider: { height: 0.5, backgroundColor: BORDER },

  pageFooter: { position: "absolute", bottom: 20, left: HP, right: HP, flexDirection: "row", justifyContent: "space-between", fontSize: 7 },
  pageFooterLeft: { fontSize: 7, color: MUTED, lineHeight: 1.4 },
  pageFooterRight: { fontSize: 7, color: MUTED, lineHeight: 1.4 },

  // ── Content ──
  content: { paddingHorizontal: HP, paddingTop: 24 },
  sectionLabel: { fontSize: 7, color: MUTED, letterSpacing: 2.5, marginBottom: 8 },
  h1: { fontSize: 22, fontFamily: "DejaVuSans-Bold", color: BLACK, marginBottom: 8, lineHeight: 1.2 },
  accentBar: { width: 36, height: 3, backgroundColor: ACCENT_DEFAULT, marginBottom: 20, borderRadius: 1.5 },
  bodyText: { fontSize: 10, lineHeight: 1.7, color: TEXT, marginBottom: 12 },

  // ── Two-column bullets ──
  twoColWrap: { flexDirection: "row", marginTop: 14 },
  colLeft: { flex: 1, paddingRight: 18 },
  colRight: { flex: 1, paddingLeft: 10 },
  colLabel: { fontSize: 7, fontFamily: "DejaVuSans-Bold", letterSpacing: 2, color: MUTED, marginBottom: 10 },
  bulletRow: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: BORDER, alignItems: "flex-start" },
  bulletArrow: { color: ACCENT_DEFAULT, marginRight: 8, fontSize: 9, width: 10 },
  bulletText: { fontSize: 9.5, color: TEXT, flex: 1, lineHeight: 1.55 },

  // ── Callout (light) ──
  callout: { backgroundColor: GHOST, borderRadius: 3, padding: 16, marginTop: 14 },
  calloutTitle: { fontFamily: "DejaVuSans-Bold", fontSize: 10, color: BLACK, marginBottom: 6 },
  calloutText: { fontSize: 9.5, color: TEXT, lineHeight: 1.6 },

  // ── Note box ──
  noteBox: { borderLeftWidth: 2.5, borderLeftColor: ACCENT_DEFAULT, paddingLeft: 12, paddingVertical: 8, marginVertical: 12 },
  noteLabel: { fontFamily: "DejaVuSans-Bold", fontSize: 9, color: BLACK, marginBottom: 3 },
  noteText: { fontSize: 9, color: MUTED, lineHeight: 1.55 },

  // ── Service pricing callout ──
  pricingBox: { backgroundColor: GHOST, borderRadius: 3, padding: 16, marginTop: 16 },
  pricingBoxTitle: { fontFamily: "DejaVuSans-Bold", fontSize: 10.5, color: BLACK, marginBottom: 6 },
  pricingBoxText: { fontSize: 9.5, color: TEXT, lineHeight: 1.55 },

  // ── TOC ──
  tocTable: { marginTop: 16, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3 },
  tocTH: { flexDirection: "row", backgroundColor: ACCENT_DEFAULT, paddingVertical: 8, paddingHorizontal: 12 },
  tocTHText: { fontSize: 7, fontFamily: "DejaVuSans-Bold", color: "#ffffff", letterSpacing: 1.2 },
  tocTR: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, paddingVertical: 11, paddingHorizontal: 12, alignItems: "center" },
  tocTRAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, paddingVertical: 11, paddingHorizontal: 12, alignItems: "center", backgroundColor: "#fff5f5" },
  tocColNum: { width: 36, fontSize: 10, fontFamily: "DejaVuSans-Bold", color: BORDER },
  tocColSection: { flex: 1, fontSize: 10, color: BLACK, lineHeight: 1.4 },
  tocColPage: { width: 36, fontSize: 10, color: MUTED, textAlign: "right" },

  statChipsWrap: { flexDirection: "row", marginTop: 16 },
  statChip: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 14, alignItems: "center", marginRight: 8 },
  statChipLast: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 14, alignItems: "center" },
  statValue: { fontSize: 20, fontFamily: "DejaVuSans-Bold", color: BLACK, marginBottom: 5 },
  statLabel: { fontSize: 7, color: MUTED, letterSpacing: 1.2 },

  // ── Full pricing table ──
  ptable: { marginTop: 12, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3 },
  ptableTH: { flexDirection: "row", backgroundColor: ACCENT_DEFAULT, paddingVertical: 10, paddingHorizontal: 12, alignItems: "center" },
  ptableTHText: { color: "#ffffff", fontFamily: "DejaVuSans-Bold", fontSize: 7.5, letterSpacing: 0.8 },
  ptableTR: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, paddingVertical: 12, paddingHorizontal: 12, backgroundColor: "#ffffff", alignItems: "flex-start" },
  ptableTRAlt: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: BORDER, paddingVertical: 12, paddingHorizontal: 12, backgroundColor: "#fff8f8", alignItems: "flex-start" },
  ptCol1: { width: 24, fontSize: 8.5, color: MUTED, paddingTop: 1 },
  ptCol2: { width: 136, fontSize: 9, color: BLACK },
  ptCol3: { fontSize: 9, color: TEXT, lineHeight: 1.55 },
  ptCol4: { width: 84, fontSize: 9.5, color: BLACK, textAlign: "right", fontFamily: "DejaVuSans-Bold" },
  ptColBadge: { borderWidth: 0.5, borderColor: BORDER, borderRadius: 2, paddingHorizontal: 4, paddingVertical: 1, marginTop: 4, alignSelf: "flex-start" },
  ptColBadgeText: { fontSize: 6.5, color: MUTED, fontFamily: "DejaVuSans-Bold" },

  ptSubtotalRow: { flexDirection: "row", backgroundColor: GHOST, borderTopWidth: 1, borderTopColor: BORDER, paddingVertical: 8, paddingHorizontal: 14, justifyContent: "space-between", alignItems: "center" },
  ptSubtotalLabel: { fontSize: 9, color: MUTED },
  ptSubtotalVal: { fontSize: 9, color: BLACK, fontFamily: "DejaVuSans-Bold" },

  ptGrandRow: { flexDirection: "row", backgroundColor: ACCENT_DEFAULT, borderRadius: 3, paddingVertical: 16, paddingHorizontal: 16, marginTop: 2, justifyContent: "space-between", alignItems: "center" },
  ptGrandLabel: { color: "#ffffff", fontFamily: "DejaVuSans-Bold", fontSize: 11, letterSpacing: 0.5 },
  ptGrandVal: { color: "#ffffff", fontFamily: "DejaVuSans-Bold", fontSize: 16 },

  payRow: { flexDirection: "row", marginTop: 16 },
  payCard: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 14, marginRight: 10 },
  payCardLast: { flex: 1, borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 14 },
  payCardTitle: { fontFamily: "DejaVuSans-Bold", fontSize: 9.5, color: BLACK, marginBottom: 5 },
  payCardSub: { fontSize: 8, color: MUTED, lineHeight: 1.55 },

  wordsRow: { marginTop: 8, paddingVertical: 7, paddingHorizontal: 10, backgroundColor: GHOST, borderRadius: 3 },

  // ── T&C ──
  clauseWrap: { paddingBottom: 12, marginBottom: 12, borderBottomWidth: 0.5, borderBottomColor: BORDER },
  clauseNum: { fontSize: 7.5, color: ACCENT_DEFAULT, fontFamily: "DejaVuSans-Bold" },
  clauseHeading: { fontSize: 9.5, fontFamily: "DejaVuSans-Bold", color: BLACK, marginBottom: 5 },
  clauseBody: { fontSize: 9, color: TEXT, lineHeight: 1.65 },

  // ── Acceptance ──
  nextStepsBox: { backgroundColor: GHOST, borderRadius: 3, padding: 16, marginTop: 12 },
  nextStepsTitle: { fontFamily: "DejaVuSans-Bold", fontSize: 9.5, color: BLACK, marginBottom: 12 },
  nextStep: { flexDirection: "row", marginBottom: 9, alignItems: "flex-start" },
  nextStepNum: { fontSize: 10, fontFamily: "DejaVuSans-Bold", color: ACCENT_DEFAULT, marginRight: 10, width: 18 },
  nextStepText: { fontSize: 10, color: TEXT, flex: 1, lineHeight: 1.55 },

  sigSection: { borderWidth: 0.5, borderColor: BORDER, borderRadius: 3, padding: 16, marginTop: 14 },
  sigSectionTitle: { fontSize: 7, color: MUTED, letterSpacing: 2.5, marginBottom: 12 },
  sigGrid: { flexDirection: "row" },
  sigField: { flex: 1, marginRight: 24 },
  sigFieldLast: { flex: 1 },
  sigLine: { height: 0.5, backgroundColor: BLACK, marginBottom: 5, marginTop: 28 },
  sigLine2: { height: 0.5, backgroundColor: BORDER, marginBottom: 5, marginTop: 28 },
  sigFieldLabel: { fontSize: 7, color: MUTED, letterSpacing: 0.8 },
  sigFieldValue: { fontSize: 9.5, color: BLACK, fontFamily: "DejaVuSans-Bold", marginTop: 5 },

  acceptanceContact: { textAlign: "center", fontSize: 9.5, color: MUTED, marginTop: 24, lineHeight: 1.5 },
  acceptanceValidity: { textAlign: "center", fontSize: 9, color: MUTED, marginTop: 8, lineHeight: 1.5 },
});

// ─── Shared sub-components ────────────────────────────────────────────────────

function InnerChrome({ section, totalPages, companyName, cin, website }: {
  section: string;
  totalPages: number;
  companyName: string;
  cin: string | null;
  website: string | null;
}) {
  return (
    <>
      <View style={s.breadcrumbWrap}>
        <Text style={s.breadcrumbText}>{up(section)}</Text>
        <Text style={s.breadcrumbText} render={({ pageNumber }) => `${pageNumber} / ${totalPages}`} />
      </View>
      <View style={s.breadcrumbDivider} />
      <View fixed style={s.pageFooter}>
        <Text style={s.pageFooterLeft}>
          {companyName}{cin ? ` · CIN: ${cin}` : ""}
        </Text>
        <Text style={s.pageFooterRight} render={({ pageNumber }) => `${pageNumber} / ${totalPages}`} />
      </View>
    </>
  );
}

function BulletCol({ bullets }: { bullets: string[] }) {
  return (
    <View>
      {bullets.map((b, i) => (
        <View key={i} style={s.bulletRow}>
          <Text style={s.bulletArrow}>{"–"}</Text>
          <Text style={s.bulletText}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Page components ─────────────────────────────────────────────────────────

function CoverPage({ proposal, company, settings, logoSrc }: {
  proposal: ProposalPdfProps["proposal"];
  company: Company;
  settings: CompanySettings;
  logoSrc?: string;
}) {
  const LOGO_SRC = logoSrc || loadLogoSrc();
  const validFor = proposal.expiry_date
    ? (() => {
        const diff = Math.round((new Date(proposal.expiry_date).getTime() - new Date(proposal.proposal_date).getTime()) / 86400000);
        return diff > 0 ? `${diff} Days` : "30 Days";
      })()
    : "30 Days";

  const preparedBy = settings.authorized_signatory_name ?? company.name;
  const accent = settings.pdf_accent_color || ACCENT_DEFAULT;
  const layout = settings.proposal_pdf_layout || "classic";
  const isBold = layout === "bold";
  const isModern = layout === "modern" || isBold;

  return (
    <Page size="A4" style={s.page}>
      {/* Decorative background character */}
      {!isBold && <Text style={s.coverDecor}>P</Text>}

      {/* Bold layout: full-width accent header band */}
      {isBold ? (
        <View style={{ backgroundColor: accent, paddingHorizontal: 36, paddingTop: 28, paddingBottom: 24 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              {LOGO_SRC ? (
                <Image src={LOGO_SRC} style={[s.coverLogo, { opacity: 0.95 }]} />
              ) : (
                <Text style={[s.coverLogoText, { color: "#ffffff" }]}>{company.name.toUpperCase()}</Text>
              )}
            </View>
            <View style={s.coverDocWrap}>
              <Text style={[s.coverDocLabel, { color: "rgba(255,255,255,0.7)" }]}>PROPOSAL</Text>
              <Text style={[s.coverDocDate, { color: "#ffffff" }]}>{fmtDateLong(proposal.proposal_date)}</Text>
            </View>
          </View>
        </View>
      ) : (
        <>
          {/* Classic/Modern header */}
          <View style={s.coverHeader}>
            <View>
              {LOGO_SRC ? (
                <Image src={LOGO_SRC} style={s.coverLogo} />
              ) : (
                <Text style={s.coverLogoText}>{company.name.toUpperCase()}</Text>
              )}
            </View>
            <View style={s.coverDocWrap}>
              <Text style={s.coverDocLabel}>PROPOSAL</Text>
              <Text style={s.coverDocDate}>{fmtDateLong(proposal.proposal_date)}</Text>
            </View>
          </View>
          {/* Hairline rule — accent tinted for modern/bold */}
          <View style={[s.coverRule, isModern ? { backgroundColor: accent } : {}]} />
        </>
      )}

      {/* Main content */}
      <View style={[s.coverMain, isBold ? { paddingTop: 28 } : {}]}>
        <Text style={s.coverPreparedFor}>PREPARED FOR</Text>
        <Text style={s.coverClientName}>{proposal.client_name}</Text>
        <Text style={s.coverProjectType}>{proposal.project_title}</Text>
        {proposal.project_description ? (
          <Text style={s.coverTagline}>{proposal.project_description}</Text>
        ) : null}
      </View>

      {/* Second rule */}
      <View style={[s.coverRule2, isModern ? { backgroundColor: accent, opacity: 0.3 } : {}]} />

      {/* Metadata */}
      <View style={s.coverMeta}>
        <View style={s.coverMetaItem}>
          <Text style={s.coverMetaLabel}>PREPARED BY</Text>
          <Text style={s.coverMetaValue}>{preparedBy}</Text>
        </View>
        <View style={s.coverMetaItem}>
          <Text style={s.coverMetaLabel}>COMPANY</Text>
          <Text style={s.coverMetaValue}>{company.name}</Text>
        </View>
        <View style={s.coverMetaItem}>
          <Text style={s.coverMetaLabel}>VALID FOR</Text>
          <Text style={s.coverMetaValue}>{validFor}</Text>
        </View>
        {proposal.proposal_number ? (
          <View style={s.coverMetaItem}>
            <Text style={s.coverMetaLabel}>REF NO.</Text>
            <Text style={s.coverMetaValue}>{proposal.proposal_number}</Text>
          </View>
        ) : null}
      </View>

      {/* Footer */}
      <View style={s.coverFooter}>
        <Text style={s.coverFooterText}>
          {company.name}
          {company.cin ? ` · CIN: ${company.cin}` : ""}
          {" · Confidential"}
        </Text>
        {company.website ? (
          <Text style={s.coverFooterText}>{company.website}</Text>
        ) : null}
      </View>
    </Page>
  );
}

function TocPage({ tocEntries, totalPages, proposal, items, company }: {
  tocEntries: TocEntry[];
  totalPages: number;
  proposal: ProposalPdfProps["proposal"];
  items: ProposalItem[];
  company: Company;
}) {
  const serviceCount = items.filter(i => !i.is_optional).length;
  const totalAmt = fmtCurrency(proposal.total_paise);

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Table of Contents" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>INSIDE THIS PROPOSAL</Text>
        <Text style={s.h1}>{"What’s Covered"}</Text>
        <View style={s.accentBar} />

        {/* TOC table */}
        <View style={s.tocTable}>
          <View style={s.tocTH}>
            <Text style={[s.tocTHText, { width: 36 }]}>#</Text>
            <Text style={[s.tocTHText, { flex: 1 }]}>SECTION</Text>
            <Text style={[s.tocTHText, { width: 36, textAlign: "right" }]}>PAGE</Text>
          </View>
          {tocEntries.map((entry, i) => (
            <View key={i} style={i % 2 === 0 ? s.tocTR : s.tocTRAlt}>
              <Text style={s.tocColNum}>{String(i + 1).padStart(2, "0")}</Text>
              <Text style={s.tocColSection}>{entry.label}</Text>
              <Text style={s.tocColPage}>{entry.pageNum}</Text>
            </View>
          ))}
        </View>

        {/* Collaboration model callout */}
        {hasContent(proposal.additional_notes) ? (
          <View wrap={false} style={s.callout}>
            <Text style={s.calloutTitle}>About This Proposal</Text>
            <Text style={s.calloutText}>{proposal.additional_notes}</Text>
          </View>
        ) : null}

        {/* Stat chips */}
        <View style={s.statChipsWrap}>
          <View style={s.statChip}>
            <Text style={s.statValue}>{serviceCount}</Text>
            <Text style={s.statLabel}>SERVICES</Text>
          </View>
          <View style={s.statChip}>
            <Text style={s.statValue}>{items.filter(i => !i.is_optional).length}</Text>
            <Text style={s.statLabel}>LINE ITEMS</Text>
          </View>
          <View style={s.statChipLast}>
            <Text style={s.statValue}>{totalAmt}</Text>
            <Text style={s.statLabel}>TOTAL VALUE</Text>
          </View>
        </View>
      </View>
    </Page>
  );
}

function ScopePage({ proposal, totalPages, company }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
}) {
  const hasScope = !!proposal.scope_of_work;
  const hasDeliverables = !!proposal.deliverables;

  const scopeBullets = hasScope ? parseBullets(proposal.scope_of_work!) : [];
  const delivBullets = hasDeliverables ? parseBullets(proposal.deliverables!) : [];

  const showTwoCol = scopeBullets.length > 0 && delivBullets.length > 0;
  const [leftBullets, rightBullets] = showTwoCol
    ? [scopeBullets, delivBullets]
    : splitHalf(scopeBullets.length > 0 ? scopeBullets : delivBullets);

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Project Scope" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>PROJECT OVERVIEW</Text>
        <Text style={s.h1}>{proposal.project_title}</Text>
        <View style={s.accentBar} />

        {proposal.project_description ? (
          <Text style={s.bodyText}>{proposal.project_description}</Text>
        ) : null}

        {showTwoCol ? (
          <View style={s.twoColWrap}>
            <View style={s.colLeft}>
              <Text style={s.colLabel}>SCOPE OF WORK</Text>
              <BulletCol bullets={leftBullets} />
            </View>
            <View style={s.colRight}>
              <Text style={s.colLabel}>DELIVERABLES</Text>
              <BulletCol bullets={rightBullets} />
            </View>
          </View>
        ) : (
          <View style={s.twoColWrap}>
            <View style={s.colLeft}>
              <Text style={s.colLabel}>{hasScope ? "SCOPE OF WORK" : "DELIVERABLES"}</Text>
              <BulletCol bullets={leftBullets} />
            </View>
            {rightBullets.length > 0 ? (
              <View style={s.colRight}>
                <Text style={s.colLabel}>{" "}</Text>
                <BulletCol bullets={rightBullets} />
              </View>
            ) : null}
          </View>
        )}

        {hasContent(proposal.timeline) ? (
          <View wrap={false} style={s.callout}>
            <Text style={s.calloutTitle}>Timeline</Text>
            <Text style={s.calloutText}>{proposal.timeline}</Text>
          </View>
        ) : null}
      </View>
    </Page>
  );
}

function ServicePage({ item, index, total, totalPages, company }: {
  item: ProposalItem;
  index: number;
  total: number;
  totalPages: number;
  company: Company;
}) {
  const bullets = item.description ? parseBullets(item.description) : [];
  const [leftBullets, rightBullets] = splitHalf(bullets);

  const price = fmtCurrency(item.total_paise);
  const rateLabel = item.unit && item.unit !== "unit" ? `${fmtCurrency(item.rate_paise)} / ${item.unit}` : fmtCurrency(item.rate_paise);
  const sectionNum = `SERVICE ${String(index + 1).padStart(2, "0")}`;

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section={sectionNum} totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>{up(sectionNum)}</Text>
        <Text style={s.h1}>{item.service_name}</Text>
        <View style={s.accentBar} />

        {/* Two-column deliverables */}
        {bullets.length > 0 ? (
          <View style={s.twoColWrap}>
            <View style={s.colLeft}>
              <Text style={s.colLabel}>DELIVERABLES</Text>
              <BulletCol bullets={leftBullets} />
            </View>
            {rightBullets.length > 0 ? (
              <View style={s.colRight}>
                <Text style={s.colLabel}>WHAT{"'"}S INCLUDED</Text>
                <BulletCol bullets={rightBullets} />
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Pricing callout */}
        <View wrap={false} style={s.pricingBox}>
          <Text style={s.pricingBoxTitle}>
            {item.quantity !== 1 ? `${item.quantity} × ${rateLabel}` : rateLabel}
            {" — "}
            {price}
          </Text>
          {item.hsn_sac ? (
            <Text style={s.pricingBoxText}>HSN/SAC: {item.hsn_sac}</Text>
          ) : null}
          {item.tax_percent > 0 ? (
            <Text style={s.pricingBoxText}>Inclusive of {item.tax_percent}% GST</Text>
          ) : null}
        </View>
      </View>
    </Page>
  );
}

function ProposedSolutionPage({ proposal, totalPages, company }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
}) {
  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Proposed Solution" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />
      <View style={s.content}>
        <Text style={s.sectionLabel}>OUR APPROACH</Text>
        <Text style={s.h1}>Proposed Solution</Text>
        <View style={s.accentBar} />
        <Text style={s.bodyText}>{proposal.proposed_solution}</Text>
        {hasContent(proposal.pricing_scope_info) ? (
          <View wrap={false} style={s.callout}>
            <Text style={s.calloutTitle}>Pricing & Scope</Text>
            <Text style={s.calloutText}>{proposal.pricing_scope_info}</Text>
          </View>
        ) : null}
      </View>
    </Page>
  );
}

function AssumptionsSchedulePage({ proposal, totalPages, company }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
}) {
  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Assumptions & Schedule" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />
      <View style={s.content}>
        <Text style={s.sectionLabel}>PROJECT PLAN</Text>
        <Text style={s.h1}>Assumptions & Schedule</Text>
        <View style={s.accentBar} />

        {hasContent(proposal.assumptions) ? (
          <>
            <Text style={[s.sectionLabel, { marginTop: 10 }]}>ASSUMPTIONS</Text>
            <Text style={s.bodyText}>{proposal.assumptions}</Text>
          </>
        ) : null}

        {hasContent(proposal.proposed_schedule) ? (
          <View wrap={false} style={s.callout}>
            <Text style={s.calloutTitle}>Proposed Schedule</Text>
            <Text style={s.calloutText}>{proposal.proposed_schedule}</Text>
          </View>
        ) : null}
      </View>
    </Page>
  );
}

function ConclusionPage({ proposal, totalPages, company }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
}) {
  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Conclusion" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />
      <View style={s.content}>
        <Text style={s.sectionLabel}>CLOSING REMARKS</Text>
        <Text style={s.h1}>Conclusion</Text>
        <View style={s.accentBar} />
        <Text style={s.bodyText}>{proposal.conclusion}</Text>
      </View>
    </Page>
  );
}

function PricingPage({ proposal, items, totalPages, company, settings }: {
  proposal: ProposalPdfProps["proposal"];
  items: ProposalItem[];
  totalPages: number;
  company: Company;
  settings?: CompanySettings;
}) {
  const required = items.filter(i => !i.is_optional);
  const optional = items.filter(i => i.is_optional);
  const accent = settings?.pdf_accent_color || ACCENT_DEFAULT;
  const thBg = accent;
  const thTextColor = "#ffffff";

  const paymentTermsText = proposal.payment_terms ?? "Payment due as per terms agreed.";
  const lines = paymentTermsText.split("\n").filter(l => l.trim());
  const firstLine = lines[0] ?? paymentTermsText;
  const secondLine = lines[1] ?? "";

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Investment & Pricing" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>BUDGET & PRICING</Text>
        <Text style={s.h1}>Your Investment</Text>
        <View style={s.accentBar} />

        {proposal.project_description ? (
          <Text style={[s.bodyText, { marginBottom: 4 }]}>
            All prices below are for the scope described in this proposal.
          </Text>
        ) : null}

        {/* Pricing table */}
        <View style={s.ptable}>
          <View style={[s.ptableTH, { backgroundColor: thBg }]}>
            <Text style={[s.ptableTHText, { width: 24, color: thTextColor }]}>#</Text>
            <Text style={[s.ptableTHText, { width: 130, color: thTextColor }]}>SERVICE</Text>
            <Text style={[s.ptableTHText, { flex: 1, color: thTextColor }]}>DESCRIPTION</Text>
            <Text style={[s.ptableTHText, { width: 88, textAlign: "right", color: thTextColor }]}>AMOUNT</Text>
          </View>

          {required.map((item, i) => (
            <View key={item.id} wrap={false} style={i % 2 === 0 ? s.ptableTR : s.ptableTRAlt}>
              <Text style={s.ptCol1}>{String(i + 1).padStart(2, "0")}</Text>
              <View style={{ width: 130, paddingRight: 6 }}>
                <Text style={{ fontSize: 8.5, color: BLACK, fontFamily: "DejaVuSans-Bold", lineHeight: 1.4 }}>{item.service_name}</Text>
                {item.tax_percent > 0 ? (
                  <View style={s.ptColBadge}>
                    <Text style={s.ptColBadgeText}>{item.tax_percent}% GST</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={s.ptCol3}>
                  {item.description || (item.unit !== "unit" ? `${item.quantity} ${item.unit}` : `Qty: ${item.quantity}`)}
                </Text>
              </View>
              <Text style={s.ptCol4}>{fmtCurrency(item.total_paise)}</Text>
            </View>
          ))}

          {/* Optional items */}
          {optional.length > 0 ? optional.map((item, i) => (
            <View key={item.id} wrap={false} style={(required.length + i) % 2 === 0 ? s.ptableTR : s.ptableTRAlt}>
              <Text style={s.ptCol1}>{"—"}</Text>
              <View style={{ width: 130, paddingRight: 6 }}>
                <Text style={{ fontSize: 8.5, color: MUTED, lineHeight: 1.4 }}>{item.service_name}</Text>
                <Text style={{ fontSize: 6.5, color: MUTED }}>Optional</Text>
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[s.ptCol3, { color: MUTED }]}>{item.description || ""}</Text>
              </View>
              <Text style={[s.ptCol4, { color: MUTED }]}>{fmtCurrency(item.total_paise)}</Text>
            </View>
          )) : null}

          {/* Subtotal row */}
          {proposal.discount_amount_paise > 0 ? (
            <View style={s.ptSubtotalRow}>
              <Text style={s.ptSubtotalLabel}>Subtotal</Text>
              <Text style={s.ptSubtotalVal}>{fmtCurrency(proposal.subtotal_paise)}</Text>
            </View>
          ) : null}
          {proposal.discount_amount_paise > 0 ? (
            <View style={[s.ptSubtotalRow, { borderTopWidth: 0 }]}>
              <Text style={s.ptSubtotalLabel}>
                {"Discount ("}
                {proposal.discount_type === "percentage" ? `${proposal.discount_value}%` : "fixed"}
                {")"}
              </Text>
              <Text style={s.ptSubtotalVal}>-{fmtCurrency(proposal.discount_amount_paise)}</Text>
            </View>
          ) : null}
          {proposal.tax_amount_paise > 0 ? (
            <View style={[s.ptSubtotalRow, { borderTopWidth: proposal.discount_amount_paise > 0 ? 0 : 1 }]}>
              <Text style={s.ptSubtotalLabel}>Tax</Text>
              <Text style={s.ptSubtotalVal}>{fmtCurrency(proposal.tax_amount_paise)}</Text>
            </View>
          ) : null}
        </View>

        {/* Grand total */}
        <View style={s.ptGrandRow}>
          <Text style={s.ptGrandLabel}>Total</Text>
          <Text style={s.ptGrandVal}>{fmtCurrency(proposal.total_paise)}</Text>
        </View>

        {/* Amount in words */}
        <View style={s.wordsRow}>
          <Text style={{ fontSize: 8, color: MUTED, fontStyle: "italic" }}>
            {numberToWords(proposal.total_paise)}
          </Text>
        </View>

        {/* Payment terms */}
        {proposal.payment_terms ? (
          <View style={s.payRow}>
            <View style={s.payCard}>
              <Text style={s.payCardTitle}>Payment Terms</Text>
              <Text style={s.payCardSub}>{firstLine}</Text>
            </View>
            {secondLine ? (
              <View style={s.payCardLast}>
                <Text style={s.payCardTitle}>Additional Terms</Text>
                <Text style={s.payCardSub}>{secondLine}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Page>
  );
}

function TandCPage({ proposal, totalPages, company }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
}) {
  const clauses = parseTermsClauses(proposal.terms_and_conditions!);

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Terms & Conditions" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>LEGAL & AGREEMENT</Text>
        <Text style={s.h1}>Terms & Conditions</Text>
        <View style={s.accentBar} />

        {clauses.map((clause, i) => (
          <View key={i} wrap={false} style={s.clauseWrap}>
            {(clause.num || clause.heading) ? (
              <View style={{ flexDirection: "row", marginBottom: 4, alignItems: "baseline" }}>
                {clause.num ? <Text style={[s.clauseNum, { marginRight: 6, minWidth: 20 }]}>{clause.num}.</Text> : null}
                {clause.heading ? <Text style={[s.clauseHeading, { flex: 1, marginBottom: 0 }]}>{clause.heading}</Text> : null}
              </View>
            ) : null}
            {clause.body ? <Text style={s.clauseBody}>{clause.body}</Text> : null}
          </View>
        ))}
      </View>
    </Page>
  );
}

function AcceptancePage({ proposal, totalPages, company, settings, signatureSrc }: {
  proposal: ProposalPdfProps["proposal"];
  totalPages: number;
  company: Company;
  settings: CompanySettings;
  signatureSrc?: string;
}) {
  const advanceAmt = fmtCurrency(proposal.total_paise);

  return (
    <Page size="A4" style={s.page}>
      <InnerChrome section="Acceptance" totalPages={totalPages} companyName={company.name} cin={company.cin} website={company.website} />

      <View style={s.content}>
        <Text style={s.sectionLabel}>NEXT STEPS</Text>
        <Text style={s.h1}>{"Let’s Get Started"}</Text>
        <View style={s.accentBar} />

        {proposal.project_description ? (
          <Text style={s.bodyText}>{proposal.project_description}</Text>
        ) : null}

        {/* What happens next */}
        <View style={s.nextStepsBox}>
          <Text style={s.nextStepsTitle}>What Happens Next</Text>
          <View style={s.nextStep}>
            <Text style={s.nextStepNum}>1.</Text>
            <Text style={s.nextStepText}>Review this proposal and sign the acceptance section below.</Text>
          </View>
          <View style={s.nextStep}>
            <Text style={s.nextStepNum}>2.</Text>
            <Text style={s.nextStepText}>Make the advance payment of {advanceAmt} to begin.</Text>
          </View>
          <View style={s.nextStep}>
            <Text style={s.nextStepNum}>3.</Text>
            <Text style={s.nextStepText}>We schedule an onboarding call within 48 hours.</Text>
          </View>
          <View style={s.nextStep}>
            <Text style={s.nextStepNum}>4.</Text>
            <Text style={s.nextStepText}>Work begins as per the agreed scope and timeline.</Text>
          </View>
        </View>

        {/* Client acceptance */}
        <View style={s.sigSection}>
          <Text style={s.sigSectionTitle}>CLIENT ACCEPTANCE</Text>
          <View style={s.sigGrid}>
            <View style={s.sigField}>
              <View style={s.sigLine} />
              <Text style={s.sigFieldLabel}>CLIENT SIGNATURE</Text>
            </View>
            <View style={s.sigField}>
              <View style={s.sigLine} />
              <Text style={s.sigFieldLabel}>AUTHORISED NAME & DESIGNATION</Text>
            </View>
            <View style={s.sigFieldLast}>
              <View style={s.sigLine} />
              <Text style={s.sigFieldLabel}>DATE</Text>
            </View>
          </View>
        </View>

        {/* Company acceptance */}
        <View style={s.sigSection}>
          <Text style={s.sigSectionTitle}>{up(company.name)}</Text>
          <View style={s.sigGrid}>
            <View style={s.sigField}>
              {signatureSrc
                ? <Image src={signatureSrc} style={{ width: 90, height: 40, marginBottom: 2, objectFit: "contain" }} />
                : <View style={{ height: 40 }} />}
              <View style={s.sigLine2} />
              <Text style={s.sigFieldLabel}>AUTHORISED SIGNATURE</Text>
            </View>
            <View style={s.sigField}>
              {settings.authorized_signatory_name ? (
                <Text style={s.sigFieldValue}>{settings.authorized_signatory_name}</Text>
              ) : null}
              {settings.authorized_signatory_title ? (
                <Text style={{ fontSize: 8, color: MUTED, marginTop: 2 }}>{settings.authorized_signatory_title}</Text>
              ) : null}
              <View style={s.sigLine2} />
              <Text style={s.sigFieldLabel}>NAME & DESIGNATION</Text>
            </View>
            <View style={s.sigFieldLast}>
              <Text style={s.sigFieldValue}>{fmtDate(proposal.proposal_date)}</Text>
              <View style={s.sigLine2} />
              <Text style={s.sigFieldLabel}>DATE</Text>
            </View>
          </View>
        </View>

        {/* Contact */}
        {company.website ? (
          <Text style={s.acceptanceContact}>
            Questions? Reach us at {company.website}
          </Text>
        ) : company.email ? (
          <Text style={s.acceptanceContact}>
            Questions? Reach us at {company.email}
          </Text>
        ) : null}
        <Text style={s.acceptanceValidity}>
          This proposal is valid for{" "}
          {proposal.expiry_date ? `30 days from ${fmtDate(proposal.proposal_date)}` : "30 days from the date of issue"}.
          {" "}Confidential — prepared exclusively for {proposal.client_name}.
        </Text>
      </View>
    </Page>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function ProposalPdf({ proposal, items, company, settings, logoSrc, signatureSrc }: ProposalPdfProps) {
  const { tocEntries, totalPages, serviceItems } = computeStructure(proposal, items);

  const hasScope = hasContent(proposal.scope_of_work) || hasContent(proposal.deliverables);
  const hasTandC = hasContent(proposal.terms_and_conditions);
  const hasAssumptionsOrSchedule = hasContent(proposal.assumptions) || hasContent(proposal.proposed_schedule);

  return (
    <Document title={`${company.name} — Proposal for ${proposal.client_name}`} author={company.name}>
      {/* Page 1 — Cover */}
      <CoverPage proposal={proposal} company={company} settings={settings} logoSrc={logoSrc} />

      {/* Page 2 — Table of Contents */}
      <TocPage tocEntries={tocEntries} totalPages={totalPages} proposal={proposal} items={items} company={company} />

      {/* Proposed Solution (conditional) */}
      {hasContent(proposal.proposed_solution) ? (
        <ProposedSolutionPage proposal={proposal} totalPages={totalPages} company={company} />
      ) : null}

      {/* Project Scope (conditional) */}
      {hasScope ? (
        <ScopePage proposal={proposal} totalPages={totalPages} company={company} />
      ) : null}

      {/* Assumptions & Schedule (conditional) */}
      {hasAssumptionsOrSchedule ? (
        <AssumptionsSchedulePage proposal={proposal} totalPages={totalPages} company={company} />
      ) : null}

      {/* Service pages */}
      {serviceItems.map((item, i) => (
        <ServicePage key={item.id} item={item} index={i} total={serviceItems.length} totalPages={totalPages} company={company} />
      ))}

      {/* Investment & Pricing */}
      <PricingPage proposal={proposal} items={items} totalPages={totalPages} company={company} settings={settings} />

      {/* Terms & Conditions (conditional) */}
      {hasTandC ? (
        <TandCPage proposal={proposal} totalPages={totalPages} company={company} />
      ) : null}

      {/* Conclusion (conditional) */}
      {hasContent(proposal.conclusion) ? (
        <ConclusionPage proposal={proposal} totalPages={totalPages} company={company} />
      ) : null}

      {/* Acceptance */}
      <AcceptancePage proposal={proposal} totalPages={totalPages} company={company} settings={settings} signatureSrc={signatureSrc} />
    </Document>
  );
}
