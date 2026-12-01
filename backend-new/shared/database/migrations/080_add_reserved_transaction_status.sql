-- Track marketplace reservations in transaction history.
ALTER TABLE resource_transactions
  DROP CONSTRAINT IF EXISTS valid_transaction_status;

ALTER TABLE resource_transactions
  ADD CONSTRAINT valid_transaction_status
  CHECK (status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled', 'reserved'));
