# Sarvopaya Business Management System — Architecture

## 1. Overview

An integrated internal business management platform for Sarvopaya Private Limited.
Manages the full business lifecycle: clients → proposals → approvals → invoices → payments → reporting.

**Architecture style**: Modular monolith inside a single Next.js application.
**Users**: Internal team only (Owner, Admin, Employee, Accountant). No client portal.

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS + shadcn/ui |
| Icons | Lucide React |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth |
| Storage | Supabase Storage (logos, receipts) |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Dates | date-fns |
| PDF | @react-pdf/renderer |
| Money | Integer paise arithmetic (custom util) |
| Deployment | Vercel |

---

## 3. Application Modules

```
┌─────────────────────────────────────────────────────┐
│                   NEXT.JS APP                        │
├──────────┬──────────┬──────────┬────────────────────┤
│ Dashboard│ Clients  │ Services │ Proposals          │
├──────────┼──────────┼──────────┼────────────────────┤
│ Invoices │ Payments │ Expenses │ Reports            │
├──────────┴──────────┴──────────┴────────────────────┤
│                  Settings                            │
├─────────────────────────────────────────────────────┤
│          Server Actions / Route Handlers             │
├─────────────────────────────────────────────────────┤
│      Auth │ Permissions │ Validation │ PDF           │
├─────────────────────────────────────────────────────┤
│              Supabase (DB + Auth + Storage)           │
└─────────────────────────────────────────────────────┘
```

---

## 4. Project Structure

```
src/
  app/
    (auth)/
      login/page.tsx
      forgot-password/page.tsx
    (dashboard)/
      layout.tsx                    ← Sidebar + header shell
      dashboard/page.tsx
      clients/
        page.tsx                    ← Client list
        new/page.tsx
        [id]/page.tsx               ← Client detail
        [id]/edit/page.tsx
      services/
        page.tsx
        new/page.tsx
        [id]/edit/page.tsx
      proposals/
        page.tsx
        new/page.tsx
        [id]/page.tsx               ← Proposal detail + approval
        [id]/edit/page.tsx
      invoices/
        page.tsx
        new/page.tsx
        [id]/page.tsx
        [id]/edit/page.tsx
      payments/
        page.tsx
        new/page.tsx
        [id]/page.tsx
      expenses/
        page.tsx
        new/page.tsx
        [id]/page.tsx
        [id]/edit/page.tsx
      reports/
        page.tsx
      settings/
        page.tsx
        company/page.tsx
        documents/page.tsx
        users/page.tsx
        security/page.tsx
    api/
      ← Route handlers if needed
  components/
    ui/                             ← shadcn/ui primitives
    layout/
      sidebar.tsx
      header.tsx
      mobile-nav.tsx
    dashboard/
    clients/
    services/
    proposals/
    invoices/
    payments/
    expenses/
    reports/
    settings/
    shared/
      data-table.tsx
      empty-state.tsx
      loading-skeleton.tsx
      status-badge.tsx
      currency-display.tsx
      pdf-viewer.tsx
  lib/
    supabase/
      client.ts                     ← Browser client
      server.ts                     ← Server client
      admin.ts                      ← Service-role (server only)
      middleware.ts
    auth/
      actions.ts
      guards.ts
    permissions/
      roles.ts
      checks.ts
    calculations/
      money.ts                      ← Paise-based arithmetic
      tax.ts                        ← GST / CGST / SGST / IGST
      invoice.ts
      proposal.ts
    pdf/
      proposal-pdf.tsx
      invoice-pdf.tsx
      payment-receipt-pdf.tsx
      shared/
        pdf-styles.ts
        pdf-header.tsx
        pdf-footer.tsx
    validations/
      client.ts
      service.ts
      proposal.ts
      invoice.ts
      payment.ts
      expense.ts
      settings.ts
    sequences/
      document-number.ts            ← Atomic numbering
    utils/
      format.ts
      dates.ts
      constants.ts
  types/
    database.ts
    index.ts
  config/
    site.ts
    navigation.ts
supabase/
  migrations/
    ← Numbered SQL migration files
  seed.sql
docs/
  ARCHITECTURE.md
  DATABASE.md
  SECURITY.md
  PROJECT_STATUS.md
```

---

## 5. Key Architectural Decisions

### 5.1 Server-Side Financial Logic
All financial calculations (tax, totals, discounts, balances) run server-side in Next.js Server Actions. The browser shows previews but the server recalculates and validates before persisting.

### 5.2 Integer Paise Arithmetic
All monetary values are stored as integer paise (1 rupee = 100 paise) in the database. This avoids JavaScript floating-point errors. Conversion to rupees happens only at the display layer.

### 5.3 Atomic Document Numbering
Invoice and proposal numbers are generated by a PostgreSQL function using `SELECT ... FOR UPDATE` within a transaction. This prevents duplicate numbers under concurrent access.

### 5.4 Immutable Issued Documents
Once an invoice is issued or a proposal is sent, the document is snapshot-frozen. Subsequent edits to clients, services, or tax rates do not alter historical documents.

### 5.5 Company-Scoped Data
Every business table carries a `company_id` column. RLS policies enforce company isolation. This prepares for future multi-tenancy without requiring a schema change.

### 5.6 Mandatory Owner Approval
Proposal approval is enforced by a database constraint: only users with the `owner` role can insert an `approved` status into the `proposal_approvals` table. The server action double-checks the role before writing.

---

## 6. Data Flow: Proposal to Invoice

```
Client created
       │
       ▼
Proposal drafted (Employee / Admin)
       │
       ▼
Submitted for approval (status → pending_approval)
       │
       ▼
Owner reviews
       ├── Approve → status = approved
       ├── Reject  → status = rejected (with reason)
       └── Request Changes → status = changes_requested
              │
              ▼
         Employee revises → resubmit (new version)
              │
              ▼
         Owner approves
              │
              ▼
Proposal marked as sent (only if approved)
       │
       ▼
Client accepts → status = accepted
       │
       ▼
Convert to invoice
       │  ├── Copy line items, prices, taxes
       │  ├── Assign invoice number (atomic)
       │  └── Link back to proposal
       │
       ▼
Invoice issued → snapshot frozen
       │
       ▼
Payments recorded (partial / milestone / full)
       │
       ▼
Invoice status auto-updated (partially_paid → paid)
       │
       ▼
Financial reports reflect real payment data
```

---

## 7. Authentication Flow

1. User navigates to `/login`.
2. Supabase Auth handles email/password sign-in.
3. On success, middleware reads the session and loads the user's `profile` (which contains `role` and `company_id`).
4. The dashboard layout fetches the profile and gates navigation items by role.
5. Every Server Action checks the user's role before executing.
6. RLS policies on every table enforce company-scoped access.

The first Owner account is provisioned via a secure setup flow or Supabase seed. Subsequent users are invited by the Owner through Settings → User Management.

---

## 8. PDF Generation

PDFs are generated server-side using `@react-pdf/renderer`. Each document type (proposal, invoice, payment receipt) has a dedicated React component that renders to PDF.

Brand identity (logo, colours, fonts) is pulled from company settings so PDFs stay consistent with the application UI.

Professional features:
- Proper page breaks (no split tables).
- Consistent headers/footers with page numbers.
- Pricing tables with correct alignment.
- GST breakdowns where applicable.
- Authorized signatory section.
