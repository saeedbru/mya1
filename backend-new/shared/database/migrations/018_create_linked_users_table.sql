-- Migration: Create linked_users table
-- Description: Link legal users to individuals (representative/owner relationships)

BEGIN;

CREATE TABLE IF NOT EXISTS linked_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    linked_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_user_link UNIQUE (user_id, linked_user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_linked_users_user_id ON linked_users(user_id);
CREATE INDEX IF NOT EXISTS idx_linked_users_linked_user_id ON linked_users(linked_user_id);
CREATE INDEX IF NOT EXISTS idx_linked_users_status ON linked_users(status);

-- Trigger
CREATE OR REPLACE FUNCTION update_linked_users_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_linked_users_updated_at ON linked_users;
CREATE TRIGGER trigger_update_linked_users_updated_at
    BEFORE UPDATE ON linked_users
    FOR EACH ROW
    EXECUTE FUNCTION update_linked_users_updated_at();

COMMENT ON TABLE linked_users IS 'Links between legal users and individuals';
COMMENT ON COLUMN linked_users.user_id IS 'Legal user account';
COMMENT ON COLUMN linked_users.linked_user_id IS 'Linked individual user account';
COMMENT ON COLUMN linked_users.role IS 'Role of the linked user (e.g. owner, representative)';
COMMENT ON COLUMN linked_users.status IS 'Link status: pending, active, rejected';

COMMIT;
