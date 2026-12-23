-- Migration: Add licenses to users
-- Description: Add separate licenses JSONB column for legal/organization profiles (distinct from certifications)

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS licenses JSONB DEFAULT '[]';

COMMENT ON COLUMN users.licenses IS 'Organization licenses (separate from certifications)';

COMMIT;
