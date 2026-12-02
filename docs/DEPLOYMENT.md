# Deployment Guide — Sarvopaya Business Management System

## Prerequisites

1. **Supabase Project** — with the three migrations applied:
   - `00001_schema.sql` — 15 tables, indexes, `generate_document_number` function
   - `00002_rls_policies.sql` — Row Level Security on all business tables
   - `00003_auth_trigger.sql` — Auth trigger for profile creation on signup

2. **Environment Variables** (set in Vercel / hosting platform):
   ```
   NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
   ```

3. **Logo Files** — place in `public/`:
   - `logo-full.png` — full logo for sidebar expanded state
   - `logo-icon.png` — icon logo for sidebar collapsed state

## Deployment Steps

### Vercel (Recommended)

1. Push code to GitHub
2. Connect repository in Vercel dashboard
3. Set environment variables in Vercel project settings
4. Framework preset: Next.js (auto-detected)
5. Deploy

### First-Time Setup

After deployment, visit `/setup` to:
1. Create the company (Sarvopaya Private Limited)
2. Create the owner account
3. Set initial passwords

The setup page is one-time only — it blocks if a company already exists.

### Post-Setup Configuration

1. **Company Settings** (`/settings/company`) — Add GSTIN, PAN, address, banking details
2. **Document Settings** (`/settings/documents`) — Verify invoice/proposal prefixes (SPL, SAR/PROP)
3. **User Management** (`/settings/users`) — Invite team members with appropriate roles

## Security Checklist

- [ ] Supabase RLS policies are enabled on all 15 tables
- [ ] Service-role key is set only as a server environment variable
- [ ] `NEXT_PUBLIC_` prefix only on anon key and URL (safe for browser)
- [ ] All server actions verify authentication before any data access
- [ ] Owner-only actions (approve/reject proposals, cancel) check role server-side
- [ ] Financial calculations (line items, totals, tax) are recalculated server-side
- [ ] Atomic document numbering via PostgreSQL function (no race conditions)
- [ ] Company_id scoping on all queries prevents cross-tenant data access
- [ ] No secrets in `.env.local.example` or committed files
- [ ] Middleware refreshes auth tokens on every request

## Architecture Notes

- **Framework**: Next.js 16.4.6, React 19.3.0, TypeScript
- **Styling**: Tailwind CSS v4.3.3, shadcn/ui v4 (Nova style)
- **Database**: Supabase PostgreSQL with RLS
- **Auth**: Cookie-based SSR via `@supabase/ssr`
- **Money**: Integer paise arithmetic (1 rupee = 100 paise), stored as bigint
- **Financial Year**: April 1 – March 31
- **Roles**: Owner, Admin, Employee, Accountant (27 permissions)
