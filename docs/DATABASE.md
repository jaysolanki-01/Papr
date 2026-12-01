# Sarvopaya Business Management System — Database Design

## 1. Overview

PostgreSQL via Supabase. All tables use UUID primary keys, timestamps, and company_id scoping.
Row Level Security (RLS) is enabled on every business table.
Monetary values are stored as **integer paise** (bigint).

---

## 2. Entity Relationship Diagram (Simplified)

```
companies ──┬── profiles (users)
             ├── company_settings
             ├── clients ──────┬── proposals ──┬── proposal_items
             │                 │               ├── proposal_versions
             │                 │               └── proposal_approvals
             │                 ├── invoices ───┬── invoice_items
             │                 │               └── payments
             │                 └── (revenue views)
             ├── services
             ├── expenses
             ├── document_sequences
             └── activity_logs
```

---

## 3. Table Definitions

### 3.1 companies

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK, default gen_random_uuid() |
| name | text | NOT NULL |
| email | text | |
| phone | text | |
| website | text | |
| address_line1 | text | |
| address_line2 | text | |
| city | text | |
| state | text | |
| state_code | varchar(2) | |
| country | text | DEFAULT 'India' |
| pincode | varchar(10) | |
| cin | text | |
| gstin | text | |
| pan | text | |
| logo_url | text | |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.2 profiles

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK, references auth.users(id) |
| company_id | uuid | FK → companies(id), NOT NULL |
| full_name | text | NOT NULL |
| email | text | NOT NULL |
| phone | text | |
| role | text | NOT NULL, CHECK IN ('owner','admin','employee','accountant') |
| is_active | boolean | DEFAULT true |
| avatar_url | text | |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.3 company_settings

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), UNIQUE |
| invoice_prefix | text | DEFAULT 'SPL' |
| proposal_prefix | text | DEFAULT 'SAR/PROP' |
| financial_year_start_month | int | DEFAULT 4 (April) |
| default_payment_terms | text | |
| default_invoice_notes | text | |
| default_proposal_terms | text | |
| bank_name | text | |
| bank_account_name | text | |
| bank_account_number | text | |
| bank_ifsc | text | |
| bank_branch | text | |
| bank_upi_id | text | |
| authorized_signatory_name | text | |
| authorized_signatory_title | text | |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.4 clients

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| client_name | text | NOT NULL |
| company_name | text | |
| email | text | |
| phone | text | |
| alternate_phone | text | |
| website | text | |
| gstin | text | |
| billing_address | text | |
| shipping_address | text | |
| city | text | |
| state | text | |
| state_code | varchar(2) | |
| country | text | DEFAULT 'India' |
| pincode | varchar(10) | |
| client_type | text | CHECK IN ('individual','business') |
| notes | text | |
| assigned_to | uuid | FK → profiles(id) |
| is_archived | boolean | DEFAULT false |
| created_by | uuid | FK → profiles(id) |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.5 services

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| name | text | NOT NULL |
| category | text | |
| description | text | |
| billing_unit | text | DEFAULT 'project' |
| default_rate_paise | bigint | |
| hsn_sac | text | |
| default_tax_percent | numeric(5,2) | |
| is_active | boolean | DEFAULT true |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.6 proposals

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| proposal_number | text | UNIQUE within company |
| client_id | uuid | FK → clients(id), NOT NULL |
| project_title | text | NOT NULL |
| project_description | text | |
| proposal_date | date | NOT NULL |
| expiry_date | date | |
| scope_of_work | text | |
| deliverables | text | |
| timeline | text | |
| payment_terms | text | |
| terms_and_conditions | text | |
| additional_notes | text | |
| subtotal_paise | bigint | DEFAULT 0 |
| discount_type | text | CHECK IN ('percentage','fixed') |
| discount_value | numeric(12,2) | DEFAULT 0 |
| discount_amount_paise | bigint | DEFAULT 0 |
| tax_amount_paise | bigint | DEFAULT 0 |
| total_paise | bigint | DEFAULT 0 |
| status | text | NOT NULL, DEFAULT 'draft' |
| current_version | int | DEFAULT 1 |
| created_by | uuid | FK → profiles(id) |
| submitted_by | uuid | FK → profiles(id) |
| submitted_at | timestamptz | |
| approved_by | uuid | FK → profiles(id) |
| approved_at | timestamptz | |
| sent_by | uuid | FK → profiles(id) |
| sent_at | timestamptz | |
| rejection_reason | text | |
| requested_changes | text | |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

**Status values**: draft, pending_approval, approved, changes_requested, sent, accepted, rejected, expired, cancelled

