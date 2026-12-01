-- Keep marketplace stock totals consistent for existing resources.
UPDATE resources
SET sold_count = GREATEST(COALESCE(sold_count, 0), 0),
    available_count = GREATEST(COALESCE(available_count, 0), 0),
    offered_count = GREATEST(COALESCE(available_count, 0), 0) + GREATEST(COALESCE(sold_count, 0), 0);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'resources_marketplace_counts_check'
      AND conrelid = 'resources'::regclass
  ) THEN
    ALTER TABLE resources
      ADD CONSTRAINT resources_marketplace_counts_check
      CHECK (
        offered_count >= 0
        AND sold_count >= 0
        AND available_count >= 0
        AND offered_count = available_count + sold_count
      );
  END IF;
END $$;
