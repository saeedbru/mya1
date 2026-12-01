-- Migration: Add content_fa and content_en columns to posts table
-- Description: Support multilingual post content for smart posts

BEGIN;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS content_fa TEXT;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS content_en TEXT;

UPDATE posts SET content_fa = content, content_en = content WHERE content_fa IS NULL AND content_en IS NULL;

COMMIT;
