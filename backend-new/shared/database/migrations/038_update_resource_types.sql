-- Migration: Update resource types
-- Description: Remove resource type constraint to allow any type value

BEGIN;

-- Drop type constraint
ALTER TABLE resources DROP CONSTRAINT IF EXISTS valid_type;

-- Update comments
COMMENT ON TABLE resources IS 'Resources table for any resource type';
COMMENT ON COLUMN resources.type IS 'Resource type: any custom value';

COMMIT;
