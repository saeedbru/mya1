-- Migration: Create shares table
-- Description: Share actions across entities with optional target user

BEGIN;

CREATE TABLE IF NOT EXISTS shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_user_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_share UNIQUE (entity_type, entity_id, user_id, target_user_email)
);

CREATE INDEX IF NOT EXISTS idx_shares_entity ON shares(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_shares_user_id ON shares(user_id);
CREATE INDEX IF NOT EXISTS idx_shares_created_at ON shares(created_at DESC);

COMMENT ON TABLE shares IS 'Share actions for posts, projects, activities, resources';
COMMENT ON COLUMN shares.entity_type IS 'Entity type being shared';
COMMENT ON COLUMN shares.entity_id IS 'Entity id being shared';
COMMENT ON COLUMN shares.user_id IS 'User who shared';
COMMENT ON COLUMN shares.target_user_email IS 'Specific recipient if shared directly';

COMMIT;
