-- Migration: Add assignment status workflow
-- Description: Support pending/accepted/rejected assignment states

-- Add status field to assignments tables if they exist
DO $$
BEGIN
    -- Check if assignments column exists in projects table
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'projects' AND column_name = 'assignments'
    ) THEN
        -- Since assignments is a JSONB column, we'll ensure the schema supports status
        -- The status will be stored within each assignment object in the JSONB array
        NULL;
    END IF;
    
    -- Check if assignments column exists in activities table
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'activities' AND column_name = 'assignments'
    ) THEN
        NULL;
    END IF;
    
    -- Check if assignments column exists in resources table
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'resources' AND column_name = 'assignments'
    ) THEN
        NULL;
    END IF;
END $$;

-- Create assignment statuses enum type
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'assignment_status') THEN
        CREATE TYPE assignment_status AS ENUM ('pending', 'accepted', 'rejected', 'cancelled');
    END IF;
END $$;

-- Add assignment-specific columns to users table for role-based assignments
ALTER TABLE users ADD COLUMN IF NOT EXISTS role_assignments JSONB DEFAULT '[]';

-- Add target_email field for email-based assignments
ALTER TABLE users ADD COLUMN IF NOT EXISTS target_email VARCHAR(255);

-- Add assignment metadata to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS assignment_metadata JSONB DEFAULT '{}';

-- Create index on role_assignments
CREATE INDEX IF NOT EXISTS idx_users_role_assignments ON users USING GIN(role_assignments);

-- Comments
COMMENT ON TYPE assignment_status IS 'Assignment status: pending, accepted, rejected, cancelled';
COMMENT ON COLUMN users.role_assignments IS 'Array of role-based assignments with status';
COMMENT ON COLUMN users.target_email IS 'Email for assignment invitations';
COMMENT ON COLUMN users.assignment_metadata IS 'Additional assignment metadata';
