-- Migration: Extend activities table
-- Description: Add legacy activity fields, documents, ACL, coordinator, image album

BEGIN;

-- Basic info
ALTER TABLE activities ADD COLUMN IF NOT EXISTS activityname VARCHAR(255);

-- Dates
ALTER TABLE activities ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS finish_date DATE;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS end_date DATE;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS date DATE;

-- Coordinator
ALTER TABLE activities ADD COLUMN IF NOT EXISTS coordinator VARCHAR(255);
ALTER TABLE activities ADD COLUMN IF NOT EXISTS coordinator_id UUID;

-- Media / docs
ALTER TABLE activities ADD COLUMN IF NOT EXISTS image_album JSONB DEFAULT '[]';
ALTER TABLE activities ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]';

-- ACL
ALTER TABLE activities ADD COLUMN IF NOT EXISTS acl JSONB DEFAULT '{"view":[],"edit":[],"delete":[]}';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_activities_start_date ON activities(start_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_finish_date ON activities(finish_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_end_date ON activities(end_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_coordinator_id ON activities(coordinator_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_activities_image_album ON activities USING GIN(image_album);
CREATE INDEX IF NOT EXISTS idx_activities_documents ON activities USING GIN(documents);
CREATE INDEX IF NOT EXISTS idx_activities_acl ON activities USING GIN(acl);

COMMENT ON COLUMN activities.activityname IS 'Activity display name';
COMMENT ON COLUMN activities.start_date IS 'Activity start date';
COMMENT ON COLUMN activities.finish_date IS 'Activity planned finish date';
COMMENT ON COLUMN activities.end_date IS 'Activity actual end date';
COMMENT ON COLUMN activities.date IS 'Activity reference date';
COMMENT ON COLUMN activities.coordinator IS 'Coordinator name';
COMMENT ON COLUMN activities.coordinator_id IS 'Coordinator user id';
COMMENT ON COLUMN activities.image_album IS 'Activity images';
COMMENT ON COLUMN activities.documents IS 'Activity documents';
COMMENT ON COLUMN activities.acl IS 'Access control lists';

COMMIT;
