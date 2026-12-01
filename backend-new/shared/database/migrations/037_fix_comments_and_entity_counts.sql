-- Migration: Fix comments and entity count columns
-- Description: Make post_id nullable in comments, add comments_count and shares_count to projects/activities/resources

BEGIN;

-- Make post_id nullable for generic entity comments
ALTER TABLE comments ALTER COLUMN post_id DROP NOT NULL;

-- Add comments_count and shares_count to projects
ALTER TABLE projects ADD COLUMN IF NOT EXISTS comments_count INTEGER DEFAULT 0;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS shares_count INTEGER DEFAULT 0;

-- Add comments_count and shares_count to activities
ALTER TABLE activities ADD COLUMN IF NOT EXISTS comments_count INTEGER DEFAULT 0;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS shares_count INTEGER DEFAULT 0;

-- Add comments_count and shares_count to resources
ALTER TABLE resources ADD COLUMN IF NOT EXISTS comments_count INTEGER DEFAULT 0;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS shares_count INTEGER DEFAULT 0;

COMMIT;
