ALTER TABLE resource_transactions
  ADD COLUMN IF NOT EXISTS buyer_masking VARCHAR(10) NOT NULL DEFAULT 'private';

ALTER TABLE resource_transactions
  ADD CONSTRAINT resource_transactions_buyer_masking_valid
  CHECK (buyer_masking IN ('public', 'private', 'pending', 'rejected'));
