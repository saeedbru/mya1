-- Migration: Create post_versions table
-- Description: Store complete history of post changes

CREATE TABLE IF NOT EXISTS post_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    content TEXT,
    content_fa TEXT,
    content_en TEXT,
    media_urls JSONB DEFAULT '[]'::jsonb,
    tags JSONB DEFAULT '[]'::jsonb,
    mentions JSONB DEFAULT '[]'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
    entity_data JSONB DEFAULT '{}'::jsonb,
    author JSONB DEFAULT '{}'::jsonb,
    change_type VARCHAR(50) DEFAULT 'updated',
    changed_by UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_post_versions_post_id ON post_versions(post_id);
CREATE INDEX IF NOT EXISTS idx_post_versions_post_version ON post_versions(post_id, version);

COMMENT ON TABLE post_versions IS 'Complete history of post changes';
COMMENT ON COLUMN post_versions.version IS 'Sequential version number per post';
COMMENT ON COLUMN post_versions.change_type IS 'Type of change: created, updated, entity_updated';
COMMENT ON COLUMN post_versions.changed_by IS 'User ID who made the change';
