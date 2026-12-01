-- Migration: Extend users table
-- Description: Add legacy profile fields, socials, education, JSONB columns, follow arrays, privacy flags, org_id, soft-delete tracking

BEGIN;

-- Profile extensions
ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS socials JSONB DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS location JSONB DEFAULT '{"lat":null,"lng":null}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS education JSONB DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS courses JSONB DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS certifications JSONB DEFAULT '[]';

-- Social graph
ALTER TABLE users ADD COLUMN IF NOT EXISTS followers UUID[] DEFAULT '{}'::uuid[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS following UUID[] DEFAULT '{}'::uuid[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS bookmarks JSONB DEFAULT '[]';

-- Privacy flags
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_email BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_mobile BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_address BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_location BOOLEAN DEFAULT false;

-- Org / legal linkage
ALTER TABLE users ADD COLUMN IF NOT EXISTS org_id UUID;

-- Password enforcement
ALTER TABLE users ADD COLUMN IF NOT EXISTS force_password_reset BOOLEAN DEFAULT false;

-- Tracking
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP WITH TIME ZONE;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_mobile ON users(mobile) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_type_status ON users(type, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_followers ON users USING GIN(followers);
CREATE INDEX IF NOT EXISTS idx_users_following ON users USING GIN(following);
CREATE INDEX IF NOT EXISTS idx_users_socials ON users USING GIN(socials);

-- Comments
COMMENT ON COLUMN users.mobile IS 'User mobile number';
COMMENT ON COLUMN users.bio IS 'User biography';
COMMENT ON COLUMN users.address IS 'User address';
COMMENT ON COLUMN users.socials IS 'Social links (linkedin, github, twitter, etc.)';
COMMENT ON COLUMN users.location IS 'User location coordinates { lat, lng }';
COMMENT ON COLUMN users.education IS 'User education history';
COMMENT ON COLUMN users.courses IS 'User completed courses';
COMMENT ON COLUMN users.certifications IS 'User certifications';
COMMENT ON COLUMN users.followers IS 'Array of follower user ids';
COMMENT ON COLUMN users.following IS 'Array of following user ids';
COMMENT ON COLUMN users.bookmarks IS 'Bookmarked entity references';
COMMENT ON COLUMN users.hide_email IS 'Hide email from other users';
COMMENT ON COLUMN users.hide_mobile IS 'Hide mobile from other users';
COMMENT ON COLUMN users.hide_address IS 'Hide address from other users';
COMMENT ON COLUMN users.hide_location IS 'Hide location from other users';
COMMENT ON COLUMN users.org_id IS 'Linked legal entity org id';
COMMENT ON COLUMN users.force_password_reset IS 'Require password reset on next login';
COMMENT ON COLUMN users.last_login IS 'Last successful login timestamp';

COMMIT;