### 3.7 proposal_items

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| proposal_id | uuid | FK → proposals(id), NOT NULL |
| sort_order | int | NOT NULL |
| service_id | uuid | FK → services(id), nullable |
| service_name | text | NOT NULL |
| description | text | |
| quantity | numeric(10,2) | DEFAULT 1 |
| unit | text | DEFAULT 'unit' |
| rate_paise | bigint | NOT NULL |
| discount_percent | numeric(5,2) | DEFAULT 0 |
| discount_amount_paise | bigint | DEFAULT 0 |
| taxable_amount_paise | bigint | NOT NULL |
| tax_percent | numeric(5,2) | DEFAULT 0 |
| tax_amount_paise | bigint | DEFAULT 0 |
| total_paise | bigint | NOT NULL |
| is_optional | boolean | DEFAULT false |
| phase | text | |
| hsn_sac | text | |
| created_at | timestamptz | DEFAULT now() |

### 3.8 proposal_versions

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| proposal_id | uuid | FK → proposals(id), NOT NULL |
| version_number | int | NOT NULL |
| snapshot | jsonb | NOT NULL |
| changed_by | uuid | FK → profiles(id) |
| change_reason | text | |
| created_at | timestamptz | DEFAULT now() |

Stores a full JSON snapshot of the proposal + items at each version transition.

### 3.9 proposal_approvals

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| proposal_id | uuid | FK → proposals(id), NOT NULL |
| action | text | NOT NULL, CHECK IN ('submitted','approved','rejected','changes_requested') |
| performed_by | uuid | FK → profiles(id), NOT NULL |
| comments | text | |
| created_at | timestamptz | DEFAULT now() |

### 3.10 invoices

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| invoice_number | text | UNIQUE within company |
| invoice_date | date | NOT NULL |
| due_date | date | |
| client_id | uuid | FK → clients(id), NOT NULL |
| proposal_id | uuid | FK → proposals(id), nullable |
| invoice_type | text | DEFAULT 'standard', CHECK IN ('standard','advance','partial','final') |
| is_gst_invoice | boolean | DEFAULT true |
| client_name_snapshot | text | NOT NULL |
| client_address_snapshot | text | |
| client_gstin_snapshot | text | |
| supplier_gstin | text | |
| place_of_supply | text | |
| is_interstate | boolean | DEFAULT false |
| subtotal_paise | bigint | DEFAULT 0 |
| discount_amount_paise | bigint | DEFAULT 0 |
| taxable_amount_paise | bigint | DEFAULT 0 |
| cgst_amount_paise | bigint | DEFAULT 0 |
| sgst_amount_paise | bigint | DEFAULT 0 |
| igst_amount_paise | bigint | DEFAULT 0 |
| total_tax_paise | bigint | DEFAULT 0 |
| grand_total_paise | bigint | DEFAULT 0 |
| amount_paid_paise | bigint | DEFAULT 0 |
| outstanding_paise | bigint | DEFAULT 0 |
| payment_terms | text | |
| notes | text | |
| status | text | NOT NULL, DEFAULT 'draft' |
| issued_at | timestamptz | |
| cancelled_at | timestamptz | |
| cancellation_reason | text | |
| created_by | uuid | FK → profiles(id) |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

**Status values**: draft, issued, partially_paid, paid, overdue, cancelled

### 3.11 invoice_items

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| invoice_id | uuid | FK → invoices(id), NOT NULL |
| sort_order | int | NOT NULL |
| description | text | NOT NULL |
| hsn_sac | text | |
| quantity | numeric(10,2) | DEFAULT 1 |
| unit | text | DEFAULT 'unit' |
| rate_paise | bigint | NOT NULL |
| discount_percent | numeric(5,2) | DEFAULT 0 |
| discount_amount_paise | bigint | DEFAULT 0 |
| taxable_amount_paise | bigint | NOT NULL |
| cgst_percent | numeric(5,2) | DEFAULT 0 |
| cgst_amount_paise | bigint | DEFAULT 0 |
| sgst_percent | numeric(5,2) | DEFAULT 0 |
| sgst_amount_paise | bigint | DEFAULT 0 |
| igst_percent | numeric(5,2) | DEFAULT 0 |
| igst_amount_paise | bigint | DEFAULT 0 |
| total_tax_paise | bigint | DEFAULT 0 |
| total_paise | bigint | NOT NULL |
| created_at | timestamptz | DEFAULT now() |

### 3.12 payments

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| invoice_id | uuid | FK → invoices(id), NOT NULL |
| client_id | uuid | FK → clients(id), NOT NULL |
| payment_date | date | NOT NULL |
| amount_paise | bigint | NOT NULL, CHECK > 0 |
| payment_method | text | NOT NULL, CHECK IN ('upi','bank_transfer','cash','cheque','other') |
| transaction_id | text | |
| bank_reference | text | |
| notes | text | |
| recorded_by | uuid | FK → profiles(id) |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.13 expenses

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| expense_name | text | NOT NULL |
| category | text | |
| vendor | text | |
| expense_date | date | NOT NULL |
| amount_paise | bigint | NOT NULL |
| gst_amount_paise | bigint | DEFAULT 0 |
| payment_method | text | |
| receipt_url | text | |
| notes | text | |
| is_archived | boolean | DEFAULT false |
| created_by | uuid | FK → profiles(id) |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

