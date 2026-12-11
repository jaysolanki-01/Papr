-- Store the original uploaded PDF so imported proposals can serve it back
-- instead of generating a fresh one from the app template.

ALTER TABLE proposals ADD COLUMN IF NOT EXISTS source_pdf_path text;

-- Storage bucket for uploaded/imported PDFs (private — signed URLs only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('proposal-pdfs', 'proposal-pdfs', false, 20971520, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- RLS: users can read/write only their own company's PDFs
CREATE POLICY "proposal_pdfs_company_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'proposal-pdfs'
    AND (storage.foldername(name))[1] IN (
      SELECT company_id::text FROM profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "proposal_pdfs_company_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'proposal-pdfs'
    AND (storage.foldername(name))[1] IN (
      SELECT company_id::text FROM profiles WHERE id = auth.uid()
    )
  );
