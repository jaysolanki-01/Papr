"use client";

import { useState, useTransition, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileSpreadsheet, FileText, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { importProposal } from "@/app/actions/proposals";
import type { Client } from "@/types";

interface ImportProposalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: Client[];
}

type MappedRow = {
  client_name: string;
  project_title: string;
  proposal_date: string;
  total_rupees: number;
  status: string;
  proposal_number: string;
  notes: string;
};

type ImportResult = {
  number: string;
  title: string;
  ok: boolean;
  error?: string;
};

type ColMap = {
  client: string;
  title: string;
  date: string;
  amount: string;
  status: string;
  number: string;
  notes: string;
};

// Imported proposals are past records: only these two statuses are allowed (the server enforces the same rule)
const STATUSES = ["accepted","sent"];

function detectCol(headers: string[], patterns: string[]): string {
  return headers.find(h => patterns.some(p => h.toLowerCase().includes(p))) ?? "";
}

function parseDate(val: string): string {
  if (!val?.trim()) return new Date().toISOString().split("T")[0];
  const v = val.trim();
  // Excel serial number (e.g. 45678)
  if (/^\d{4,5}$/.test(v)) {
    const d = new Date(Date.UTC(1900, 0, parseInt(v) - 1));
    return d.toISOString().split("T")[0];
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = v.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (dmy) {
    const yr = dmy[3].length === 2 ? "20" + dmy[3] : dmy[3];
    return `${yr}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const d = new Date(v);
  if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
  return new Date().toISOString().split("T")[0];
}

function normaliseStatus(val: string): string {
  const v = (val ?? "").toLowerCase().trim();
  return v.includes("sent") || v.includes("send") ? "sent" : "accepted";
}

function mapRows(rows: Record<string, string>[], col: ColMap): MappedRow[] {
  return rows.map(r => ({
    client_name:   col.client ? (r[col.client] ?? "").trim() : "",
    project_title: col.title  ? (r[col.title]  ?? "").trim() : "",
    proposal_date: col.date   ? parseDate(r[col.date] ?? "") : new Date().toISOString().split("T")[0],
    total_rupees:  col.amount ? parseFloat((r[col.amount] ?? "0").replace(/[₹,\s]/g, "")) || 0 : 0,
    status:        col.status ? normaliseStatus(r[col.status] ?? "") : "accepted",
    proposal_number: col.number ? (r[col.number] ?? "").trim() : "",
    notes:         col.notes  ? (r[col.notes]  ?? "").trim() : "",
  }));
}

export function ImportProposalDialog({ open, onOpenChange, clients }: ImportProposalDialogProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  // "upload" | "preview" | "done"
  const [stage, setStage] = useState<"upload" | "preview" | "done">("upload");
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [col, setCol] = useState<ColMap>({ client:"", title:"", date:"", amount:"", status:"", number:"", notes:"" });
  const [results, setResults] = useState<ImportResult[]>([]);
  const [parseError, setParseError] = useState("");
  const [progress, setProgress] = useState(0);
  const [fileMode, setFileMode] = useState<"spreadsheet" | "pdf" | null>(null);
  const [pdfRows, setPdfRows] = useState<MappedRow[]>([]);
  const [pdfProcessing, setPdfProcessing] = useState(false);
  const [pdfStoragePath, setPdfStoragePath] = useState<string | null>(null);

  function reset() {
    setStage("upload");
    setDragging(false);
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setCol({ client:"", title:"", date:"", amount:"", status:"", number:"", notes:"" });
    setResults([]);
    setParseError("");
    setProgress(0);
    setFileMode(null);
    setPdfRows([]);
    setPdfProcessing(false);
    setPdfStoragePath(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function handleClose() { reset(); onOpenChange(false); }

  function updatePdfRow(idx: number, field: keyof MappedRow, value: string | number) {
    setPdfRows(rows => rows.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  }

  async function parseFile(file: File) {
    setParseError("");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      setFileMode("pdf");
      setFileName(file.name);
      setPdfProcessing(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/parse-pdf", { method: "POST", body: fd });
        if (!res.ok) { setParseError("Server could not parse the PDF."); return; }
        const { fields, pdf_storage_path } = await res.json();
        if (pdf_storage_path) setPdfStoragePath(pdf_storage_path);
        setPdfRows([{
          client_name:    fields.client_name    || "",
          project_title:  fields.project_title  || "",
          proposal_date:  fields.proposal_date  || new Date().toISOString().split("T")[0],
          total_rupees:   fields.total_rupees   || 0,
          status:         fields.status         || "accepted",
          proposal_number: fields.proposal_number || "",
          notes:          "",
        }]);
        setStage("preview");
      } catch {
        setParseError("Could not parse PDF. Make sure the file is a valid proposal PDF.");
      } finally {
        setPdfProcessing(false);
      }
      return;
    }

    setFileMode("spreadsheet");
    try {
      const XLSX = (await import("xlsx")).default;
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: false });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const json: Record<string, string>[] = XLSX.utils.sheet_to_json(ws, { defval: "", raw: false });
      if (!json.length) { setParseError("File is empty or unreadable."); return; }

      const hdrs = Object.keys(json[0]);
      setHeaders(hdrs);
      setRawRows(json);
      setFileName(file.name);

      setCol({
        client:  detectCol(hdrs, ["client","company","customer","party"]),
        title:   detectCol(hdrs, ["title","project","description","subject","work"]),
        date:    detectCol(hdrs, ["date","proposal date","dt"]),
        amount:  detectCol(hdrs, ["amount","total","value","price","rupee","₹"]),
        status:  detectCol(hdrs, ["status","stage"]),
        number:  detectCol(hdrs, ["number","no","sr","#","proposal no","prop no"]),
        notes:   detectCol(hdrs, ["note","remark","comment","description"]),
      });
      setStage("preview");
    } catch {
      setParseError("Could not read file. Please use .xlsx, .xls, .csv, or .pdf.");
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }, []);

  const mapped = mapRows(rawRows, col);
  const spreadsheetValid = mapped.filter(r => r.project_title || r.client_name || r.proposal_number);
  const pdfValid = pdfRows.filter(r => r.project_title || r.client_name || r.proposal_number);
  const rowsToImport = fileMode === "pdf" ? pdfValid : spreadsheetValid;

  function handleImport() {
    setResults([]);
    setProgress(0);
    startTransition(async () => {
      const res: ImportResult[] = [];
      for (let i = 0; i < rowsToImport.length; i++) {
        const row = rowsToImport[i];
        const result = await importProposal({
          client_id: null,
          client_name: row.client_name,
          project_title: row.project_title || row.client_name || `Imported #${i + 1}`,
          proposal_date: row.proposal_date,
          total_rupees: row.total_rupees,
          status: row.status,
          proposal_number: row.proposal_number,
          notes: row.notes,
          source_pdf_path: fileMode === "pdf" ? (pdfStoragePath ?? undefined) : undefined,
        });
        res.push({
          number: row.proposal_number || `Row ${i + 1}`,
          title: row.project_title || row.client_name || `Row ${i + 1}`,
          ok: !result.error,
          error: result.error,
        });
        setProgress(i + 1);
      }
      setResults(res);
      setStage("done");
      router.refresh();
    });
  }

  const ok  = results.filter(r => r.ok).length;
  const bad = results.filter(r => !r.ok).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Import Proposals from File</DialogTitle>
          <DialogDescription>
            Upload an Excel or CSV file exported from your existing records.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-1 pr-1">

          {/* ── STAGE: upload ── */}
          {stage === "upload" && (
            <div className="space-y-4">
              <div
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current?.click()}
                className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 cursor-pointer transition-colors
                  ${dragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30"}`}
              >
                {pdfProcessing
                  ? <Loader2 className="h-10 w-10 text-muted-foreground animate-spin" />
                  : <div className="flex gap-3"><FileSpreadsheet className="h-9 w-9 text-muted-foreground" /><FileText className="h-9 w-9 text-muted-foreground" /></div>
                }
                <div className="text-center">
                  <p className="text-sm font-medium">{pdfProcessing ? "Reading PDF…" : "Drop your file here or click to browse"}</p>
                  <p className="text-xs text-muted-foreground mt-1">Supports .xlsx, .xls, .csv — or a proposal PDF</p>
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.pdf" className="hidden" onChange={onFileChange} />
              </div>

              {parseError && (
                <p className="text-sm text-destructive flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />{parseError}
                </p>
              )}

              <div className="rounded-lg bg-muted/40 p-4 space-y-2.5 text-xs text-muted-foreground">
                <div>
                  <p className="font-medium text-foreground text-sm mb-1">PDF import</p>
                  <p className="mb-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-foreground">Imported proposals are records only: they have no line items, so they cannot be turned into invoices with item detail. Only the Sent and Accepted statuses can be imported, and the amount must be above ₹0.</p>
                  <p>Drop a proposal PDF generated by Papr — proposal number, client, amount, and date are auto-extracted. Review before importing.</p>
                </div>
                <div>
                  <p className="font-medium text-foreground text-sm mb-1">Spreadsheet import — expected columns:</p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-0.5">
                    <span><span className="font-mono text-foreground">Client / Company</span> — client name</span>
                    <span><span className="font-mono text-foreground">Title / Project</span> — project title</span>
                    <span><span className="font-mono text-foreground">Date</span> — proposal date</span>
                    <span><span className="font-mono text-foreground">Amount / Total</span> — total in ₹</span>
                    <span><span className="font-mono text-foreground">Number / Sr / No</span> — proposal number</span>
                    <span><span className="font-mono text-foreground">Status</span> — accepted/sent/etc.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── STAGE: preview ── */}
          {stage === "preview" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm">
                {fileMode === "pdf"
                  ? <FileText className="h-4 w-4 text-muted-foreground" />
                  : <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />}
                <span className="font-medium">{fileName}</span>
                {fileMode === "spreadsheet" && <span className="text-muted-foreground">— {rawRows.length} rows detected</span>}
                <button onClick={reset} className="ml-auto text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* PDF mode: editable extracted fields */}
              {fileMode === "pdf" && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Extracted fields <span className="text-muted-foreground font-normal">(edit if needed)</span></p>
                  {pdfRows.map((row, idx) => (
                    <div key={idx} className="rounded-lg border p-3 space-y-3 bg-muted/20">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Proposal Number</Label>
                          <Input className="h-8 text-xs font-mono" value={row.proposal_number}
                            onChange={e => updatePdfRow(idx, "proposal_number", e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Date</Label>
                          <Input className="h-8 text-xs" type="date" value={row.proposal_date}
                            onChange={e => updatePdfRow(idx, "proposal_date", e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Client</Label>
                          <Input className="h-8 text-xs" value={row.client_name}
                            onChange={e => updatePdfRow(idx, "client_name", e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Total Amount (₹)</Label>
                          <Input className="h-8 text-xs" type="number" value={row.total_rupees}
                            onChange={e => updatePdfRow(idx, "total_rupees", parseFloat(e.target.value) || 0)} />
                        </div>
                        <div className="col-span-2 space-y-1">
                          <Label className="text-xs">Project Title</Label>
                          <Input className="h-8 text-xs" value={row.project_title}
                            onChange={e => updatePdfRow(idx, "project_title", e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Status</Label>
                          <select
                            value={row.status}
                            onChange={e => updatePdfRow(idx, "status", e.target.value)}
                            className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                          >
                            {["accepted","draft","pending_approval","approved","sent","rejected","cancelled","expired"].map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Spreadsheet mode: column mapping + preview table */}
              {fileMode === "spreadsheet" && (
                <>
                  <div>
                    <p className="text-sm font-medium mb-2">Column mapping <span className="text-muted-foreground font-normal">(auto-detected — adjust if needed)</span></p>
                    <div className="grid grid-cols-2 gap-2">
                      {(["client","title","date","amount","status","number","notes"] as (keyof ColMap)[]).map(key => (
                        <div key={key} className="space-y-1">
                          <Label className="text-xs capitalize">{key === "number" ? "Proposal No." : key}</Label>
                          <select
                            value={col[key]}
                            onChange={e => setCol(c => ({ ...c, [key]: e.target.value }))}
                            className="flex h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-xs transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                          >
                            <option value="">(skip)</option>
                            {headers.map(h => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-2">Preview — first 5 rows</p>
                    <div className="overflow-x-auto rounded-lg border text-xs">
                      <table className="w-full">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="px-2 py-1.5 text-left font-medium">Client</th>
                            <th className="px-2 py-1.5 text-left font-medium">Title</th>
                            <th className="px-2 py-1.5 text-left font-medium">Date</th>
                            <th className="px-2 py-1.5 text-left font-medium">Amount</th>
                            <th className="px-2 py-1.5 text-left font-medium">Number</th>
                            <th className="px-2 py-1.5 text-left font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {mapped.slice(0, 5).map((r, i) => (
                            <tr key={i} className="hover:bg-muted/30">
                              <td className="px-2 py-1.5 max-w-[120px] truncate">{r.client_name || <span className="text-muted-foreground">—</span>}</td>
                              <td className="px-2 py-1.5 max-w-[160px] truncate">{r.project_title || <span className="text-muted-foreground">—</span>}</td>
                              <td className="px-2 py-1.5 whitespace-nowrap">{r.proposal_date}</td>
                              <td className="px-2 py-1.5 whitespace-nowrap">{r.total_rupees > 0 ? `₹${r.total_rupees.toLocaleString()}` : "—"}</td>
                              <td className="px-2 py-1.5 font-mono whitespace-nowrap">{r.proposal_number || "—"}</td>
                              <td className="px-2 py-1.5 capitalize">{r.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {rawRows.length > 5 && (
                      <p className="text-xs text-muted-foreground mt-1.5">…and {rawRows.length - 5} more rows</p>
                    )}
                  </div>
                </>
              )}

              {/* Progress bar during import */}
              {pending && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Importing…</span>
                    <span>{progress} / {rowsToImport.length}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${rowsToImport.length ? (progress / rowsToImport.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STAGE: done ── */}
          {stage === "done" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-muted/40 p-4">
                <CheckCircle2 className="h-6 w-6 text-green-500 shrink-0" />
                <div>
                  <p className="font-medium text-sm">{ok} proposal{ok !== 1 ? "s" : ""} imported successfully</p>
                  {bad > 0 && <p className="text-xs text-destructive">{bad} failed — see details below</p>}
                </div>
              </div>

              {bad > 0 && (
                <div className="space-y-1 text-xs max-h-48 overflow-y-auto">
                  {results.filter(r => !r.ok).map((r, i) => (
                    <div key={i} className="flex items-start gap-2 text-destructive bg-destructive/5 rounded px-2 py-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span><span className="font-mono">{r.number}</span> — {r.error}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        <DialogFooter className="pt-2 border-t">
          {stage === "done" ? (
            <Button onClick={handleClose}>Done</Button>
          ) : stage === "preview" ? (
            <>
              <Button variant="outline" onClick={reset} disabled={pending}>Back</Button>
              <Button onClick={handleImport} disabled={pending || rowsToImport.length === 0}>
                {pending
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Importing…</>
                  : `Import ${rowsToImport.length} Proposal${rowsToImport.length !== 1 ? "s" : ""}`}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={handleClose}>Cancel</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
