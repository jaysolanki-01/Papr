/** Throwaway mailbox providers. Registration is refused for these; trial claims are also enforced in the database. */
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "getnada.com", "sharklasers.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com",
  "mintemail.com", "mailnesia.com", "mohmal.com", "emailondeck.com", "tempr.email", "moakt.com", "spamgourmet.com", "burnermail.io",
]);

export const isDisposableEmail = (email: string) => DISPOSABLE_EMAIL_DOMAINS.has(email.split("@")[1]?.toLowerCase() ?? "");
