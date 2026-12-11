"use client";

import { useTransition, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { updateCompanySettings, importDocumentSequence } from "@/app/actions/company";
import type { CompanySettings } from "@/types";
import type { DocumentSequenceRow } from "@/app/actions/company";
import { cn } from "@/lib/utils";
import { CheckCircle2, Upload, FileText, AlertCircle } from "lucide-react";

interface DocumentSettingsFormProps {
  settings: CompanySettings;
  logoUrl?: string | null;
  sequences?: DocumentSequenceRow[];
}

// ── Logo color extraction ────────────────────────────────────────────────────
function extractLogoColor(imageUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const SIZE = 80;
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, SIZE, SIZE);
        const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

        // Bucket by hue; skip transparent, white, black, gray
        const hueBuckets: Record<number, { count: number; r: number; g: number; b: number }> = {};

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 128) continue;
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const brightness = (max + min) / 2;
          const saturation = max === min ? 0 : (max - min) / (brightness < 128 ? max + min : 510 - max - min);
          // Skip near-white, near-black, near-gray
          if (brightness > 230 || brightness < 25 || saturation < 0.25) continue;

          // Hue calculation
          let hue = 0;
          if (max === r) hue = ((g - b) / (max - min)) % 6;
          else if (max === g) hue = (b - r) / (max - min) + 2;
          else hue = (r - g) / (max - min) + 4;
          hue = Math.round((hue * 60 + 360) % 360);

          const bucket = Math.round(hue / 15) * 15;
          if (!hueBuckets[bucket]) hueBuckets[bucket] = { count: 0, r: 0, g: 0, b: 0 };
          hueBuckets[bucket].count++;
          hueBuckets[bucket].r += r;
          hueBuckets[bucket].g += g;
          hueBuckets[bucket].b += b;
        }

        const entries = Object.values(hueBuckets);
        if (entries.length === 0) return resolve(null);

        const best = entries.reduce((a, b) => (a.count > b.count ? a : b));
        const r = Math.round(best.r / best.count);
        const g = Math.round(best.g / best.count);
        const b = Math.round(best.b / best.count);
        const hex = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
        resolve(hex);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}

