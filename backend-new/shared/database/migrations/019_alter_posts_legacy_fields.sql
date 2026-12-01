-- Migration: Alter posts table for unified legacy schema
-- Description: Add entity polymorphism, author snapshot, legacy fields

BEGIN;

-- Entity polymorphism (posts can belong to project/activity/resource or be standalone user_post)
ALTER TABLE posts ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'user_post';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS entity_id UUID;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS entity_type VARCHAR(50);
ALTER TABLE posts ADD COLUMN IF NOT EXISTS privacy_level VARCHAR(50) DEFAULT 'public';

-- Interaction tracking
ALTER TABLE posts ADD COLUMN IF NOT EXISTS last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE posts ADD COLUMN IF NOT EXISTS is_edited BOOLEAN DEFAULT false;

-- Author snapshot (denormalized author info at time of post)
ALTER TABLE posts ADD COLUMN IF NOT EXISTS author JSONB DEFAULT '{}';

-- Legacy context fields
ALTER TABLE posts ADD COLUMN IF NOT EXISTS project_id UUID;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS project_name TEXT;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS activity_id UUID;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS activity_name TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_posts_type ON posts(type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_entity ON posts(entity_type, entity_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_last_interaction ON posts(last_interaction_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts USING GIN(author);

COMMENT ON COLUMN posts.type IS 'Post type: user_post, project_update, activity_update, etc.';
COMMENT ON COLUMN posts.entity_id IS 'Associated entity id (project/activity/resource/user)';
COMMENT ON COLUMN posts.entity_type IS 'Associated entity type';
COMMENT ON COLUMN posts.privacy_level IS 'Privacy level (replaces visibility in legacy system)';
COMMENT ON COLUMN posts.last_interaction_at IS 'Most recent comment/like/share timestamp';
COMMENT ON COLUMN posts.is_edited IS 'Whether the post has been edited';
COMMENT ON COLUMN posts.author IS 'Denormalized author snapshot with name, email, avatar, role, type';

COMMIT;
