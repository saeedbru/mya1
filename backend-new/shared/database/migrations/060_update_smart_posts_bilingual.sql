-- Migration: Update existing smart posts with bilingual content
-- Description: Regenerate content_fa and content_en for smart posts using i18n translations
-- Note: This migration is for reference. The actual regeneration is done via the Node.js script.

BEGIN;

-- For now, update content_fa for posts that have NULL content_fa but have content
-- This at least ensures Persian users see something (will show English as fallback)
UPDATE posts 
SET content_fa = content 
WHERE content_fa IS NULL 
  AND content IS NOT NULL
  AND entity_id IS NOT NULL;

-- Also ensure content_en is set
UPDATE posts 
SET content_en = content 
WHERE content_en IS NULL 
  AND content IS NOT NULL
  AND entity_id IS NOT NULL;

COMMIT;

-- To fully regenerate with proper translations, run:
-- node scripts/regenerate-smart-posts.js