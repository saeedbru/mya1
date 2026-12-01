-- Migration: Extend projects table
-- Description: Add legacy domain fields, structured address, JSONB arrays, schedule, ACL, assignment, team

BEGIN;

-- Basic info
ALTER TABLE projects ADD COLUMN IF NOT EXISTS projectname VARCHAR(255);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS project_domain VARCHAR(100);

-- Structured address
ALTER TABLE projects ADD COLUMN IF NOT EXISTS structured_address JSONB DEFAULT '{"country":"","city":"","addressLine":""}';

-- Media / docs
ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_album JSONB DEFAULT '[]';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]';

-- ACL
ALTER TABLE projects ADD COLUMN IF NOT EXISTS acl JSONB DEFAULT '{"view":[],"edit":[],"delete":[]}';

-- Assignment (single assignee/masking)
ALTER TABLE projects ADD COLUMN IF NOT EXISTS assignment JSONB DEFAULT '{"status":"pending","masking":"private","updatedAt":""}';

-- Schedule
ALTER TABLE projects ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '{
  "plannedStartDate":null,
  "plannedFinishDate":null,
  "milestones":[],
  "tasks":[],
  "current":"planned",
  "baseline":{},
  "actuals":{},
  "lastUpdatedAt":"",
  "activityDateMap":{},
  "activityMilestoneMap":{},
  "baselineVersion":1,
  "percentComplete":0,
  "spi":null,
  "sv":null
}';

-- Team
ALTER TABLE projects ADD COLUMN IF NOT EXISTS team JSONB DEFAULT '[]';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_projects_structured_address ON projects USING GIN(structured_address);
CREATE INDEX IF NOT EXISTS idx_projects_image_album ON projects USING GIN(image_album);
CREATE INDEX IF NOT EXISTS idx_projects_documents ON projects USING GIN(documents);
CREATE INDEX IF NOT EXISTS idx_projects_acl ON projects USING GIN(acl);
CREATE INDEX IF NOT EXISTS idx_projects_assignment ON projects USING GIN(assignment);
CREATE INDEX IF NOT EXISTS idx_projects_schedule ON projects USING GIN(schedule);
CREATE INDEX IF NOT EXISTS idx_projects_team ON projects USING GIN(team);

COMMENT ON COLUMN projects.projectname IS 'Project display name';
COMMENT ON COLUMN projects.project_domain IS 'Project domain/region';
COMMENT ON COLUMN projects.structured_address IS 'Structured address components';
COMMENT ON COLUMN projects.image_album IS 'Album images for project';
COMMENT ON COLUMN projects.documents IS 'Project documents';
COMMENT ON COLUMN projects.acl IS 'Access control lists';
COMMENT ON COLUMN projects.assignment IS 'Assignee / masking info';
COMMENT ON COLUMN projects.schedule IS 'Schedule JSON with milestones and tasks';
COMMENT ON COLUMN projects.team IS 'Team members';

COMMIT;
