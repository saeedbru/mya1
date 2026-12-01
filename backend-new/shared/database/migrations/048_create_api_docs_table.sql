-- Migration: Create api_docs table
-- Description: Dynamic API reference documentation

CREATE TABLE IF NOT EXISTS api_docs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    path VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    description TEXT,
    parameters JSONB DEFAULT '[]',
    request_body JSONB,
    responses JSONB DEFAULT '[]',
    category VARCHAR(100),
    sort_order INTEGER DEFAULT 0,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_docs_path ON api_docs(path);
CREATE INDEX IF NOT EXISTS idx_api_docs_method ON api_docs(method);
CREATE INDEX IF NOT EXISTS idx_api_docs_category ON api_docs(category);
CREATE INDEX IF NOT EXISTS idx_api_docs_public ON api_docs(is_public) WHERE is_public = TRUE;

COMMENT ON TABLE api_docs IS 'Dynamic API reference documentation';
COMMENT ON COLUMN api_docs.path IS 'API endpoint path';
COMMENT ON COLUMN api_docs.method IS 'HTTP method: GET, POST, PUT, DELETE, PATCH';
COMMENT ON COLUMN api_docs.parameters IS 'Array of parameter definitions';
COMMENT ON COLUMN api_docs.responses IS 'Array of possible response definitions';
