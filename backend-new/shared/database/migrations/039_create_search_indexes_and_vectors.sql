-- Migration: Add search vectors and indexes for full-text search
-- Description: Add search_vector columns and GIN indexes for users, projects, activities, resources

BEGIN;

-- Add search_vector to users table if not exists
ALTER TABLE users ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('english', 
        coalesce(name, '') || ' ' || 
        coalesce(username, '') || ' ' || 
        coalesce(email, '') || ' ' ||
        coalesce(bio, '') || ' ' ||
        coalesce(address, '')
    )
) STORED;

-- Full-text search indexes for projects (already exists but ensure)
CREATE INDEX IF NOT EXISTS idx_projects_search_vector 
  ON projects USING GIN(search_vector);

CREATE INDEX IF NOT EXISTS idx_projects_title_fts 
  ON projects USING GIN(to_tsvector('english', title));

-- Full-text search indexes for activities (already exists but ensure)
CREATE INDEX IF NOT EXISTS idx_activities_search_vector 
  ON activities USING GIN(search_vector);

CREATE INDEX IF NOT EXISTS idx_activities_title_fts 
  ON activities USING GIN(to_tsvector('english', title));

-- Full-text search indexes for resources (already exists but ensure)
CREATE INDEX IF NOT EXISTS idx_resources_search_vector 
  ON resources USING GIN(search_vector);

CREATE INDEX IF NOT EXISTS idx_resources_title_fts 
  ON resources USING GIN(to_tsvector('english', title));

-- Full-text search indexes for users (new)
CREATE INDEX IF NOT EXISTS idx_users_search_vector 
  ON users USING GIN(search_vector);

CREATE INDEX IF NOT EXISTS idx_users_name_fts 
  ON users USING GIN(to_tsvector('english', name));

COMMIT;
