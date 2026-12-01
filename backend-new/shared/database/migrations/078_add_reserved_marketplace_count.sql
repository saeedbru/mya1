-- Track reserved stock separately and include it in the resource count invariant.
ALTER TABLE resources
  ADD COLUMN IF NOT EXISTS reserved_count INTEGER NOT NULL DEFAULT 0;

UPDATE resources
SET reserved_count = GREATEST(COALESCE(reserved_count, 0), 0),
    sold_count = GREATEST(COALESCE(sold_count, 0), 0),
    available_count = GREATEST(COALESCE(available_count, 0), 0),
    offered_count = GREATEST(COALESCE(available_count, 0), 0)
                    + GREATEST(COALESCE(sold_count, 0), 0)
                    + GREATEST(COALESCE(reserved_count, 0), 0);

ALTER TABLE resources DROP CONSTRAINT IF EXISTS resources_marketplace_counts_check;
ALTER TABLE resources ADD CONSTRAINT resources_marketplace_counts_check
  CHECK (
    offered_count >= 0
    AND sold_count >= 0
    AND reserved_count >= 0
    AND available_count >= 0
    AND offered_count = available_count + sold_count + reserved_count
  );
UPDATE resources
SET listing_status = 'not_for_sale'
WHERE available_count = 0;
