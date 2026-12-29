import { it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { buildPreviews } from "./previews";

// Writes every preview to a folder for review. Does nothing unless PREVIEW_DIR is set.
it.skipIf(!process.env.PREVIEW_DIR)("writes the email previews to PREVIEW_DIR", () => {
  const dir = process.env.PREVIEW_DIR!;
  mkdirSync(dir, { recursive: true });
  const rows = buildPreviews(new Date("2026-12-30T04:00:00Z"));
  for (const r of rows) {
    const base = `${r.persona.id}__${r.template}`;
    writeFileSync(`${dir}/${base}.html`, r.email.html.replace(/https:\/\/app\.paprnow\.in\/email-logo\.png/g, "file:///home/user/papr/public/email-logo.png"));
    writeFileSync(`${dir}/${base}.txt`, `Subject: ${r.email.subject}\n\n${r.email.text}`);
  }
  writeFileSync(`${dir}/index.json`, JSON.stringify(rows.map((r) => ({ persona: r.persona.id, template: r.template, subject: r.email.subject, sent: r.sent })), null, 2));
});
