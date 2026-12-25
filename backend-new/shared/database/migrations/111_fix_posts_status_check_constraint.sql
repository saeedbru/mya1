-- 111_fix_posts_status_check_constraint.sql
-- Fix: smart-post.service.ts sets status to 'pending_approval' (and 'rejected'),
-- but valid_post_status (064) only allowed ('draft','active','published','archived','deleted').
-- Expand constraint to include statuses actually used by code. Keep all previously allowed values.

ALTER TABLE posts DROP CONSTRAINT IF EXISTS valid_post_status;

ALTER TABLE posts
  ADD CONSTRAINT valid_post_status
  CHECK (status IN ('draft', 'active', 'published', 'archived', 'deleted', 'pending_approval', 'rejected'));