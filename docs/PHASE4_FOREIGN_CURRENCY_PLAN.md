# Phase 4 plan: foreign-currency and export invoices (NOT built)

Status: plan only, for your review. Nothing in this document has been implemented.

## What exists today
All amounts are stored as integer paise and shown as ₹. `invoices` has no currency column. Tax is CGST+SGST or IGST by place of supply (`decideSupply` in `src/lib/gst.ts`).

## Proposed design
1. **Data (one additive migration, shown to you first)**
   - `invoices.currency_code text not null default 'INR'` (ISO 4217), `exchange_rate numeric(14,6)` (INR per 1 unit, only when not INR), `exchange_rate_date date`, `supply_type text` (`domestic` | `export_lut` | `export_igst_paid`), `lut_number text`, `lut_valid_to date`.
   - Line rates are entered in the invoice currency and stored in minor units. A rupee snapshot (`*_inr_paise`) is stored at issue time so reports and GST returns are in rupees.
   - Existing rows get `INR` through the default. No existing row is modified.
2. **Rules (enforced on the server, with tests)**
   - Currency and rate are fixed when the invoice is issued and cannot change afterwards.
   - The exchange rate is required for non-INR invoices. Which source and date to use (RBI reference rate or the CBIC notified rate) is a CA decision.
   - Export under LUT is zero-rated: tax 0, with the LUT number and validity shown. Export with IGST paid charges IGST at the normal rate (refundable). Neither is allowed for domestic supplies.
   - Payments are recorded in the invoice currency. The INR actually received and bank charges are kept separately so forex gain or loss can be reported.
   - Reports total in INR from the stored snapshot, with a per-currency breakdown.
3. **Documents**: the invoice PDF and email show the currency, the exchange rate and date, the LUT wording and number, and the INR equivalent.
4. **Order of work**: migration, server rules and tests, form, PDF, reports, then a pilot invoice checked by your CA.

## Open questions for you and your CA
- Which exchange-rate source and date rule?
- Services only, or goods too (goods exports need shipping bill details)?
- Do you hold a valid LUT, and is it renewed each financial year?
- Does e-invoicing apply at your turnover?
- Which currencies first (USD, EUR, GBP, AED)?
