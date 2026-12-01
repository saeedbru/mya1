-- Migration: Create documents table
-- Description: Standalone documents table linked to projects, activities, and resources

CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
    resource_id UUID REFERENCES resources(id) ON DELETE CASCADE,
    file_url TEXT NOT NULL,
    title VARCHAR(500) NOT NULL,
    visibility VARCHAR(20) DEFAULT 'public',
    viewers TEXT[] DEFAULT '{}',
    uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_documents_project_id ON documents(project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_activity_id ON documents(activity_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_resource_id ON documents(resource_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by ON documents(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE documents IS 'Standalone documents linked to projects, activities, or resources';
COMMENT ON COLUMN documents.visibility IS 'Document visibility: public, private';
COMMENT ON COLUMN documents.viewers IS 'List of user IDs who can view private documents';
