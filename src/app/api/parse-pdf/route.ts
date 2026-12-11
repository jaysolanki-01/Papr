import { type NextRequest } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";

function extractFields(text: string) {
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);

  // Proposal number — e.g. SAR/PROP/25-26/047
  const numMatch = text.match(/\b([A-Z]{2,}\/[A-Z]{2,}\/\d{2}-\d{2}\/\d{2,})\b/);
  const proposal_number = numMatch?.[1] ?? "";

  // Date — DD/MM/YYYY only (require 4-digit year to avoid matching proposal number parts like 25-26/047)
  const dateMatch = text.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/);
  let proposal_date = "";
  if (dateMatch) {
    proposal_date = `${dateMatch[3]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[1].padStart(2, "0")}`;
  }

  // Total amount — look for the last/largest ₹ figure or "Total" followed by a number
  const totalMatches = [...text.matchAll(/(?:Total|TOTAL|Grand Total)[:\s₹Rs.]*([0-9,]+(?:\.\d{1,2})?)/gi)];
  let total_rupees = 0;
  if (totalMatches.length) {
    const vals = totalMatches.map(m => parseFloat(m[1].replace(/,/g, "")));
    total_rupees = Math.max(...vals);
  }
  if (!total_rupees) {
    // fall back: largest standalone ₹ amount in the doc
    const rupeeMatches = [...text.matchAll(/₹\s*([0-9,]+(?:\.\d{1,2})?)/g)];
    if (rupeeMatches.length) {
      const vals = rupeeMatches.map(m => parseFloat(m[1].replace(/,/g, "")));
      total_rupees = Math.max(...vals);
    }
  }

  // Client name — look for line after "To:" or "Client:"
  let client_name = "";
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^(To|Client|Bill To|Billed To)\s*:?$/i.test(l) && lines[i + 1]) {
      client_name = lines[i + 1];
      break;
    }
    const m = l.match(/^(?:To|Client)\s*:\s*(.+)/i);
    if (m) { client_name = m[1]; break; }
  }

  // Project title — look for line after "Project:" / "Re:" / "Subject:" or a prominent heading
  let project_title = "";
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = l.match(/^(?:Project|Re|Subject|Ref|For)\s*:\s*(.+)/i);
    if (m) { project_title = m[1]; break; }
    if (/^(?:Project|Re|Subject|For)\s*:?\s*$/i.test(l) && lines[i + 1]) {
      project_title = lines[i + 1];
      break;
    }
  }

  // Status — default accepted for existing completed proposals
  const statusMatch = text.match(/\b(accepted|approved|rejected|cancelled|expired|sent|draft)\b/i);
  const status = statusMatch ? statusMatch[1].toLowerCase() : "accepted";

  return { proposal_number, proposal_date, total_rupees, client_name, project_title, status };
}

export async function POST(req: NextRequest) {
  try {
    await getAuthenticatedProfile();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof Blob)) {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    const uint8 = new Uint8Array(await file.arrayBuffer());

    // Use pdfjs-dist legacy build directly in Node.js
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfjsLib: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
    // Resolve the worker to an absolute file URL so pdfjs can import it without a browser
    pdfjsLib.GlobalWorkerOptions.workerSrc = import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");

    const loadingTask = pdfjsLib.getDocument({ data: uint8 });
    const pdfDoc = await loadingTask.promise;
    let fullText = "";
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fullText += content.items.map((item: any) => item.str ?? "").join(" ") + "\n";
    }

    const fields = extractFields(fullText);
    return Response.json({ fields, pages: pdfDoc.numPages });
  } catch (err) {
    console.error("[parse-pdf]", err);
    return Response.json({ error: "Could not parse PDF" }, { status: 500 });
  }
}