const LAYOUTS = [
  {
    id: "classic",
    label: "Classic",
    description: "Clean & minimal — monochrome accents",
    preview: (
      <svg viewBox="0 0 120 80" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="80" rx="4" fill="#fafaf8" />
        {/* Logo area */}
        <rect x="8" y="8" width="30" height="6" rx="1" fill="#d1d1cc" />
        {/* Top rule */}
        <line x1="8" y1="22" x2="112" y2="22" stroke="#111" strokeWidth="0.8" />
        {/* Client name */}
        <rect x="8" y="28" width="50" height="4" rx="1" fill="#888" opacity="0.4" />
        <rect x="8" y="34" width="80" height="8" rx="1" fill="#111" opacity="0.8" />
        <rect x="8" y="45" width="60" height="3" rx="1" fill="#888" opacity="0.4" />
        {/* Bottom rule */}
        <line x1="8" y1="55" x2="112" y2="55" stroke="#ddd" strokeWidth="0.5" />
        {/* Meta */}
        <rect x="8" y="60" width="20" height="2" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="8" y="64" width="22" height="3" rx="0.5" fill="#111" opacity="0.6" />
        <rect x="38" y="60" width="20" height="2" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="38" y="64" width="18" height="3" rx="0.5" fill="#111" opacity="0.6" />
      </svg>
    ),
  },
  {
    id: "modern",
    label: "Modern",
    description: "Accent rule line & coloured table header",
    preview: (accent: string) => (
      <svg viewBox="0 0 120 80" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="80" rx="4" fill="#fafaf8" />
        {/* Logo area */}
        <rect x="8" y="8" width="30" height="6" rx="1" fill="#d1d1cc" />
        {/* Top rule — accent colored */}
        <line x1="8" y1="22" x2="112" y2="22" stroke={accent} strokeWidth="1.2" />
        {/* Client name */}
        <rect x="8" y="28" width="50" height="4" rx="1" fill="#888" opacity="0.4" />
        <rect x="8" y="34" width="80" height="8" rx="1" fill="#111" opacity="0.8" />
        <rect x="8" y="45" width="60" height="3" rx="1" fill="#888" opacity="0.4" />
        {/* Bottom rule accent */}
        <line x1="8" y1="55" x2="112" y2="55" stroke={accent} strokeWidth="0.5" opacity="0.3" />
        {/* Table header accent */}
        <rect x="8" y="58" width="104" height="8" rx="1" fill={accent} opacity="0.12" />
        <rect x="10" y="61" width="20" height="2" rx="0.5" fill={accent} opacity="0.6" />
        <rect x="40" y="61" width="30" height="2" rx="0.5" fill={accent} opacity="0.4" />
        <rect x="88" y="61" width="20" height="2" rx="0.5" fill={accent} opacity="0.4" />
        {/* Table rows */}
        <rect x="8" y="68" width="104" height="4" rx="0" fill="#eeeeea" opacity="0.6" />
        <rect x="10" y="69.5" width="15" height="1" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="40" y="69.5" width="20" height="1" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="92" y="69.5" width="16" height="1" rx="0.5" fill="#888" opacity="0.4" />
      </svg>
    ),
  },
  {
    id: "bold",
    label: "Bold",
    description: "Full accent header band on cover page",
    preview: (accent: string) => (
      <svg viewBox="0 0 120 80" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="80" rx="4" fill="#fafaf8" />
        {/* Bold accent band */}
        <rect x="0" y="0" width="120" height="26" rx="4" fill={accent} />
        <rect x="20" y="80" width="120" height="10" fill={accent} /> {/* clip bottom of band sharp */}
        {/* Logo on band */}
        <rect x="8" y="8" width="30" height="6" rx="1" fill="rgba(255,255,255,0.7)" />
        {/* Date on band */}
        <rect x="90" y="10" width="22" height="3" rx="0.5" fill="rgba(255,255,255,0.5)" />
        {/* Client name */}
        <rect x="8" y="34" width="50" height="4" rx="1" fill="#888" opacity="0.4" />
        <rect x="8" y="40" width="80" height="8" rx="1" fill="#111" opacity="0.8" />
        <rect x="8" y="51" width="60" height="3" rx="1" fill="#888" opacity="0.4" />
        {/* Bottom rule */}
        <line x1="8" y1="61" x2="112" y2="61" stroke="#ddd" strokeWidth="0.5" />
        {/* Meta */}
        <rect x="8" y="66" width="20" height="2" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="8" y="70" width="22" height="3" rx="0.5" fill="#111" opacity="0.6" />
        <rect x="38" y="66" width="20" height="2" rx="0.5" fill="#888" opacity="0.4" />
        <rect x="38" y="70" width="18" height="3" rx="0.5" fill="#111" opacity="0.6" />
      </svg>
    ),
  },
] as const;

type LayoutId = "classic" | "modern" | "bold";

// ── Number Series Import ─────────────────────────────────────────────────────

function parseDocNumber(raw: string): { type: "invoice" | "proposal" | null; fy: string; num: number } | null {
  // e.g. "SAR/PROP/25-26/047"  or  "SPL/25-26/047"  or just "47"
  const full = /^(.+?)\/(\d{2}-\d{2})\/(\d+)$/i.exec(raw.trim());
  if (full) {
    const prefix = full[1].toUpperCase();
    const fy = full[2];
    const num = parseInt(full[3], 10);
    const type: "invoice" | "proposal" | null =
      prefix.includes("PROP") ? "proposal" :
      prefix.includes("INV") || /^[A-Z]{2,5}$/.test(prefix) ? "invoice" : null;
    return { type, fy, num };
  }
  // bare number — caller must supply type
  if (/^\d+$/.test(raw.trim())) return { type: null, fy: "", num: parseInt(raw.trim(), 10) };
  return null;
}

function currentFY(): string {
  const now = new Date();
  const m = now.getMonth() + 1;
  const y = now.getFullYear() % 100;
  const y1 = m >= 4 ? y : y - 1;
  const y2 = y1 + 1;
  return `${String(y1).padStart(2, "0")}-${String(y2).padStart(2, "0")}`;
}

