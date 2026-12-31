import nodemailer from "nodemailer";

export function createPlatformTransporter() {
  const host = process.env.PLATFORM_SMTP_HOST ?? "smtp.hostinger.com";
  const port = parseInt(process.env.PLATFORM_SMTP_PORT ?? "465", 10);
  const user = process.env.PLATFORM_SMTP_USER ?? "sam@paprnow.in";
  const pass = process.env.PLATFORM_SMTP_PASS;

  if (!pass) {
    throw new Error("PLATFORM_SMTP_PASS env var is not set");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export function platformFrom(): string {
  return process.env.PLATFORM_EMAIL_FROM ?? "Sam from Papr <sam@paprnow.in>";
}
