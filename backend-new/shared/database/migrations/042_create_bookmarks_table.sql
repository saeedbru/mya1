-- Migration: Create bookmarks table
-- Description: Allow users to bookmark entities for later access

CREATE TABLE IF NOT EXISTS bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(entity_type, entity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_id ON bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_entity ON bookmarks(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_created_at ON bookmarks(created_at DESC);

COMMENT ON TABLE bookmarks IS 'User bookmarks for entities';
COMMENT ON COLUMN bookmarks.entity_type IS 'Type of entity: project, activity, resource, post';
COMMENT ON COLUMN bookmarks.entity_id IS 'ID of the bookmarked entity';
COMMENT ON COLUMN bookmarks.user_id IS 'User who bookmarked the entity';
