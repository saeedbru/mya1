-- Migration: Alter comments table for unified legacy schema
-- Description: Make comments entity-agnostic (post/project/activity/resource)

BEGIN;

ALTER TABLE comments ADD COLUMN IF NOT EXISTS entity_type VARCHAR(50) NOT NULL DEFAULT 'post';
ALTER TABLE comments ADD COLUMN IF NOT EXISTS entity_id UUID NOT NULL;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);

-- Add foreign key to posts if entity_type='post'
CREATE INDEX IF NOT EXISTS idx_comments_entity ON comments(entity_type, entity_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_comments_user_email ON comments(user_email);

-- Backfill for existing rows: use post_id as entity_id for existing comments
UPDATE comments SET entity_id = post_id, entity_type = 'post' WHERE entity_id IS NULL;

COMMENT ON COLUMN comments.entity_type IS 'Target entity type: post, project, activity, resource';
COMMENT ON COLUMN comments.entity_id IS 'Target entity id';
COMMENT ON COLUMN comments.user_email IS 'Email snapshot of commenter at creation time';

COMMIT;
