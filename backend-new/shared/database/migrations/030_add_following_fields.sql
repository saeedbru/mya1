-- Migration: Add following/followers fields to users table
-- Description: Add following array and follower/following counts to users table

-- Add following array field
ALTER TABLE users ADD COLUMN IF NOT EXISTS following UUID[] DEFAULT '{}';

-- Add follower and following count fields
ALTER TABLE users ADD COLUMN IF NOT EXISTS followers_count INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS following_count INTEGER DEFAULT 0;

-- Create index for following array
CREATE INDEX IF NOT EXISTS idx_users_following ON users USING GIN(following);

-- Create a follows table for better query performance
CREATE TABLE IF NOT EXISTS follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique follow relationships
    UNIQUE(follower_id, following_id),
    
    -- Prevent self-follows
    CONSTRAINT no_self_follow CHECK (follower_id != following_id)
);

-- Indexes for follows table
CREATE INDEX IF NOT EXISTS idx_follows_follower_id ON follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following_id ON follows(following_id);
CREATE INDEX IF NOT EXISTS idx_follows_created_at ON follows(created_at DESC);

-- Function to update follower/following counts
CREATE OR REPLACE FUNCTION update_follow_counts()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Increment following count for follower
        UPDATE users SET following_count = following_count + 1 WHERE id = NEW.follower_id;
        -- Increment followers count for following
        UPDATE users SET followers_count = followers_count + 1 WHERE id = NEW.following_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        -- Decrement following count for follower
        UPDATE users SET following_count = GREATEST(following_count - 1, 0) WHERE id = OLD.follower_id;
        -- Decrement followers count for following
        UPDATE users SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = OLD.following_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for follow count updates
CREATE TRIGGER trigger_update_follow_counts_insert
    AFTER INSERT ON follows
    FOR EACH ROW
    EXECUTE FUNCTION update_follow_counts();

CREATE TRIGGER trigger_update_follow_counts_delete
    AFTER DELETE ON follows
    FOR EACH ROW
    EXECUTE FUNCTION update_follow_counts();

-- Sync existing follows to users.following array
UPDATE users u SET following = (
    SELECT ARRAY_AGG(following_id)
    FROM follows
    WHERE follower_id = u.id
) WHERE EXISTS (
    SELECT 1 FROM follows WHERE follower_id = u.id
);

-- Sync existing counts
UPDATE users u SET 
    followers_count = COALESCE((SELECT COUNT(*) FROM follows WHERE following_id = u.id), 0),
    following_count = COALESCE((SELECT COUNT(*) FROM follows WHERE follower_id = u.id), 0);

-- Comments
COMMENT ON TABLE follows IS 'User follow relationships';
COMMENT ON COLUMN follows.follower_id IS 'User who is following';
COMMENT ON COLUMN follows.following_id IS 'User being followed';
COMMENT ON COLUMN users.following IS 'Array of user IDs that this user follows';
COMMENT ON COLUMN users.followers_count IS 'Number of users following this user';
COMMENT ON COLUMN users.following_count IS 'Number of users this user follows';
