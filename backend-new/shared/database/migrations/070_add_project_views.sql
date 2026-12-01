-- Migration: Add views count to projects
-- Description: Track number of times a project has been viewed

BEGIN;

ALTER TABLE projects ADD COLUMN IF NOT EXISTS views INTEGER DEFAULT 0;

COMMENT ON COLUMN projects.views IS 'Number of times the project has been viewed';

COMMIT;
