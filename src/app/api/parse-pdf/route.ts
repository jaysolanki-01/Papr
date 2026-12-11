import { type NextRequest } from "next/server";
import { inflateRawSync, inflateSync } from "zlib";
import { getAuthenticatedProfile } from "@/lib/auth/guard";

// Minimal pure-Node.js PDF text extractor — no external deps, works in any serverless env.
// Handles FlateDecode-compressed content streams (what @react-pdf/renderer produces).
function extractPdfText(buf: Buffer): string {
  const binary = buf.toString("binary");
  const parts: string[] = [];

  // Find stream...endstream blocks
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;

  while ((m = streamRe.exec(binary)) !== null) {
    const raw = Buffer.from(m[1], "binary");
    let content = "";

    // Try FlateDecode (zlib), then raw inflate, then treat as plain text
    try { content = inflateSync(raw).toString("latin1"); } catch {
      try { content = inflateRawSync(raw).toString("latin1"); } catch {
        content = m[1];
      }
    }

    // Extract text from BT ... ET blocks
    const btEtRe = /BT([\s\S]*?)ET/g;
    let bt: RegExpExecArray | null;
    while ((bt = btEtRe.exec(content)) !== null) {
      const block = bt[1];

      // (string) Tj  or  (string) '  or  (string) "
      const tjRe = /\(([^)]*)\)\s*(?:Tj|'|")/g;
      let tj: RegExpExecArray | null;
      while ((tj = tjRe.exec(block)) !== null) parts.push(decodePdfString(tj[1]));

      // [(string -kern string ...)] TJ
      const tjArrRe = /\[([^\]]*)\]\s*TJ/g;
      let tjArr: RegExpExecArray | null;
      while ((tjArr = tjArrRe.exec(block)) !== null) {
        const strRe = /\(([^)]*)\)/g;
        let s: RegExpExecArray | null;
        while ((s = strRe.exec(tjArr[1])) !== null) parts.push(decodePdfString(s[1]));
      }
    }
  }

  return parts.join(" ");
}

// Decode PDF string escape sequences and common ligatures
function decodePdfString(s: string): string {
  return s
    .replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t")
    .replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)))
    .replace(/\\\\/g, "\\").replace(/\\([()\\])/g, "$1")
    // common ligatures produced by PDF fonts
    .replace(/ﬀ/g, "ff").replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl")
    .replace(/ﬃ/g, "ffi").replace(/ﬄ/g, "ffl");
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

    const buf = Buffer.from(await file.arrayBuffer());
    const text = extractPdfText(buf);
    const fields = extractFields(text);

    return Response.json({ fields, pages: 1 });
  } catch (err) {
    console.error("[parse-pdf]", err);
    return Response.json({ error: "Could not parse PDF" }, { status: 500 });
  }
}
