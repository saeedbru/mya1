-- Migration: Add legal user fields and type distinction
-- Description: Distinguish between real (individual) and legal (organization) users

-- Add legal-specific fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_legal_representative BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS organization_id UUID;
ALTER TABLE users ADD COLUMN IF NOT EXISTS legal_representative_id UUID;

-- Add constraint for user type to ensure it supports both individual and legal
ALTER TABLE users ALTER COLUMN type SET DATA TYPE VARCHAR(20);
ALTER TABLE users DROP CONSTRAINT IF EXISTS valid_type;
ALTER TABLE users ADD CONSTRAINT valid_type CHECK (type IN ('individual', 'legal'));

-- Create organizations table for legal entities
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255) NOT NULL,
    registration_number VARCHAR(50),
    tax_id VARCHAR(50),
    type VARCHAR(50) DEFAULT 'company',
    description TEXT,
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'
);

-- Indexes for organizations
CREATE INDEX IF NOT EXISTS idx_organizations_name ON organizations(name) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_organizations_type ON organizations(type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_organizations_registration ON organizations(registration_number) WHERE deleted_at IS NULL;

-- Add foreign key constraint for organization_id
ALTER TABLE users ADD CONSTRAINT fk_user_organization 
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL;

-- Add foreign key constraint for legal_representative_id
ALTER TABLE users ADD CONSTRAINT fk_user_legal_representative 
    FOREIGN KEY (legal_representative_id) REFERENCES users(id) ON DELETE SET NULL;

-- Create legal_users table for legal entity representatives
CREATE TABLE IF NOT EXISTS legal_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'representative',
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, organization_id)
);

-- Indexes for legal_users
CREATE INDEX IF NOT EXISTS idx_legal_users_user ON legal_users(user_id);
CREATE INDEX IF NOT EXISTS idx_legal_users_organization ON legal_users(organization_id);
CREATE INDEX IF NOT EXISTS idx_legal_users_primary ON legal_users(is_primary) WHERE is_primary = true;

-- Trigger to update updated_at timestamp for organizations
CREATE OR REPLACE FUNCTION update_organizations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_organizations_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW
    EXECUTE FUNCTION update_organizations_updated_at();

-- Trigger to update updated_at timestamp for legal_users
CREATE OR REPLACE FUNCTION update_legal_users_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_legal_users_updated_at
    BEFORE UPDATE ON legal_users
    FOR EACH ROW
    EXECUTE FUNCTION update_legal_users_updated_at();

-- Comments
COMMENT ON TABLE organizations IS 'Organizations/legal entities for business users';
COMMENT ON TABLE legal_users IS 'Relationship between users and organizations they represent';
COMMENT ON COLUMN users.type IS 'User type: individual (real person) or legal (organization)';
COMMENT ON COLUMN users.is_legal_representative IS 'Whether this user is a legal representative';
COMMENT ON COLUMN users.organization_id IS 'Organization this user belongs to (for legal users)';
COMMENT ON COLUMN users.legal_representative_id IS 'Primary legal representative (for legal users)';
