-- Migration: Drop mentions columns from posts and post_versions
-- Description: Remove the mentions feature from posts

BEGIN;

-- Drop mentions column from posts
ALTER TABLE posts DROP COLUMN IF EXISTS mentions;

-- Drop mentions column from post_versions
ALTER TABLE post_versions DROP COLUMN IF EXISTS mentions;

-- Drop the mentions index on posts (if it still exists)
DROP INDEX IF EXISTS idx_posts_mentions;

COMMIT;