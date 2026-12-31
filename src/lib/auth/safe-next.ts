/** Only same-site relative paths are allowed as post-login destinations (blocks open redirects such as //evil.com). */
export const safeNext = (n: unknown, fallback = "/dashboard") => (typeof n === "string" && /^\/(?!\/)/.test(n) ? n : fallback);
