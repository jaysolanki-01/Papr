-- Add PDF branding columns to company_settings
ALTER TABLE company_settings
  ADD COLUMN IF NOT EXISTS pdf_accent_color text DEFAULT '#1a1a1a',
  ADD COLUMN IF NOT EXISTS proposal_pdf_layout text DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS invoice_pdf_layout  text DEFAULT 'classic';

COMMENT ON COLUMN company_settings.pdf_accent_color    IS 'Hex color code for accent elements in PDF documents';
COMMENT ON COLUMN company_settings.proposal_pdf_layout IS 'Layout style for proposal PDFs: classic | modern | bold';
COMMENT ON COLUMN company_settings.invoice_pdf_layout  IS 'Layout style for invoice PDFs: classic | modern | bold';
