-- Track where a notification originated (e.g. 'claude_ai', 'system', 'user')
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS source text;

-- New types used by Claude AI actions
-- (column is text, no enum constraint needed)
