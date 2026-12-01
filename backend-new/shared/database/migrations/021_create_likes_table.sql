-- Migration: Create likes table
-- Description: Unified likes across posts/projects/activities/resources

BEGIN;

CREATE TABLE IF NOT EXISTS likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_like UNIQUE (entity_type, entity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_likes_entity ON likes(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_likes_user_id ON likes(user_id);
CREATE INDEX IF NOT EXISTS idx_likes_created_at ON likes(created_at DESC);

COMMENT ON TABLE likes IS 'Unified likes for posts, projects, activities, resources';
COMMENT ON COLUMN likes.entity_type IS 'Entity type being liked';
COMMENT ON COLUMN likes.entity_id IS 'Entity id being liked';
COMMENT ON COLUMN likes.user_id IS 'User who liked';
COMMENT ON COLUMN likes.user_email IS 'Email snapshot at time of like';

COMMIT;
