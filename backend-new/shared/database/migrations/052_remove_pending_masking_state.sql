-- Migration: Remove pending masking state and convert to private
-- Description: Replace all masking='pending' with 'private' and update defaults

BEGIN;

-- Inbox table
ALTER TABLE inbox ALTER COLUMN masking SET DEFAULT 'private';
UPDATE inbox SET masking = 'private' WHERE masking = 'pending';
COMMENT ON COLUMN inbox.masking IS 'public, private, rejected';

-- Projects table (assignment JSONB)
ALTER TABLE projects ALTER COLUMN assignment SET DEFAULT '{"status":"pending","masking":"private","updatedAt":""}';
UPDATE projects SET assignment = jsonb_set(assignment, '{masking}', '"private"') WHERE assignment->>'masking' = 'pending';

-- Resources table (assignment JSONB)
ALTER TABLE resources ALTER COLUMN assignment SET DEFAULT '{"status":"pending","masking":"private","updatedAt":""}';
UPDATE resources SET assignment = jsonb_set(assignment, '{masking}', '"private"') WHERE assignment->>'masking' = 'pending';

-- User roles table
ALTER TABLE user_roles ALTER COLUMN masking SET DEFAULT 'private';
UPDATE user_roles SET masking = 'private' WHERE masking = 'pending';
COMMENT ON COLUMN user_roles.masking IS 'public, private, rejected';

COMMIT;
