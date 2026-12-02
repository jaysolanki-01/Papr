# Sarvopaya Business Management System — Project Status

## Current Phase: Phase 10 — Testing and Deployment (Complete)

**Last updated**: 2026-12-02

---

## Phase Checklist

| Phase | Description | Status |
|-------|-------------|--------|
| **Phase 0** | Project Audit and Planning | Complete |
| **Phase 1** | Foundation (Next.js, Tailwind, shadcn/ui, Supabase, layout) | Complete |
| **Phase 2** | Authentication and Permissions | Complete |
| **Phase 3** | Dashboard and Navigation | Complete |
| **Phase 4** | Client Management | Complete |
| **Phase 5** | Service Catalogue | **Complete** |
| **Phase 6** | Proposal Management | **Complete** |
| **Phase 7** | Invoice Management | **Complete** |
| **Phase 8** | Payment Management | **Complete** |
| **Phase 9** | Expenses and Reports | **Complete** |
| **Phase 10** | Testing and Deployment | **Complete** |

---

## Phase 0 Deliverables

| Deliverable | Status |
|-------------|--------|
| Project directory inspection | Done |
| Logo analysis and colour extraction | Done |
| Design system (colour tokens) | Done |
| Database architecture (15 tables) | Done |
| Permission matrix (4 roles) | Done |
| Proposal approval workflow | Done |
| Invoice numbering architecture | Done |
| GST / non-GST invoice design | Done |
| Security strategy | Done |
| Development roadmap | Done |

---

## Findings

### Project State
- Repository: `jaysolanki-01/Papr` (GitHub)
- Current state: Empty repository (only `.git` directory)
- No existing Next.js project, dependencies, or code
- A fresh Next.js project must be created in Phase 1

### Missing Information (To Be Provided by Owner)
1. **GSTIN** — Required for GST invoices. Will be entered through Settings.
2. **Bank details** — Account number, IFSC, branch. Will be entered through Settings.
3. **Authorized signatory** — Name and title for documents.
4. **Supabase project credentials** — URL, anon key, service-role key.
5. **Logo files** — High-resolution PNG/SVG for PDF documents and app UI.

### Known Decisions
- Invoice prefix: SPL (configurable in settings)
- Proposal prefix: SAR/PROP (configurable in settings)
- Financial year: April 1 – March 31
- First financial year: 2026-27
- CIN: U73100GJ2026PTC185571

---

## Phase 1 Deliverables

| Deliverable | Status |
|-------------|--------|
| Next.js 16.4.6 project with TypeScript | Done |
| Tailwind v4 + shadcn/ui v4 (21 components) | Done |
| Sarvopaya brand design tokens (oklch) | Done |
| Supabase client/server/admin configuration | Done |
| Auth middleware with cookie-based SSR | Done |
| Dashboard layout shell (sidebar, header, mobile nav) | Done |
| 29 placeholder route pages for all modules | Done |
| 15-table PostgreSQL schema migration | Done |
| Row Level Security policies (all tables) | Done |
| Atomic document number generator function | Done |
| Core utilities (money, dates, permissions, constants) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 2 Deliverables

| Deliverable | Status |
|-------------|--------|
| Auth guard utilities (requirePermission, requireRole) | Done |
| One-time /setup page (create company + owner) | Done |
| Auth callback route for email verification | Done |
| Server action: sign out | Done |
| Server actions: company settings CRUD | Done |
| Server actions: user management (invite, role, deactivate) | Done |
| Server actions: profile update + password change | Done |
| Company Settings page (details, banking, documents tabs) | Done |
| User Management page (invite, list, deactivate) | Done |
| Profile page (edit info, change password) | Done |
| Settings index with role-filtered nav cards | Done |
| Auth trigger migration (00003) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 3 Deliverables

