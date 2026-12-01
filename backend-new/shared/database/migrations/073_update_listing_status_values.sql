-- Migration: Update listing_status constraint values
-- Description: Rename listing status values from listed/not_listed to for_sale/not_for_sale

BEGIN;

ALTER TABLE resources DROP CONSTRAINT IF EXISTS valid_listing_status;

UPDATE resources SET listing_status = 'for_sale' WHERE listing_status IN ('listed', 'reserved', 'sold');
UPDATE resources SET listing_status = 'not_for_sale' WHERE listing_status = 'not_listed';

ALTER TABLE resources ADD CONSTRAINT valid_listing_status
    CHECK (listing_status IN ('not_for_sale', 'for_sale'));

COMMIT;