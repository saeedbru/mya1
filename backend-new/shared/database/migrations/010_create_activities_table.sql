-- Migration: Create activities table
-- Description: Create the activities table with all activity-related fields

CREATE TABLE IF NOT EXISTS activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Project Association
    project_id UUID,
    
    -- Basic Info
    title VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(255),
    
    -- Visibility & Access
    visibility VARCHAR(20) NOT NULL DEFAULT 'private',
    
    -- Activity Status
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    
    -- Creator
    creator_id UUID NOT NULL,
    creator_email VARCHAR(255),
    
    -- Schedule
    planned_start_date DATE,
    planned_finish_date DATE,
    actual_start_date DATE,
    actual_finish_date DATE,
    
    -- Hierarchy
    parent_activity_id UUID,
    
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
    
    -- Metadata (includes schedule/tasks as JSONB)
    metadata JSONB DEFAULT '{}',
    
    -- Search Vector
    search_vector tsvector GENERATED ALWAYS AS (
        to_tsvector('english', 
            coalesce(title, '') || ' ' || 
            coalesce(description, '')
        )
    ) STORED,
    
    -- Constraints
    CONSTRAINT valid_visibility CHECK (visibility IN ('public', 'private', 'hidden')),
    CONSTRAINT valid_status CHECK (status IN ('draft', 'active', 'completed', 'archived'))
);

-- Indexes
CREATE INDEX idx_activities_project_id ON activities(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_creator_id ON activities(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_parent_id ON activities(parent_activity_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_visibility ON activities(visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_status ON activities(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_dates ON activities(planned_start_date, planned_finish_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_activities_metadata ON activities USING GIN(metadata);
CREATE INDEX idx_activities_search ON activities USING GIN(search_vector);

-- Foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_activities_project_id'
    ) THEN
        ALTER TABLE activities ADD CONSTRAINT fk_activities_project_id 
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_activities_creator_id'
    ) THEN
        ALTER TABLE activities ADD CONSTRAINT fk_activities_creator_id 
            FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_activities_parent_id'
    ) THEN
        ALTER TABLE activities ADD CONSTRAINT fk_activities_parent_id 
            FOREIGN KEY (parent_activity_id) REFERENCES activities(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Trigger to update updated_at timestamp
CREATE TRIGGER trigger_update_activities_updated_at
    BEFORE UPDATE ON activities
    FOR EACH ROW
    EXECUTE FUNCTION update_users_updated_at();

-- Comments
COMMENT ON TABLE activities IS 'Activities table with scheduling and hierarchy support';
COMMENT ON COLUMN activities.project_id IS 'Associated project ID';
COMMENT ON COLUMN activities.parent_activity_id IS 'Parent activity ID for hierarchy';
COMMENT ON COLUMN activities.status IS 'Activity status: draft, active, completed, archived';
