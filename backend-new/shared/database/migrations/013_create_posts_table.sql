-- Migration: Create posts table
-- Description: Create the posts table for social features

CREATE TABLE IF NOT EXISTS posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Content
    content TEXT NOT NULL,
    media_urls JSONB DEFAULT '[]',
    
    -- Engagement
    likes_count INTEGER DEFAULT 0,
    comments_count INTEGER DEFAULT 0,
    shares_count INTEGER DEFAULT 0,
    bookmarks_count INTEGER DEFAULT 0,
    
    -- Tags and Mentions
    tags VARCHAR(255)[],
    mentions UUID[],
    
    -- Post Settings
    visibility VARCHAR(20) DEFAULT 'public',
    allow_comments BOOLEAN DEFAULT true,
    pinned BOOLEAN DEFAULT false,
    status VARCHAR(20) DEFAULT 'active',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    
    -- Constraints
    CONSTRAINT valid_visibility CHECK (visibility IN ('public', 'private', 'friends')),
    CONSTRAINT valid_status CHECK (status IN ('draft', 'active', 'published', 'archived', 'deleted'))
);

-- Indexes
CREATE INDEX idx_posts_user_id ON posts(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_created_at ON posts(created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_tags ON posts USING GIN(tags) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_mentions ON posts USING GIN(mentions) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_visibility ON posts(visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_status ON posts(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_pinned ON posts(pinned, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_metadata ON posts USING GIN(metadata);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_posts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_posts_updated_at
    BEFORE UPDATE ON posts
    FOR EACH ROW
    EXECUTE FUNCTION update_posts_updated_at();

-- Comments
COMMENT ON TABLE posts IS 'Posts table for social features';
COMMENT ON COLUMN posts.id IS 'Unique identifier for the post';
COMMENT ON COLUMN posts.user_id IS 'User who created the post';
COMMENT ON COLUMN posts.content IS 'Post content';
COMMENT ON COLUMN posts.media_urls IS 'Array of media URLs';
COMMENT ON COLUMN posts.likes_count IS 'Number of likes';
COMMENT ON COLUMN posts.comments_count IS 'Number of comments';
COMMENT ON COLUMN posts.tags IS 'Array of tags';
COMMENT ON COLUMN posts.mentions IS 'Array of mentioned user IDs';
COMMENT ON COLUMN posts.visibility IS 'Post visibility: public, private, friends';
COMMENT ON COLUMN posts.pinned IS 'Whether the post is pinned';