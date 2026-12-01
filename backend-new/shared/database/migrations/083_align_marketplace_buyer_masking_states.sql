ALTER TABLE resource_transactions
  DROP CONSTRAINT IF EXISTS resource_transactions_buyer_masking_valid;

ALTER TABLE resource_transactions
  ALTER COLUMN buyer_masking SET DEFAULT 'private';

UPDATE resource_transactions
SET buyer_masking = 'private'
WHERE buyer_masking = 'masked';

ALTER TABLE resource_transactions
  ADD CONSTRAINT resource_transactions_buyer_masking_valid
  CHECK (buyer_masking IN ('public', 'private', 'pending', 'rejected'));
