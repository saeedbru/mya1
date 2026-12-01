-- Direct sales recorded by the resource owner may not have a marketplace buyer account.
ALTER TABLE resource_transactions
  ALTER COLUMN buyer_id DROP NOT NULL;
