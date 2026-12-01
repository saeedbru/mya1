-- Migration: Add linked_users column to users table
-- Description: Support JSON-linked users for legal entities (backward compat with old system)

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS linked_users JSONB DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_users_linked_users ON users USING GIN(linked_users);

COMMENT ON COLUMN users.linked_users IS 'Array of linked user objects {id, name, email, role, status, addedAt}';

COMMIT;
