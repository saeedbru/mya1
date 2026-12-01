-- Migration: Create views table
-- Description: Track unique views per user for entities

BEGIN;

CREATE TABLE IF NOT EXISTS views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_view UNIQUE (entity_type, entity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_views_entity ON views(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_views_user_id ON views(user_id);
CREATE INDEX IF NOT EXISTS idx_views_created_at ON views(created_at DESC);

COMMENT ON TABLE views IS 'Unique views per user for entities';
COMMENT ON COLUMN views.entity_type IS 'Entity type being viewed';
COMMENT ON COLUMN views.entity_id IS 'Entity id being viewed';
COMMENT ON COLUMN views.user_id IS 'User who viewed';
COMMENT ON COLUMN views.user_email IS 'Email snapshot at time of view';

COMMIT;
