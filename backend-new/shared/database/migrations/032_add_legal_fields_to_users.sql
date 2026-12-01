-- Migration: Add legal user fields to existing users table
-- Description: Add fields for legal user distinction and organization relationships

-- Create organizations table first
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

-- Add legal-specific fields to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_legal_representative BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS organization_id UUID;
ALTER TABLE users ADD COLUMN IF NOT EXISTS legal_representative_id UUID;

-- Add PII masking fields
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS national_id VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;

-- Add masking field
ALTER TABLE users ADD COLUMN IF NOT EXISTS masked BOOLEAN DEFAULT false;

-- Add display name fields for different roles
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS client_display_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS architect_display_name VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS contractor_display_name VARCHAR(255);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_user_organization'
      AND table_name = 'users'
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT fk_user_organization
        FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_user_legal_representative'
      AND table_name = 'users'
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT fk_user_legal_representative
        FOREIGN KEY (legal_representative_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create index for masking field
CREATE INDEX IF NOT EXISTS idx_users_masked ON users(masked) WHERE deleted_at IS NULL;

-- Create index for organization_id
CREATE INDEX IF NOT EXISTS idx_users_organization ON users(organization_id) WHERE deleted_at IS NULL;

-- Comments
COMMENT ON TABLE organizations IS 'Organizations/legal entities for business users';
COMMENT ON COLUMN users.is_legal_representative IS 'Whether this user is a legal representative';
COMMENT ON COLUMN users.organization_id IS 'Organization this user belongs to (for legal users)';
COMMENT ON COLUMN users.legal_representative_id IS 'Primary legal representative (for legal users)';
COMMENT ON COLUMN users.phone IS 'Phone number (PII)';
COMMENT ON COLUMN users.national_id IS 'National ID (PII)';
COMMENT ON COLUMN users.address IS 'Physical address (PII)';
COMMENT ON COLUMN users.masked IS 'Whether user data is masked for privacy';
COMMENT ON COLUMN users.display_name IS 'General display name';
COMMENT ON COLUMN users.client_display_name IS 'Display name for client role';
COMMENT ON COLUMN users.architect_display_name IS 'Display name for architect role';
COMMENT ON COLUMN users.contractor_display_name IS 'Display name for contractor role';
