-- Migration: Add views count to resources
-- Description: Track number of times a resource has been viewed

BEGIN;

ALTER TABLE resources ADD COLUMN IF NOT EXISTS views INTEGER DEFAULT 0;

COMMENT ON COLUMN resources.views IS 'Number of times the resource has been viewed';

COMMIT;
