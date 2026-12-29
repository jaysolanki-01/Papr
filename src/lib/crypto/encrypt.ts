import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const ALGO = "aes-256-gcm" as const;
const PREFIX = "enc:";

function key(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) throw new Error("ENCRYPTION_KEY env var is not set");
  const buf = Buffer.from(raw, "hex");
  if (buf.length !== 32)
    throw new Error("ENCRYPTION_KEY must be 32 bytes (64 hex chars)");
  return buf;
}

/**
 * Encrypt a plaintext string with AES-256-GCM.
 * Returns `enc:<ivHex>:<authTagHex>:<ciphertextHex>`.
 */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(12); // 96-bit IV — recommended for GCM
  const cipher = createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + iv.toString("hex") + ":" + tag.toString("hex") + ":" + enc.toString("hex");
}

/**
 * Decrypt a value produced by `encrypt()`.
 * Values that do not start with `enc:` are returned as-is so that
 * plain-text entries stored before this change continue to work until
 * they are re-saved through the settings UI.
 */
export function decrypt(value: string): string {
  if (!value.startsWith(PREFIX)) return value; // legacy plain-text pass-through

  const parts = value.slice(PREFIX.length).split(":");
  if (parts.length !== 3) throw new Error("Encrypted value has unexpected format");

  const [ivHex, tagHex, encHex] = parts;
  const decipher = createDecipheriv(
    ALGO,
    key(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(encHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}
