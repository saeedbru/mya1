-- Migration: Create inbox table
-- Description: Inbox / notifications / messages for users

BEGIN;

CREATE TABLE IF NOT EXISTS inbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(50) NOT NULL,
    item_id UUID,
    to_email VARCHAR(255),
    to_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    from_email VARCHAR(255),
    from_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    message TEXT,
    message_fa TEXT,
    role VARCHAR(50),
    masking VARCHAR(20) DEFAULT 'private',
    status VARCHAR(20),
    read_by UUID[] DEFAULT '{}',
    unread BOOLEAN DEFAULT true,
    content_name TEXT,
    meta JSONB DEFAULT '{}',
    legal_user_name TEXT,
    roles TEXT[],
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
    resource_id UUID REFERENCES resources(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    accepted_at TIMESTAMP,
    rejected_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_inbox_to_user ON inbox(to_user_id);
CREATE INDEX IF NOT EXISTS idx_inbox_type ON inbox(type);
CREATE INDEX IF NOT EXISTS idx_inbox_masking ON inbox(masking);
CREATE INDEX IF NOT EXISTS idx_inbox_created_at ON inbox(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_item_id ON inbox(item_id);

-- Trigger
CREATE OR REPLACE FUNCTION update_inbox_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_inbox_updated_at ON inbox;
CREATE TRIGGER trigger_update_inbox_updated_at
    BEFORE UPDATE ON inbox
    FOR EACH ROW
    EXECUTE FUNCTION update_inbox_updated_at();

COMMENT ON TABLE inbox IS 'Inbox items (messages, invitations, notifications)';
COMMENT ON COLUMN inbox.type IS 'dm, invitation, notification, request, projectAssignment, follow, activityProjectLink, role_assignment';
COMMENT ON COLUMN inbox.item_id IS 'Related entity id';
COMMENT ON COLUMN inbox.masking IS 'public, private, rejected';
COMMENT ON COLUMN inbox.read_by IS 'User ids who read this message';
COMMENT ON COLUMN inbox.meta IS 'Flexible metadata';
COMMENT ON COLUMN inbox.unread IS 'Whether the item is unread';
COMMENT ON COLUMN inbox.status IS 'Item status';

COMMIT;