function NumberSeriesCard({ sequences }: { sequences: DocumentSequenceRow[] }) {
  const [pending, setPending] = useState(false);
  const [importInput, setImportInput] = useState("");
  const [docType, setDocType] = useState<"invoice" | "proposal">("invoice");
  const [fy, setFy] = useState(currentFY());
  const [lastNum, setLastNum] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Try to auto-parse when user types a full document number
  function handleImportInput(val: string) {
    setImportInput(val);
    const parsed = parseDocNumber(val);
    if (parsed) {
      if (parsed.type) setDocType(parsed.type);
      if (parsed.fy) setFy(parsed.fy);
      setLastNum(parsed.num > 0 ? String(parsed.num) : "");
    }
  }

  async function handleImport() {
    const num = parseInt(lastNum, 10);
    if (isNaN(num) || num < 0) { setMsg({ ok: false, text: "Enter a valid number." }); return; }
    if (!/^\d{2}-\d{2}$/.test(fy)) { setMsg({ ok: false, text: "Enter financial year as YY-YY (e.g. 25-26)." }); return; }
    setPending(true);
    setMsg(null);
    const res = await importDocumentSequence(docType, fy, num);
    setPending(false);
    setMsg({ ok: res.success, text: res.success ? `Series set — next ${docType} will be #${String(num + 1).padStart(3, "0")}.` : (res.error ?? "Failed.") });
  }

  const invoiceSeqs = sequences.filter(s => s.document_type === "invoice").slice(0, 3);
  const proposalSeqs = sequences.filter(s => s.document_type === "proposal").slice(0, 3);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Upload className="h-4 w-4 text-muted-foreground" />
          Import Number Series
        </CardTitle>
        <CardDescription>
          Already have invoices or proposals from before using this app? Set the last used number so your series continues without gaps or duplicates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Current counters */}
        {sequences.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" />INVOICE SERIES
              </p>
              {invoiceSeqs.length > 0 ? invoiceSeqs.map(s => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-mono">{s.prefix}/{s.financial_year}</span>
                  <span className="text-sm font-semibold tabular-nums">#{String(s.last_number).padStart(3, "0")}</span>
                </div>
              )) : (
                <p className="text-xs text-muted-foreground italic">No invoices issued yet</p>
              )}
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" />PROPOSAL SERIES
              </p>
              {proposalSeqs.length > 0 ? proposalSeqs.map(s => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-mono">{s.prefix}/{s.financial_year}</span>
                  <span className="text-sm font-semibold tabular-nums">#{String(s.last_number).padStart(3, "0")}</span>
                </div>
              )) : (
                <p className="text-xs text-muted-foreground italic">No proposals issued yet</p>
              )}
            </div>
          </div>
        )}

        <div className="border-t border-border pt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="import-raw">Paste last document number</Label>
            <Input
              id="import-raw"
              placeholder="e.g. SAR/PROP/25-26/047  or  SPL/25-26/032"
              value={importInput}
              onChange={e => handleImportInput(e.target.value)}
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Paste the number from your last invoice or proposal — the form below auto-fills. Or fill it manually.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Document Type</Label>
              <div className="flex rounded-md border border-input overflow-hidden h-9">
                {(["invoice", "proposal"] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDocType(t)}
                    className={cn(
                      "flex-1 text-xs font-medium transition-colors",
                      docType === t ? "bg-primary text-primary-foreground" : "bg-transparent hover:bg-muted text-muted-foreground"
                    )}
                  >
                    {t === "invoice" ? "Invoice" : "Proposal"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fy-input">Financial Year</Label>
              <Input
                id="fy-input"
                value={fy}
                onChange={e => setFy(e.target.value)}
                placeholder="25-26"
                className="font-mono"
                maxLength={5}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="last-num">Last Used Number</Label>
              <Input
                id="last-num"
                type="number"
                min={0}
                max={99999}
                value={lastNum}
                onChange={e => setLastNum(e.target.value)}
                placeholder="47"
                className="font-mono"
              />
            </div>
          </div>

          {lastNum && !isNaN(parseInt(lastNum)) && (
            <p className="text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2">
              Next {docType} will be numbered{" "}
              <span className="font-semibold font-mono text-foreground">
                #{String(parseInt(lastNum) + 1).padStart(3, "0")}
              </span>{" "}
              in series <span className="font-mono text-foreground">{fy}</span>
            </p>
          )}

          {msg && (
            <div className={cn(
              "flex items-start gap-2 rounded-md px-3 py-2 text-sm",
              msg.ok ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-400"
                     : "bg-destructive/10 text-destructive"
            )}>
              {msg.ok ? <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />}
              {msg.text}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={handleImport}
            disabled={pending || !lastNum || !fy}
          >
            {pending ? "Saving…" : "Set Starting Number"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function LayoutCard({
  layout,
  selected,
  accentColor,
  onClick,
}: {
  layout: (typeof LAYOUTS)[number];
  selected: boolean;
  accentColor: string;
  onClick: () => void;
}) {
  const preview =
    typeof layout.preview === "function"
      ? layout.preview(accentColor)
      : layout.preview;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-col rounded-lg border-2 overflow-hidden text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary shadow-sm"
          : "border-border hover:border-muted-foreground/40"
      )}
    >
      <div className="aspect-[3/2] w-full bg-muted/30 p-2">{preview}</div>
      <div className="p-3 space-y-0.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{layout.label}</span>
          {selected && <CheckCircle2 className="h-4 w-4 text-primary" />}
        </div>
        <p className="text-xs text-muted-foreground leading-snug">{layout.description}</p>
      </div>
    </button>
  );
}

export function DocumentSettingsForm({ settings, logoUrl, sequences = [] }: DocumentSettingsFormProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [accentColor, setAccentColor] = useState(settings.pdf_accent_color || "#1a1a1a");
  const [hexInput, setHexInput] = useState(settings.pdf_accent_color || "#1a1a1a");
  const [proposalLayout, setProposalLayout] = useState<LayoutId>(
    (settings.proposal_pdf_layout as LayoutId) || "classic"
  );
  const [invoiceLayout, setInvoiceLayout] = useState<LayoutId>(
    (settings.invoice_pdf_layout as LayoutId) || "classic"
  );

  const [logoExtractedColor, setLogoExtractedColor] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  const applyColor = useCallback((color: string) => {
    setAccentColor(color);
    setHexInput(color);
  }, []);

  useEffect(() => {
    if (!logoUrl) return;
    setExtracting(true);
    extractLogoColor(logoUrl).then((color) => {
      setExtracting(false);
      if (color) setLogoExtractedColor(color);
    });
  }, [logoUrl]);

  function handleHexInput(val: string) {
    setHexInput(val);
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      setAccentColor(val);
    }
  }

  function handleColorPicker(val: string) {
    setAccentColor(val);
    setHexInput(val);
  }

  function handleSubmit(formData: FormData) {
    formData.set("pdf_accent_color", accentColor);
    formData.set("proposal_pdf_layout", proposalLayout);
    formData.set("invoice_pdf_layout", invoiceLayout);
    startTransition(async () => {
      const result = await updateCompanySettings(formData);
      if (result.success) {
        setMessage("Document settings updated.");
        setError("");
      } else {
        setError(result.error ?? "Failed to update settings.");
        setMessage("");
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      {message && <p className="text-sm text-green-600 dark:text-green-400">{message}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* ── PDF Branding ─────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">PDF Brand Color</CardTitle>
          <CardDescription>
            Choose an accent color for your invoice and proposal PDFs. Used for headers, rule lines, and table styles depending on your layout.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            {/* Native color picker */}
            <label
              htmlFor="color-picker"
              className="relative cursor-pointer rounded-lg overflow-hidden border border-border shadow-sm"
              style={{ width: 56, height: 56, backgroundColor: accentColor }}
            >
              <input
                id="color-picker"
                type="color"
                value={accentColor}
                onChange={e => handleColorPicker(e.target.value)}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                tabIndex={-1}
              />
            </label>

            <div className="space-y-1.5 flex-1">
              <Label htmlFor="hex-input">Hex Color Code</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="hex-input"
                  value={hexInput}
                  onChange={e => handleHexInput(e.target.value)}
                  placeholder="#1a1a1a"
                  className="font-mono max-w-[160px]"
                  maxLength={7}
                />
                <div
                  className="h-9 w-9 rounded-md border border-border flex-shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Click the swatch to open the colour picker, or type a hex code like{" "}
                <code className="bg-muted px-1 rounded text-[11px]">#2563eb</code>
              </p>
            </div>
          </div>

          {/* Logo color suggestion */}
          {logoUrl && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoUrl} alt="Company logo" className="h-8 w-auto max-w-[80px] object-contain rounded" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-tight">Auto-detected from your logo</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {extracting ? "Analysing logo colours…" : logoExtractedColor ? "Primary brand colour found" : "No strong colour detected"}
                </p>
              </div>
              {logoExtractedColor && !extracting && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div
                    className="h-8 w-8 rounded-md border border-border shadow-sm"
                    style={{ backgroundColor: logoExtractedColor }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant={accentColor === logoExtractedColor ? "secondary" : "outline"}
                    onClick={() => applyColor(logoExtractedColor)}
                    className="text-xs h-7 px-2.5"
                  >
                    {accentColor === logoExtractedColor ? (
                      <><CheckCircle2 className="h-3 w-3 mr-1" />Applied</>
                    ) : "Use this colour"}
                  </Button>
                </div>
              )}
              {extracting && (
                <div className="h-8 w-8 rounded-md border border-border animate-pulse bg-muted flex-shrink-0" />
              )}
            </div>
          )}

          {/* Quick presets */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Quick Presets</Label>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Slate", value: "#1a1a1a" },
                { label: "Indigo", value: "#4f46e5" },
                { label: "Blue", value: "#2563eb" },
                { label: "Teal", value: "#0d9488" },
                { label: "Green", value: "#16a34a" },
                { label: "Amber", value: "#d97706" },
                { label: "Rose", value: "#e11d48" },
                { label: "Violet", value: "#7c3aed" },
              ].map(preset => (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.label}
                  onClick={() => { setAccentColor(preset.value); setHexInput(preset.value); }}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    accentColor === preset.value ? "border-primary scale-110" : "border-transparent"
                  )}
                  style={{ backgroundColor: preset.value }}
                />
              ))}
            </div>
          </div>

          <input type="hidden" name="pdf_accent_color" value={accentColor} />
        </CardContent>
      </Card>

      {/* ── Proposal PDF Layout ───────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proposal PDF Layout</CardTitle>
          <CardDescription>
            Choose the visual style for proposal PDF downloads. The accent colour above is applied to the selected layout.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {LAYOUTS.map(layout => (
              <LayoutCard
                key={layout.id}
                layout={layout}
                selected={proposalLayout === layout.id}
                accentColor={accentColor}
                onClick={() => setProposalLayout(layout.id)}
              />
            ))}
          </div>
          <input type="hidden" name="proposal_pdf_layout" value={proposalLayout} />
        </CardContent>
      </Card>

      {/* ── Invoice PDF Layout ───────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice PDF Layout</CardTitle>
          <CardDescription>
            Choose the visual style for invoice PDF downloads.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {LAYOUTS.map(layout => (
              <LayoutCard
                key={layout.id}
                layout={layout}
                selected={invoiceLayout === layout.id}
                accentColor={accentColor}
                onClick={() => setInvoiceLayout(layout.id)}
              />
            ))}
          </div>
          <input type="hidden" name="invoice_pdf_layout" value={invoiceLayout} />
        </CardContent>
      </Card>

      {/* ── Number Series Import ─────────────────────────────────────────── */}
      <NumberSeriesCard sequences={sequences} />

      {/* ── Document Numbering ────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Document Numbering</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice_prefix">Invoice Prefix *</Label>
              <Input
                id="invoice_prefix"
                name="invoice_prefix"
                required
                defaultValue={settings.invoice_prefix}
                placeholder="SPL"
              />
              <p className="text-xs text-muted-foreground">
                e.g. SPL — produces SPL/26-27/001
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proposal_prefix">Proposal Prefix *</Label>
              <Input
                id="proposal_prefix"
                name="proposal_prefix"
                required
                defaultValue={settings.proposal_prefix}
                placeholder="SAR/PROP"
              />
              <p className="text-xs text-muted-foreground">
                e.g. SAR/PROP — produces SAR/PROP/26-27/001
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Default Terms & Notes ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Terms & Notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="default_payment_terms">Default Payment Terms</Label>
            <Textarea
              id="default_payment_terms"
              name="default_payment_terms"
              rows={3}
              defaultValue={settings.default_payment_terms ?? ""}
              placeholder="e.g. Net 30 days from invoice date"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default_invoice_notes">Default Invoice Notes</Label>
            <Textarea
              id="default_invoice_notes"
              name="default_invoice_notes"
              rows={3}
              defaultValue={settings.default_invoice_notes ?? ""}
              placeholder="Notes that appear on every invoice"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default_proposal_terms">
              Default Proposal Terms & Conditions
            </Label>
            <Textarea
              id="default_proposal_terms"
              name="default_proposal_terms"
              rows={3}
              defaultValue={settings.default_proposal_terms ?? ""}
              placeholder="Terms that appear on every proposal"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Authorized Signatory ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Authorized Signatory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="authorized_signatory_name">Name</Label>
              <Input
                id="authorized_signatory_name"
                name="authorized_signatory_name"
                defaultValue={settings.authorized_signatory_name ?? ""}
                placeholder="Full name of signatory"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="authorized_signatory_title">Title</Label>
              <Input
                id="authorized_signatory_title"
                name="authorized_signatory_title"
                defaultValue={settings.authorized_signatory_title ?? ""}
                placeholder="e.g. Director, Managing Partner"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save Document Settings"}
        </Button>
      </div>
    </form>
  );
}
