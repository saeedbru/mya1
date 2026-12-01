-- Migration: Create resources table
-- Description: Create the resources table with all resource-related fields

CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Basic Info
    title VARCHAR(255) NOT NULL,
    description TEXT,
    description_fa TEXT,
    slug VARCHAR(255),
    
    -- Resource Type
    type VARCHAR(50),
    
    -- Visibility & Access
    visibility VARCHAR(20) NOT NULL DEFAULT 'private',
    
    -- Resource Status
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    
    -- Creator
    creator_id UUID NOT NULL,
    creator_email VARCHAR(255),
    
    -- File/Link Info
    file_url TEXT,
    file_size BIGINT,
    file_mime_type VARCHAR(100),
    external_url TEXT,
    
    -- Project Association
    project_id UUID,
    activity_id UUID,
    
    -- Media
    cover_image_url TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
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
CREATE INDEX idx_resources_creator_id ON resources(creator_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_project_id ON resources(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_activity_id ON resources(activity_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_type ON resources(type) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_visibility ON resources(visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_resources_metadata ON resources USING GIN(metadata);
CREATE INDEX idx_resources_search ON resources USING GIN(search_vector);

-- Foreign keys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_resources_creator_id'
    ) THEN
        ALTER TABLE resources ADD CONSTRAINT fk_resources_creator_id 
            FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_resources_project_id'
    ) THEN
        ALTER TABLE resources ADD CONSTRAINT fk_resources_project_id 
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_resources_activity_id'
    ) THEN
        ALTER TABLE resources ADD CONSTRAINT fk_resources_activity_id 
            FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Trigger to update updated_at timestamp
CREATE TRIGGER trigger_update_resources_updated_at
    BEFORE UPDATE ON resources
    FOR EACH ROW
    EXECUTE FUNCTION update_users_updated_at();

-- Comments
COMMENT ON TABLE resources IS 'Resources table for documents, images, videos, links, and tools';
COMMENT ON COLUMN resources.type IS 'Resource type: document, image, video, link, tool';
COMMENT ON COLUMN resources.file_url IS 'URL to stored file';
COMMENT ON COLUMN resources.external_url IS 'External link URL';
COMMENT ON COLUMN resources.project_id IS 'Associated project ID';
COMMENT ON COLUMN resources.activity_id IS 'Associated activity ID';
