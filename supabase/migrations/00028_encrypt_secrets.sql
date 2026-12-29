-- smtp_pass and razorpay_key_secret are now encrypted at the application layer
-- using AES-256-GCM (src/lib/crypto/encrypt.ts). Column types remain TEXT;
-- encrypted values are prefixed with "enc:". The ENCRYPTION_KEY environment
-- variable (32 bytes, 64 hex chars) must be set in production.
-- Existing plain-text values continue to work until re-saved through the UI.

COMMENT ON COLUMN company_settings.smtp_pass IS
  'AES-256-GCM encrypted (enc: prefix). See src/lib/crypto/encrypt.ts.';

COMMENT ON COLUMN company_settings.razorpay_key_secret IS
  'AES-256-GCM encrypted (enc: prefix). See src/lib/crypto/encrypt.ts.';
