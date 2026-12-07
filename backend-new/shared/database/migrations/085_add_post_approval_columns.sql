-- Migration: Add approval columns to posts table
-- Description: Add approval workflow columns for smart posts

BEGIN;

-- Add approval columns
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'pending_approval';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Update existing active posts to approved
UPDATE posts 
SET approval_status = 'approved', 
    approved_at = created_at,
    approved_by = user_id
WHERE status = 'active' 
  AND approval_status = 'pending_approval';

-- Update existing deleted/rejected posts
UPDATE posts 
SET approval_status = 'rejected',
    rejected_at = deleted_at
WHERE status IN ('deleted', 'rejected')
  AND approval_status = 'pending_approval';

-- Indexes for approval queries
CREATE INDEX IF NOT EXISTS idx_posts_approval ON posts(approval_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_primary_role ON posts(entity_type, entity_id, approval_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_posts_pending_approval ON posts(approval_status, entity_type, entity_id) WHERE approval_status = 'pending_approval' AND deleted_at IS NULL;

COMMIT;