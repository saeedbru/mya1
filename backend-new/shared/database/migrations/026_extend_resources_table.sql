-- Migration: Extend resources table
-- Description: Add legacy resource fields, images array, users team array, ACL, assignment

BEGIN;

-- Basic info
ALTER TABLE resources ADD COLUMN IF NOT EXISTS servicename VARCHAR(255);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS provider VARCHAR(255);

-- Media / docs
ALTER TABLE resources ADD COLUMN IF NOT EXISTS image_album JSONB DEFAULT '[]';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]';

-- Team / assignees
ALTER TABLE resources ADD COLUMN IF NOT EXISTS users JSONB DEFAULT '[]';

-- ACL
ALTER TABLE resources ADD COLUMN IF NOT EXISTS acl JSONB DEFAULT '{"view":[],"edit":[],"delete":[]}';

-- Assignment
ALTER TABLE resources ADD COLUMN IF NOT EXISTS assignment JSONB DEFAULT '{"status":"pending","masking":"private","updatedAt":""}';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_resources_image_album ON resources USING GIN(image_album);
CREATE INDEX IF NOT EXISTS idx_resources_documents ON resources USING GIN(documents);
CREATE INDEX IF NOT EXISTS idx_resources_images ON resources USING GIN(images);
CREATE INDEX IF NOT EXISTS idx_resources_users ON resources USING GIN(users);
CREATE INDEX IF NOT EXISTS idx_resources_acl ON resources USING GIN(acl);
CREATE INDEX IF NOT EXISTS idx_resources_assignment ON resources USING GIN(assignment);

COMMENT ON COLUMN resources.servicename IS 'Display name for service/tool resources';
COMMENT ON COLUMN resources.provider IS 'Provider/vendor for external resources';
COMMENT ON COLUMN resources.image_album IS 'Resource images';
COMMENT ON COLUMN resources.documents IS 'Resource documents';
COMMENT ON COLUMN resources.images IS 'Additional image URLs';
COMMENT ON COLUMN resources.users IS 'Assigned users / team';
COMMENT ON COLUMN resources.acl IS 'Access control lists';
COMMENT ON COLUMN resources.assignment IS 'Assignee / masking info';

COMMIT;
