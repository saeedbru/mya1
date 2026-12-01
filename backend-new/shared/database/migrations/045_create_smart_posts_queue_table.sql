-- Migration: Create smart_posts_queue table
-- Description: Queue for batch processing of smart posts

CREATE TABLE IF NOT EXISTS smart_posts_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    change_type VARCHAR(50) NOT NULL,
    payload JSONB DEFAULT '{}',
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_smart_posts_queue_pending ON smart_posts_queue(processed, created_at) WHERE processed = FALSE;
CREATE INDEX IF NOT EXISTS idx_smart_posts_queue_user_id ON smart_posts_queue(user_id);

COMMENT ON TABLE smart_posts_queue IS 'Queue for batch processing of smart posts';
COMMENT ON COLUMN smart_posts_queue.change_type IS 'Type of change: project_created, activity_updated, etc.';
COMMENT ON COLUMN smart_posts_queue.payload IS 'Entity data and change details';
COMMENT ON COLUMN smart_posts_queue.processed IS 'Whether the post has been processed';