| Deliverable | Status |
|-------------|--------|
| Dashboard server actions (stats, recent proposals, invoices, activity) | Done |
| Dashboard page with live data from Supabase | Done |
| Personalized greeting with user name | Done |
| Quick action buttons (New Client, New Proposal) | Done |
| 4 stat cards (clients, proposals, pending, accepted) | Done |
| 4 financial stat cards (role-gated: invoiced, payments, outstanding, overdue) | Done |
| Recent proposals list with status badges and formatted currency | Done |
| Recent invoices list with status badges | Done |
| Empty states with CTA buttons | Done |
| Role-based visibility (financial stats hidden from non-permitted roles) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 4 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, create, update, archive clients | Done |
| Server actions: client stats (proposals, invoices, financials) | Done |
| Clients list page with search, type filter, archive toggle | Done |
| Client card grid with contact info, type badge, action menu | Done |
| New client page with full form (basic info, contact, address, notes) | Done |
| Client detail page with stats, contact info, address, notes | Done |
| Edit client page with pre-filled form | Done |
| Auto state_code fill on state dropdown selection | Done |
| Role-based access (create, edit, archive permissions) | Done |
| Financial stats on detail page gated by role | Done |
| Empty states with contextual CTAs | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 5 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, create, update, toggle active | Done |
| Rate parsing (rupees to paise conversion, server-side) | Done |
| Services list page with search, category filter, active/inactive toggle | Done |
| Services table with name, category, billing unit, rate, tax columns | Done |
| New service page with form (details + pricing cards) | Done |
| Edit service page with pre-filled form | Done |
| SERVICE_CATEGORIES and BILLING_UNITS from constants | Done |
| COMMON_TAX_RATES dropdown (0%, 5%, 12%, 18%, 28%) | Done |
| HSN/SAC code field for GST compliance | Done |
| Role-based access (services:manage, services:view) | Done |
| Activate/deactivate services from action menu | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 6 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, create, update proposals | Done |
| Server actions: submit, approve, reject, request changes | Done |
| Server actions: mark sent, mark accepted, cancel | Done |
| Server-side financial recalculation (paise arithmetic) | Done |
| Owner-only approval workflow (non-negotiable) | Done |
| Atomic proposal numbering via generate_document_number RPC | Done |
| Proposal list page with search, status filter, status badges | Done |
| New proposal page with dynamic line items form | Done |
| Service dropdown auto-fill (name, unit, rate, tax, HSN/SAC) | Done |
| Per-item: quantity, unit, rate, discount %, tax %, optional flag | Done |
| Live subtotal/discount/tax/grand total calculation | Done |
| Discount type (percentage/fixed) with discount value | Done |
| Additional details: scope, deliverables, timeline, payment terms, T&C, notes | Done |
| Proposal detail page with line items table and financial summary | Done |
| Changes requested / rejection reason display cards | Done |
| Edit proposal page (draft/changes_requested only) | Done |
| Approval workflow action buttons (submit, approve, reject, request changes) | Done |
| Mark as Sent / Mark as Accepted status transitions | Done |
| Cancel Proposal (owner only) | Done |
| Role-based access throughout (create, edit, submit, approve, mark_sent) | Done |
| Sidebar logo integration (Image component for full/icon logos) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 7 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, create, update invoices | Done |
| Server actions: issue invoice (atomic numbering via RPC) | Done |
| Server actions: cancel invoice (with reason, payment guard) | Done |
| Server-side financial recalculation (paise arithmetic) | Done |
| GST support: CGST/SGST split (intrastate) vs IGST (interstate) | Done |
| Client snapshot on invoice (name, address, GSTIN frozen at creation) | Done |
| Supplier GSTIN fetched from company settings | Done |
| Place of supply with Indian state dropdown | Done |
| Invoice types: standard, advance, partial, final | Done |
| Invoice list page with search, status filter, outstanding amounts | Done |
| New invoice page with dynamic line items form | Done |
| Per-item: description, HSN/SAC, quantity, unit, rate, discount %, tax % | Done |
| Live subtotal/discount/tax/grand total calculation | Done |
| Invoice detail page with line items table, GST breakdown, payment status | Done |
| Billing address snapshot and GST details cards | Done |
| Edit invoice page (draft only) | Done |
| Issue/Cancel action buttons with permission checks | Done |
| Cancel invoice dialog with reason and payment guard | Done |
| Amount paid and outstanding tracking fields | Done |
| Role-based access (create, edit_draft, issue, cancel, view) | Done |
| Accepted proposals helper for future "invoice from proposal" flow | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 8 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, record, delete payments | Done |
| Server actions: get payable invoices (issued/partially_paid/overdue) | Done |
| Server actions: get payments for specific invoice | Done |
| Payment records invoice balance (amount_paid, outstanding) on invoice | Done |
| Invoice status auto-transition: issued → partially_paid → paid | Done |
| Delete payment reverses invoice balance and status | Done |
| Overpayment guard (amount cannot exceed outstanding) | Done |
| Payment methods: UPI, bank transfer, cash, cheque, other | Done |
| Transaction ID and bank reference tracking | Done |
| Payment list page with search, method filter | Done |
| Record payment page with invoice selector and outstanding display | Done |
| "Pay full outstanding" quick-fill button | Done |
| Payment detail page with amount, method, references, invoice link | Done |
| Delete payment with confirmation dialog and balance reversal | Done |
| Role-based access (payments:record, payments:view) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 9 Deliverables

