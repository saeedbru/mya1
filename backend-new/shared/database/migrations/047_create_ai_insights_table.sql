-- Migration: Create ai_insights table
-- Description: Cache for AI-generated insights on entities

CREATE TABLE IF NOT EXISTS ai_insights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    insights JSONB DEFAULT '[]',
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_insights_entity ON ai_insights(entity_type, entity_id);

COMMENT ON TABLE ai_insights IS 'Cache for AI-generated insights on entities';
COMMENT ON COLUMN ai_insights.entity_type IS 'Type of entity: project, activity, resource';
COMMENT ON COLUMN ai_insights.insights IS 'Array of AI-generated insights';
