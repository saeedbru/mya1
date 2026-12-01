-- Track how many marketplace units each transaction row represents.
ALTER TABLE resource_transactions
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;

ALTER TABLE resource_transactions
  ADD CONSTRAINT resource_transactions_quantity_positive CHECK (quantity > 0);
