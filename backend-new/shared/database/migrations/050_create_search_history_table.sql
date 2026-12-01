-- Migration: Create search_history table
-- Description: User search history for autocomplete and analytics

CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    query TEXT NOT NULL,
    type VARCHAR(50),
    result_count INTEGER DEFAULT 0,
    clicked_result_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_user_id ON search_history(user_id, created_at DESC);

COMMENT ON TABLE search_history IS 'User search history for autocomplete and analytics';
COMMENT ON COLUMN search_history.query IS 'Search query text';
COMMENT ON COLUMN search_history.type IS 'Type of search: user, project, activity, resource, post';
COMMENT ON COLUMN search_history.result_count IS 'Number of results returned';
COMMENT ON COLUMN search_history.clicked_result_id IS 'ID of result that was clicked';