### 3.14 document_sequences

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| document_type | text | NOT NULL, CHECK IN ('invoice','proposal') |
| financial_year | text | NOT NULL (e.g. '26-27') |
| prefix | text | NOT NULL |
| last_number | int | NOT NULL, DEFAULT 0 |
| created_at | timestamptz | DEFAULT now() |
| updated_at | timestamptz | DEFAULT now() |

**Unique constraint**: (company_id, document_type, financial_year)

### 3.15 activity_logs

| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| company_id | uuid | FK → companies(id), NOT NULL |
| user_id | uuid | FK → profiles(id) |
| action | text | NOT NULL |
| entity_type | text | NOT NULL |
| entity_id | uuid | |
| metadata | jsonb | |
| created_at | timestamptz | DEFAULT now() |

---

## 4. Indexes

- `profiles(company_id)`
- `clients(company_id)`, `clients(company_id, is_archived)`
- `services(company_id)`, `services(company_id, is_active)`
- `proposals(company_id)`, `proposals(company_id, status)`, `proposals(client_id)`
- `proposal_items(proposal_id)`
- `proposal_versions(proposal_id)`
- `proposal_approvals(proposal_id)`
- `invoices(company_id)`, `invoices(company_id, status)`, `invoices(client_id)`, `invoices(proposal_id)`
- `invoice_items(invoice_id)`
- `payments(company_id)`, `payments(invoice_id)`, `payments(client_id)`
- `expenses(company_id)`, `expenses(company_id, expense_date)`
- `document_sequences(company_id, document_type, financial_year)` — unique
- `activity_logs(company_id, created_at DESC)`

---

## 5. Document Numbering — Atomic Function

```sql
CREATE OR REPLACE FUNCTION generate_document_number(
  p_company_id uuid,
  p_document_type text,
  p_date date
) RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_fy_start int;
  v_fy text;
  v_prefix text;
  v_next_num int;
  v_year1 int;
  v_year2 int;
BEGIN
  -- Determine financial year from date
  IF EXTRACT(MONTH FROM p_date) >= 4 THEN
    v_year1 := EXTRACT(YEAR FROM p_date) % 100;
    v_year2 := (EXTRACT(YEAR FROM p_date) + 1) % 100;
  ELSE
    v_year1 := (EXTRACT(YEAR FROM p_date) - 1) % 100;
    v_year2 := EXTRACT(YEAR FROM p_date) % 100;
  END IF;
  v_fy := LPAD(v_year1::text, 2, '0') || '-' || LPAD(v_year2::text, 2, '0');

  -- Get prefix from company settings
  SELECT CASE p_document_type
    WHEN 'invoice' THEN COALESCE(cs.invoice_prefix, 'SPL')
    WHEN 'proposal' THEN COALESCE(cs.proposal_prefix, 'SAR/PROP')
  END INTO v_prefix
  FROM company_settings cs WHERE cs.company_id = p_company_id;

  IF v_prefix IS NULL THEN
    v_prefix := CASE p_document_type WHEN 'invoice' THEN 'SPL' ELSE 'SAR/PROP' END;
  END IF;

  -- Atomic increment with row-level lock
  INSERT INTO document_sequences (id, company_id, document_type, financial_year, prefix, last_number)
  VALUES (gen_random_uuid(), p_company_id, p_document_type, v_fy, v_prefix, 1)
  ON CONFLICT (company_id, document_type, financial_year)
  DO UPDATE SET last_number = document_sequences.last_number + 1,
                updated_at = now()
  RETURNING last_number INTO v_next_num;

  -- Format: PREFIX/FY/SEQ
  RETURN v_prefix || '/' || v_fy || '/' || LPAD(v_next_num::text, 3, '0');
END;
$$;
```

This function is called inside a transaction from the server action. Draft invoices do not consume a number — the number is assigned when the invoice status changes to `issued`.

---

## 6. GST Tax Logic

### Intra-state (same state)
- CGST = tax_rate / 2
- SGST = tax_rate / 2
- IGST = 0

### Inter-state (different states)
- CGST = 0
- SGST = 0
- IGST = tax_rate

### Non-GST invoice
- All tax fields = 0
- is_gst_invoice = false
- GST columns hidden in PDF

### Determination
Compare `company.state_code` with `client.state_code` (or manual place-of-supply selection).
If same → intra-state. If different → inter-state.
