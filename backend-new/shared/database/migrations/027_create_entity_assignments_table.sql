-- Migration: Create entity_assignments table
-- Description: Unified assignments across projects, activities, resources

BEGIN;

CREATE TABLE IF NOT EXISTS entity_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    role VARCHAR(100) NOT NULL,
    category VARCHAR(50) DEFAULT 'team',
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255),
    name VARCHAR(255),
    phone VARCHAR(20),
    status VARCHAR(50) DEFAULT 'pending',
    masking VARCHAR(50) DEFAULT 'private',
    assigned_by_user_id UUID REFERENCES users(id),
    assigned_by_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_entity_assignment UNIQUE (entity_type, entity_id, user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_entity_assignments_entity ON entity_assignments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_entity_assignments_user_id ON entity_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_entity_assignments_status ON entity_assignments(status);
CREATE INDEX IF NOT EXISTS idx_entity_assignments_created_at ON entity_assignments(created_at DESC);

-- Trigger
CREATE OR REPLACE FUNCTION update_entity_assignments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_entity_assignments_updated_at ON entity_assignments;
CREATE TRIGGER trigger_update_entity_assignments_updated_at
    BEFORE UPDATE ON entity_assignments
    FOR EACH ROW
    EXECUTE FUNCTION update_entity_assignments_updated_at();

COMMENT ON TABLE entity_assignments IS 'Unified assignments for projects, activities, resources';
COMMENT ON COLUMN entity_assignments.entity_type IS 'Entity type: project, activity, resource';
COMMENT ON COLUMN entity_assignments.entity_id IS 'Entity id';
COMMENT ON COLUMN entity_assignments.role IS 'Assignment role (coordinator, team, etc.)';
COMMENT ON COLUMN entity_assignments.category IS 'Assignment category: team';
COMMENT ON COLUMN entity_assignments.status IS 'pending, approved, rejected';
COMMENT ON COLUMN entity_assignments.masking IS 'public, private, rejected';
COMMENT ON COLUMN entity_assignments.assigned_by_user_id IS 'User who created the assignment';

COMMIT;
