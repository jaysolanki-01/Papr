/**
 * Where someone may be sent after signing in. Always a path inside the app (never a full URL), so it cannot be used
 * as an open redirect. The destination is built by the caller as APP_URL + this path.
 *
 * KEEP IN SYNC with the copy in the app repository (src/lib/auth/safe-path.ts).
 */
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;
const AUTH_ROUTES = /^\/(login|signup|verify-email|forgot-password|reset-password|auth)(\/|$)/;

export const MAX_NEXT_LENGTH = 512;

export function safeAppPath(input: unknown, fallback = "/dashboard"): string {
  if (typeof input !== "string" || input.length === 0 || input.length > MAX_NEXT_LENGTH) return fallback;
  // one leading slash only: "//host", "/\host" and "http://host" are all refused
  if (!/^\/(?![/\\])/.test(input) || CONTROL_OR_BACKSLASH.test(input)) return fallback;
  let decoded: string;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    return fallback;
  }
  if (/^\/[/\\]/.test(decoded) || CONTROL_OR_BACKSLASH.test(decoded)) return fallback;
  // Sign-in pages are never a destination: that would bounce people back and forth
  if (AUTH_ROUTES.test(input.split(/[?#]/)[0])) return fallback;
  return input;
}
