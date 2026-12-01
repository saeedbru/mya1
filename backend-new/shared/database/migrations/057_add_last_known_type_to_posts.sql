-- Migration: Add last_known_type to posts table
-- Description: Track the most recent entity event type while preserving original type

BEGIN;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS last_known_type VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_posts_last_known_type ON posts(last_known_type) WHERE deleted_at IS NULL;

COMMENT ON COLUMN posts.last_known_type IS 'Most recent entity event type (e.g., project_updated), while type preserves the original creation type';

COMMIT;
