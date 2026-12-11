import { type NextRequest } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

// pdfjs checks globalThis.pdfjsWorker?.WorkerMessageHandler before spawning a browser Worker.
// Setting it here makes pdfjs run inline in Node.js (fake-worker mode) without needing a URL.
// Module-level singleton so the import happens once per serverless container.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pdfjsLib: any = null;

async function getPdfjs() {
  if (pdfjsLib) return pdfjsLib;
  // Worker must be imported (and global set) BEFORE pdf.mjs is imported,
  // because pdfjs caches the worker-setup promise on first use.
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore – no .d.ts for the .mjs worker bundle
  const workerModule = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).pdfjsWorker = workerModule;
  pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return pdfjsLib;
}

function extractFields(text: string) {
  const lines = text.split(/[\n\r]+/).map(l => l.trim()).filter(Boolean);

  // Proposal number — e.g. SAR/PROP/25-26/047
  const numMatch = text.match(/\b([A-Z]{2,}\/[A-Z]{2,}\/\d{2}-\d{2}\/\d{2,})\b/);
  const proposal_number = numMatch?.[1] ?? "";

  // Date — DD/MM/YYYY (require 4-digit year to avoid matching proposal-number parts)
  const dateMatch = text.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/);
  let proposal_date = "";
  if (dateMatch) {
    proposal_date = `${dateMatch[3]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[1].padStart(2, "0")}`;
  }

  // Total amount — look near "Total" keyword, fall back to largest ₹ figure
  const totalMatches = [...text.matchAll(/(?:Total|TOTAL|Grand Total)[:\s₹Rs.]*([0-9,]+(?:\.\d{1,2})?)/gi)];
  let total_rupees = 0;
  if (totalMatches.length) {
    total_rupees = Math.max(...totalMatches.map(m => parseFloat(m[1].replace(/,/g, ""))));
  }
  if (!total_rupees) {
    const rupeeMatches = [...text.matchAll(/₹\s*([0-9,]+(?:\.\d{1,2})?)/g)];
    if (rupeeMatches.length) {
      total_rupees = Math.max(...rupeeMatches.map(m => parseFloat(m[1].replace(/,/g, ""))));
    }
  }

  // Client name — line after "To:" or inline "To: Name"
  let client_name = "";
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^(To|Client|Bill To|Billed To)\s*:?$/i.test(l) && lines[i + 1]) {
      client_name = lines[i + 1]; break;
    }
    const mm = l.match(/^(?:To|Client)\s*:\s*(.+)/i);
    if (mm) { client_name = mm[1]; break; }
  }

  // Project title — after "Project:" / "Re:" / "Subject:" etc.
  let project_title = "";
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const mm = l.match(/^(?:Project|Re|Subject|Ref|For)\s*:\s*(.+)/i);
    if (mm) { project_title = mm[1]; break; }
    if (/^(?:Project|Re|Subject|For)\s*:?\s*$/i.test(l) && lines[i + 1]) {
      project_title = lines[i + 1]; break;
    }
  }

  const statusMatch = text.match(/\b(accepted|approved|rejected|cancelled|expired|sent|draft)\b/i);
  const status = statusMatch ? statusMatch[1].toLowerCase() : "accepted";

  return { proposal_number, proposal_date, total_rupees, client_name, project_title, status };
}

const emptyFields = () => ({
  proposal_number: "", proposal_date: "", total_rupees: 0,
  client_name: "", project_title: "", status: "accepted",
});

export async function POST(req: NextRequest) {
  let profile;
  try {
    profile = await getAuthenticatedProfile();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!file || !(file instanceof Blob)) {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }

  const uint8 = new Uint8Array(await file.arrayBuffer());

  // Always upload the original PDF first — independent of text extraction
  let pdf_storage_path: string | null = null;
  try {
    const admin = createAdminClient();
    const storagePath = `${profile.company_id}/${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`;
    const { error: upErr } = await admin.storage
      .from("proposal-pdfs")
      .upload(storagePath, Buffer.from(uint8), { contentType: "application/pdf" });
    if (!upErr) pdf_storage_path = storagePath;
    else console.warn("[parse-pdf] storage upload error:", upErr);
  } catch (upErr) {
    console.warn("[parse-pdf] storage upload failed:", upErr);
  }

  // Extract text — best-effort; never returns 500 on failure
  let fields = emptyFields();
  let pages = 1;
  try {
    const pdfjs = await getPdfjs();
    const loadingTask = pdfjs.getDocument({ data: uint8 });
    const pdfDoc = await loadingTask.promise;
    pages = pdfDoc.numPages;

    let fullText = "";
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fullText += content.items.map((item: any) => item.str ?? "").join(" ") + "\n";
    }
    console.log("[parse-pdf] text length:", fullText.length);
    if (fullText.trim()) fields = extractFields(fullText);
  } catch (err) {
    // Log but don't fail — the original PDF is stored; user can fill fields manually
    console.error("[parse-pdf] text extraction error:", err);
  }

  return Response.json({ fields, pages, pdf_storage_path });
}
