-- 109_add_views_count_to_posts.sql
-- Fix: smart-post.service.ts inserts views_count into posts; column was missing.

ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;