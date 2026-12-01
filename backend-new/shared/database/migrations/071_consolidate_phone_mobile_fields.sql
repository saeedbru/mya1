-- Migration: Consolidate phone and mobile fields
-- Description: Copy mobile values to phone where phone is null, then drop mobile and hide_mobile columns

BEGIN;

-- Preserve data: copy mobile to phone where phone is null
UPDATE users SET phone = mobile WHERE mobile IS NOT NULL AND phone IS NULL;

-- Drop the redundant mobile column and its index
DROP INDEX IF EXISTS idx_users_mobile;

-- Rename hide_mobile to hide_phone for consistency
ALTER TABLE users RENAME COLUMN hide_mobile TO hide_phone;

-- Drop the redundant mobile column
ALTER TABLE users DROP COLUMN IF EXISTS mobile;

-- Update comments
COMMENT ON COLUMN users.hide_phone IS 'Hide phone from other users';

COMMIT;
