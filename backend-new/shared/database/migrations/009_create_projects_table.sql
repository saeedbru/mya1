-- Migration: Create projects table
-- Description: Create the projects table with all project-related fields

CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Basic Info
    title VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(255) UNIQUE,
    
    -- Visibility & Access
    visibility VARCHAR(20) NOT NULL DEFAULT 'private',
    
    -- Project Status
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    
    -- Creator
    creator_id UUID NOT NULL,
    creator_email VARCHAR(255),
    
    -- Schedule
    planned_start_date DATE,
    planned_finish_date DATE,
    actual_start_date DATE,
    actual_finish_date DATE,
    
    -- Budget
    budget DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'USD',
    
    -- Location
    location_lat DECIMAL(10,8),
    location_lng DECIMAL(11,8),
    location_address TEXT,
    
    -- Media
    cover_image_url TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata (flexible fields)
    metadata JSONB DEFAULT '{}',
    
    -- Search Vector
    search_vector tsvector GENERATED ALWAYS AS (
        to_tsvector('english', 
            coalesce(title, '') || ' ' || 
            coalesce(description, '') || ' ' || 
            coalesce(location_address, '')
        )
    ) STORED,
    
    -- Constraints
    CONSTRAINT valid_visibility CHECK (visibility IN ('public', 'private', 'hidden')),
    CONSTRAINT valid_status CHECK (status IN ('draft', 'active', 'completed', 'archived'))
);

-- Indexes
CREATE INDEX idx_projects_creator_id ON projects(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_visibility ON projects(visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_status ON projects(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_dates ON projects(planned_start_date, planned_finish_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_metadata ON projects USING GIN(metadata);
CREATE INDEX idx_projects_search ON projects USING GIN(search_vector);

-- Foreign key to users table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_projects_creator_id'
    ) THEN
        ALTER TABLE projects ADD CONSTRAINT fk_projects_creator_id 
            FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Trigger to update updated_at timestamp
CREATE TRIGGER trigger_update_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW
    EXECUTE FUNCTION update_users_updated_at();

-- Comments
COMMENT ON TABLE projects IS 'Projects table with scheduling, budget, and location information';
COMMENT ON COLUMN projects.id IS 'Unique project identifier';
COMMENT ON COLUMN projects.title IS 'Project title';
COMMENT ON COLUMN projects.visibility IS 'Project visibility: public, private, hidden';
COMMENT ON COLUMN projects.status IS 'Project status: draft, active, completed, archived';
COMMENT ON COLUMN projects.planned_start_date IS 'Planned start date';
COMMENT ON COLUMN projects.planned_finish_date IS 'Planned finish date';
COMMENT ON COLUMN projects.budget IS 'Project budget';
COMMENT ON COLUMN projects.location_lat IS 'Latitude for project location';
COMMENT ON COLUMN projects.location_lng IS 'Longitude for project location';
