-- Migration: Re-add status column to activities table
-- Description: Add back the status column that was removed in migration 054

-- Add the status column
ALTER TABLE activities ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'draft';

-- Add the status constraint
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'valid_status'
    ) THEN
        ALTER TABLE activities ADD CONSTRAINT valid_status CHECK (status IN ('draft', 'active', 'completed', 'archived'));
    END IF;
END $$;

-- Add the status index
CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status) WHERE deleted_at IS NULL;
