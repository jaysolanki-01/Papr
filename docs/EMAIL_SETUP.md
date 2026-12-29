# Customer emails: setup and operations

Papr's own emails (welcome, trial reminders, security notices) are sent as **Sam from Papr <sam@paprnow.in>**, reply-to **support@paprnow.in**.
They never use a customer's own SMTP settings. Nothing is sent until you switch it on.

## What is built (Phase A)

| Email | When | Stops when |
|---|---|---|
| Welcome | Right after the workspace is created (and a daily catch-up for 3 days) | after sending once |
| Getting started | Trial day 2, only if the company has no invoice | an invoice exists, the owner unsubscribes, or the company pays |
| Trial ending | Trial day 5 (2 days before the end date) | the company pays |
| Trial ended | Trial day 8 | the company pays |
| Password changed | When the password is changed in Settings | always sent |
| Verify email, password reset | Sent by Supabase Auth, using the templates in `docs/email/supabase/` | n/a |

Not built yet (Phase B, needs plan checkout): payment received with GST invoice, payment failed, renewal reminder, plan expired, team invite links, new-device login.

## 1. Vercel environment variables (app project, Production)

| Name | Value |
|---|---|
| `PAPR_SMTP_HOST` | `smtp.hostinger.com` |
| `PAPR_SMTP_PORT` | `465` |
| `PAPR_SMTP_USER` | `sam@paprnow.in` (the full address) |
| `PAPR_SMTP_PASS` | that mailbox's password. Mark it **Sensitive**. |
| `LIFECYCLE_EMAILS_ENABLED` | leave **unset** until you have reviewed the previews. Then `true`. |
| `LIFECYCLE_EMAILS_ONLY_TO` | optional safety net: comma-separated addresses. While set, only these can receive a lifecycle email. Remove it to go live for everyone. |
| `EMAIL_TEST_ALLOWLIST` | addresses allowed to receive test emails, comma-separated |
| `CRON_SECRET` | already set |

Optional: `PAPR_MAIL_FROM_EMAIL`, `PAPR_MAIL_FROM_NAME`, `PAPR_MAIL_REPLY_TO` (defaults are sam@paprnow.in, "Sam from Papr", support@paprnow.in).

## 2. Database

Run `supabase/migrations/00029_customer_emails.sql` (two new tables, nothing existing changes). Review it first.

## 3. Supabase Auth emails (verify, reset)

1. Authentication, then SMTP Settings: same host, port, username and password as above, sender `sam@paprnow.in`, sender name `Sam from Papr`.
2. Authentication, then Email Templates:
   - **Confirm signup**: paste `docs/email/supabase/confirm-signup.html`. Subject: `{{ if .Data.first_name }}{{ .Data.first_name }}, c{{ else }}C{{ end }}onfirm your email for Papr`
   - **Reset password**: paste `docs/email/supabase/reset-password.html`. Subject: `Reset your Papr password`
3. Leave Supabase's own "password changed" notification **off**. The app already sends its own, and both would send two emails.
4. The links expire after 1 hour (Authentication, then Sign In / Providers, then Email OTP expiry). The templates say 1 hour; change both together.

The website's signup (www.paprnow.in) must also send `first_name` in the sign-up data for the greeting; without it the email says "Hi there,".

## 4. SPF, DKIM, DMARC for paprnow.in

State checked on 30 Dec 2026: **SPF is set** (`v=spf1 include:_spf.mail.hostinger.com ~all`), **DKIM is set** (the three `hostingermail-a/b/c._domainkey` CNAMEs exist) and **DMARC exists but is minimal** (`v=DMARC1; p=none`, no report address). The only change worth making is to add a report address to DMARC, shown below.

These are DNS records at wherever paprnow.in's DNS is managed (usually Hostinger, hPanel, Domains, DNS / Nameservers).

- **SPF** (one TXT record on `paprnow.in`; there must be only one SPF record): `v=spf1 include:_spf.mail.hostinger.com ~all`. If a record already exists, add the include to it rather than creating a second one.
- **DKIM**: in hPanel open Emails, then Email Accounts or Domain settings for paprnow.in, and look for DKIM. Hostinger shows the exact record names and values (CNAME records named `hostingermail-a._domainkey`, `hostingermail-b._domainkey` and `hostingermail-c._domainkey`). Copy them exactly into DNS.
- **DMARC** (TXT record on `_dmarc.paprnow.in`). Start gently: `v=DMARC1; p=none; rua=mailto:support@paprnow.in`. After a week or two of clean reports, move to `p=quarantine`, later `p=reject`.

How to check:
1. Send a test email (below) to a Gmail address, open it, then More, then **Show original**. It should show `SPF: PASS`, `DKIM: PASS` and `DMARC: PASS`.
2. Or send to the address shown at mail-tester.com for a score and a list of problems.
3. DNS changes can take up to a few hours to show.

## 5. Preview and test

- Previews of every email for four made-up people (new user, active trial, paid user, missing names), written to a folder you choose:
  `PREVIEW_DIR=/some/folder npx vitest run src/lib/mail/write-previews.test.ts`
- Send one sample to an allowed address:

```bash
curl -X POST https://app.paprnow.in/api/internal/test-email \
  -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"to":"you@example.com","template":"welcome","persona":"new"}'
```
Templates: `welcome`, `getting_started`, `trial_ending`, `trial_ended`, `password_changed`. Personas: `new`, `active`, `paid`, `noname`. Subjects are prefixed `[TEST]`. The sample people are made up, never real customers.

## 6. Going live

1. Run the migration, set the Vercel variables, redeploy.
2. Dry run: `curl -H "Authorization: Bearer $CRON_SECRET" "https://app.paprnow.in/api/cron/lifecycle-emails?dry=1"` shows what would be sent, and writes nothing.
3. Set `LIFECYCLE_EMAILS_ONLY_TO` to your own address, set `LIFECYCLE_EMAILS_ENABLED=true`, and check one real email end to end.
4. Remove `LIFECYCLE_EMAILS_ONLY_TO` to go live.

The daily job runs at 03:30 UTC (09:00 India time). Each email is recorded in `email_events` (type, time, status, attempts, short error). Failed emails are retried on later runs, at most 3 attempts. Passwords and links are never logged.