| Deliverable | Status |
|-------------|--------|
| Server actions: list, get, create, update expenses | Done |
| Server actions: archive/unarchive expense toggle | Done |
| Server actions: financial report aggregation with date range | Done |
| Expense categories from EXPENSE_CATEGORIES constant | Done |
| FormData pattern for simple expense CRUD | Done |
| Rupees-to-paise conversion on server | Done |
| GST amount tracking for input tax credit (ITC) | Done |
| Expenses list page with search, category filter, running total | Done |
| New expense page with form (details, amount, notes) | Done |
| Expense detail page with amount, category, vendor, payment method | Done |
| Edit expense page with pre-filled form | Done |
| Archive/restore expense button on detail page | Done |
| Financial reports page with date range picker | Done |
| Revenue breakdown: invoiced, collected, outstanding, overdue | Done |
| Expenses by category with count and totals | Done |
| Proposals summary by status with values | Done |
| Payments summary by method with counts | Done |
| Net income calculation (revenue minus expenses) | Done |
| GST claimable (ITC) total in report | Done |
| Default date range: current financial year to today | Done |
| Reports page requires reports:full permission | Done |
| Role-based access (expenses:manage, expenses:view, reports:full) | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes | Done |

---

## Phase 10 Deliverables

| Deliverable | Status |
|-------------|--------|
| Security audit: all 42 server actions have auth guards | Done |
| Security audit: service-role key used only in server-side admin.ts | Done |
| Security audit: .env.local excluded from git, only example tracked | Done |
| Security audit: middleware refreshes auth on every request | Done |
| Security audit: all dynamic pages use connection() + instant = false | Done |
| Placeholder removal: Document Settings page built with prefix/terms/signatory form | Done |
| Placeholder removal: Security page built with user overview and security actions | Done |
| Zero "Coming in Phase" placeholders remaining | Done |
| Document Settings form reuses existing updateCompanySettings action | Done |
| Security overview: active users, roles in use, account info | Done |
| Security policies card documenting RLS, server-side calculations, role checks | Done |
| Production deployment guide (docs/DEPLOYMENT.md) | Done |
| Deployment checklist: environment variables, Supabase migrations, Vercel setup | Done |
| Security checklist: RLS, auth guards, paise arithmetic, atomic numbering | Done |
| TypeScript compiles with zero errors | Done |
| Production build passes (30+ routes, all dynamic) | Done |

---

## All Phases Complete

The Sarvopaya Business Management System is feature-complete across all 10 phases.
To deploy, follow the instructions in `docs/DEPLOYMENT.md`.
