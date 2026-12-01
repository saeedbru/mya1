-- Migration: Add status column to posts table
-- Description: The posts table is missing the status column that the getAll query depends on

BEGIN;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'valid_post_status'
      AND table_name = 'posts'
  ) THEN
    ALTER TABLE posts ADD CONSTRAINT valid_post_status CHECK (status IN ('draft', 'active', 'published', 'archived', 'deleted'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status) WHERE deleted_at IS NULL;

UPDATE posts SET status = 'active' WHERE status IS NULL;

COMMIT;
