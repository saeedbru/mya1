-- Migration: Add profile visibility to users
-- Description: Allow users to control who can see their profile

BEGIN;

ALTER TABLE users ADD COLUMN profile_visibility VARCHAR(20) NOT NULL DEFAULT 'public';

ALTER TABLE users ADD CONSTRAINT valid_profile_visibility CHECK (profile_visibility IN ('public', 'private', 'friends'));

CREATE INDEX idx_users_profile_visibility ON users(profile_visibility) WHERE deleted_at IS NULL;

COMMENT ON COLUMN users.profile_visibility IS 'Profile visibility: public, private, friends';

COMMIT;
