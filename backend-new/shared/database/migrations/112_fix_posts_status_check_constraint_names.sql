-- 112_fix_posts_status_check_constraint_names.sql
-- Fix: 111 dropped 'valid_post_status' but the original constraint from 013 is named 'valid_status'.
-- On DBs where 111 ran but 'valid_status' remained (or 111 never ran), inserts with
-- status 'pending_approval' fail with "violates check constraint \"valid_status\"".
-- Drop both names and recreate a single canonical constraint covering statuses used by code.

ALTER TABLE posts DROP CONSTRAINT IF EXISTS valid_status;
ALTER TABLE posts DROP CONSTRAINT IF EXISTS valid_post_status;

ALTER TABLE posts
  ADD CONSTRAINT valid_post_status
  CHECK (status IN ('draft', 'active', 'published', 'archived', 'deleted', 'pending_approval', 'rejected'));
