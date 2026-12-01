-- Migration: Update user type constraint to support legal users
-- Description: Ensure type field accepts both individual and legal values

-- Drop existing type constraint if it exists
ALTER TABLE users DROP CONSTRAINT IF EXISTS valid_type;

-- Add updated constraint that accepts both individual and legal
ALTER TABLE users ADD CONSTRAINT valid_type CHECK (type IN ('individual', 'legal'));

-- Update any existing type values to match the new constraint
UPDATE users SET type = 'individual' WHERE type NOT IN ('individual', 'legal');

COMMENT ON COLUMN users.type IS 'User type: individual (real person) or legal (organization)';
