-- Migration: Add file metadata columns to documents table

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS file_name VARCHAR(500),
  ADD COLUMN IF NOT EXISTS mime_type VARCHAR(100),
  ADD COLUMN IF NOT EXISTS file_size BIGINT;

CREATE INDEX IF NOT EXISTS idx_documents_file_size ON documents(file_size) WHERE deleted_at IS NULL;

COMMENT ON COLUMN documents.file_name IS 'Original file name';
COMMENT ON COLUMN documents.mime_type IS 'MIME type of the uploaded file';
COMMENT ON COLUMN documents.file_size IS 'File size in bytes';
