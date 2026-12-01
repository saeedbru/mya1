-- Migration: Create user_roles table
-- Description: Legal entity user roles and linked users

CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    legal_entity_name VARCHAR(500) NOT NULL,
    roles TEXT[] NOT NULL DEFAULT '{}',
    masking VARCHAR(20) DEFAULT 'private',
    status VARCHAR(20) DEFAULT 'pending',
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_status ON user_roles(status);

COMMENT ON TABLE user_roles IS 'Legal entity user roles and linked users';
COMMENT ON COLUMN user_roles.legal_entity_name IS 'Name of the legal entity';
COMMENT ON COLUMN user_roles.roles IS 'Array of roles assigned to the user';
COMMENT ON COLUMN user_roles.masking IS 'public, private, rejected';
COMMENT ON COLUMN user_roles.status IS 'Assignment status: pending, active, removed';
