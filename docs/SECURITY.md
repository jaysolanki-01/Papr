# Sarvopaya Business Management System — Security Design

## 1. Authentication

- **Provider**: Supabase Auth (email/password).
- **Session management**: Supabase handles JWT tokens and refresh.
- **Middleware**: Next.js middleware checks auth on every request to `/(dashboard)` routes.
- **No client portal**: Only internal team members have accounts.

### Owner Provisioning
The first Owner account is created during initial setup:
1. Run the seed script or use Supabase dashboard to create the first auth user.
2. A database trigger or seed inserts the corresponding `profiles` row with `role = 'owner'`.
3. All subsequent users are invited by the Owner through Settings → User Management.

---

## 2. Role-Based Access Control

### 2.1 Permission Matrix

| Action | Owner | Admin | Employee | Accountant |
|--------|:-----:|:-----:|:--------:|:----------:|
| **Dashboard — full overview** | Yes | Yes | Partial | Financial |
| **Clients — create** | Yes | Yes | Yes | No |
| **Clients — edit** | Yes | Yes | Assigned | No |
| **Clients — archive** | Yes | Yes | No | No |
| **Clients — view all** | Yes | Yes | Assigned | Read-only |
| **Services — manage** | Yes | Yes | No | No |
| **Services — view** | Yes | Yes | Yes | Yes |
| **Proposals — create** | Yes | Yes | Yes | No |
| **Proposals — edit draft** | Yes | Yes | Own | No |
| **Proposals — submit for approval** | Yes | Yes | Yes | No |
| **Proposals — approve/reject** | **Yes** | No | No | No |
| **Proposals — mark as sent** | Yes | Yes | No | No |
| **Proposals — view all** | Yes | Yes | Own + assigned | No |
| **Invoices — create** | Yes | Yes | No | Yes |
| **Invoices — edit draft** | Yes | Yes | No | Yes |
| **Invoices — issue** | Yes | Yes | No | Yes |
| **Invoices — cancel** | Yes | No | No | No |
| **Invoices — view** | Yes | Yes | No | Yes |
| **Payments — record** | Yes | No | No | Yes |
| **Payments — view** | Yes | Yes | No | Yes |
| **Expenses — manage** | Yes | No | No | Yes |
| **Expenses — view** | Yes | Yes | No | Yes |
| **Reports — full** | Yes | Yes | No | Yes |
| **Reports — limited** | — | — | Own metrics | — |
| **Settings — company** | Yes | No | No | No |
| **Settings — documents** | Yes | No | No | No |
| **Settings — users** | Yes | No | No | No |
| **Settings — view** | Yes | Partial | No | No |

### 2.2 Enforcement Layers

1. **UI layer**: Navigation items and buttons are hidden based on role. This is a convenience, not a security boundary.
2. **Server Action layer**: Every Server Action begins with a role check. If the user lacks permission, it throws an unauthorized error.
3. **Database (RLS) layer**: Supabase RLS policies ensure a user cannot read or write data outside their company or above their role, even if the server action is bypassed.

---

## 3. Row Level Security Policies

### General Pattern

```sql
-- Enable RLS
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

-- Users can only see their own company's data
CREATE POLICY "Company isolation" ON clients
  FOR ALL
  USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

-- Additional role restrictions per table
CREATE POLICY "Employees see assigned clients" ON clients
  FOR SELECT
  USING (
    company_id = (SELECT company_id FROM profiles WHERE id = auth.uid())
    AND (
      (SELECT role FROM profiles WHERE id = auth.uid()) IN ('owner', 'admin')
      OR assigned_to = auth.uid()
      OR created_by = auth.uid()
    )
  );
```

### Critical Policies

- **proposal_approvals**: Only `owner` role can INSERT with action = 'approved'.
- **profiles**: Users cannot UPDATE their own `role` column.
- **company_settings**: Only `owner` role can UPDATE.
- **invoices**: Cannot UPDATE rows where status = 'issued' (except status transitions via specific functions).

---

## 4. Proposal Approval Security

The mandatory owner approval is enforced at three levels:

1. **UI**: Only the Owner sees the Approve/Reject buttons.
2. **Server Action**: `approveProposal()` checks `profile.role === 'owner'` before proceeding.
3. **Database**: RLS policy on `proposal_approvals` restricts `approved` action to owner role.

Material edits after approval:
- Server Action detects if the edit changes pricing, scope, or items.
- If material, status reverts to `draft` and the previous approval is invalidated.
- A new version is created in `proposal_versions`.
- The proposal must go through approval again.

---

## 5. Financial Data Integrity

- All monetary calculations are recalculated server-side before persisting.
- Browser-submitted totals are ignored; only line items are trusted.
- Invoice numbers are assigned atomically via a PostgreSQL function.
- Issued invoices are immutable (snapshot fields prevent retroactive changes).
- Payment recording checks that `payment_amount + existing_payments <= invoice_total` server-side.
- Overpayment is rejected unless a documented adjustment flow is followed.

---

## 6. Secret Management

| Secret | Storage | Access |
|--------|---------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | .env.local / Vercel env | Browser (safe) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | .env.local / Vercel env | Browser (safe, RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | .env.local / Vercel env | Server only |
| Database password | Supabase dashboard | Never in code |

- `.env.local` is in `.gitignore`.
- Service-role key is never imported in client components.
- Server Actions use the service-role client only when RLS bypass is explicitly needed (e.g., admin user creation).

---

## 7. Input Validation

All user input is validated with Zod schemas:
- Client-side: for immediate feedback.
- Server-side: in every Server Action before database writes.

Validation covers:
- Required fields.
- Email format.
- Phone format.
- GSTIN format (15-character alphanumeric pattern).
- Monetary amounts (positive integers).
- Date ranges.
- Status transitions (valid state machine).
- File uploads (type, size limits).

---

## 8. Audit Trail

The `activity_logs` table records:
- Who performed the action.
- What action was taken.
- Which entity was affected.
- When it happened.
- Additional metadata (old/new values for critical fields).

Logged actions include:
- Proposal status changes.
- Invoice issuance and cancellation.
- Payment recording.
- User role changes.
- Company settings modifications.
- Client creation/archival.

---

## 9. File Upload Security

- Uploads go to Supabase Storage.
- File types are validated (images, PDFs only for receipts).
- File size is capped (e.g., 5 MB).
- Files are stored in company-scoped buckets/paths.
- Signed URLs are used for access; no public buckets for sensitive documents.
