-- Migration: Add index for sorting posts by last updated or created timestamp
-- Description: Support performant feed sorting by GREATEST(created_at, updated_at)

BEGIN;

CREATE INDEX IF NOT EXISTS idx_posts_last_activity
  ON posts (GREATEST(created_at, updated_at) DESC)
  WHERE deleted_at IS NULL;

COMMIT;
