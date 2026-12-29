-- Diagnostic + repair queries for proposal SAR/PROP/26-27/007
-- Root cause: proposal has total_paise > 0 but no rows in proposal_items.
-- This is data corruption — likely items were deleted directly in the DB
-- or via an older code path that deleted items without recalculating totals.
--
-- RUN THE DIAGNOSTIC FIRST. Review the output before running the repair.
-- -------------------------------------------------------------------------

-- STEP 1: Diagnostic — confirm the problem
SELECT
  p.id,
  p.proposal_number,
  p.project_title,
  p.status,
  p.total_paise,
  p.subtotal_paise,
  p.tax_amount_paise,
  COUNT(pi.id) AS item_count
FROM proposals p
LEFT JOIN proposal_items pi ON pi.proposal_id = p.id
WHERE p.proposal_number = 'SAR/PROP/26-27/007'
GROUP BY p.id;
-- Expected: item_count = 0, total_paise = 14300000 (₹1,43,000)

-- STEP 2: Repair — zero out totals so the proposal matches its empty items table.
-- Only run this after reviewing the diagnostic output and confirming with the owner.
-- After running this, open the proposal in the app and either add correct line items
-- or delete the proposal if it is no longer needed.

-- UPDATE proposals
-- SET
--   subtotal_paise         = 0,
--   discount_amount_paise  = 0,
--   tax_amount_paise       = 0,
--   total_paise            = 0,
--   updated_at             = now()
-- WHERE proposal_number = 'SAR/PROP/26-27/007'
--   AND NOT EXISTS (
--     SELECT 1 FROM proposal_items WHERE proposal_items.proposal_id = proposals.id
--   );
