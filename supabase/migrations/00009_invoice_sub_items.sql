-- Add sub-item support to invoice_items
-- parent_item_id: NULL for top-level items, UUID pointing to parent heading item
-- is_heading: TRUE for items that act as section headings (no pricing)

ALTER TABLE invoice_items
  ADD COLUMN IF NOT EXISTS parent_item_id UUID REFERENCES invoice_items(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS is_heading BOOLEAN NOT NULL DEFAULT FALSE;
