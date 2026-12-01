-- Migration: Create resource marketplace tables
-- Description: Add listing fields to resources and create resource_transactions for buy/sell

BEGIN;

ALTER TABLE resources ADD COLUMN IF NOT EXISTS listing_price NUMERIC(12, 2);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS listing_currency VARCHAR(3) DEFAULT 'USD';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS listing_status VARCHAR(20) DEFAULT 'not_for_sale';
ALTER TABLE resources ADD COLUMN IF NOT EXISTS listing_notes TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'valid_listing_status'
    ) THEN
        ALTER TABLE resources ADD CONSTRAINT valid_listing_status
            CHECK (listing_status IN ('not_for_sale', 'for_sale'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS resource_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID NOT NULL,
    seller_id UUID NOT NULL,
    buyer_id UUID NOT NULL,
    price NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT valid_transaction_status CHECK (status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_resource_transactions_resource_id ON resource_transactions(resource_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resource_transactions_seller_id ON resource_transactions(seller_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resource_transactions_buyer_id ON resource_transactions(buyer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_resource_transactions_status ON resource_transactions(status) WHERE deleted_at IS NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_resource_transactions_resource_id'
    ) THEN
        ALTER TABLE resource_transactions ADD CONSTRAINT fk_resource_transactions_resource_id
            FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_resource_transactions_seller_id'
    ) THEN
        ALTER TABLE resource_transactions ADD CONSTRAINT fk_resource_transactions_seller_id
            FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_resource_transactions_buyer_id'
    ) THEN
        ALTER TABLE resource_transactions ADD CONSTRAINT fk_resource_transactions_buyer_id
            FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE TRIGGER trigger_update_resource_transactions_updated_at
    BEFORE UPDATE ON resource_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_users_updated_at();

COMMENT ON COLUMN resources.listing_price IS 'Price when listed for sale';
COMMENT ON COLUMN resources.listing_currency IS 'Currency code for listing price';
COMMENT ON COLUMN resources.listing_status IS 'Marketplace listing status: not_for_sale, for_sale';
COMMENT ON COLUMN resources.listing_notes IS 'Additional notes for marketplace listing';
COMMENT ON TABLE resource_transactions IS 'Buy/sell transactions for marketplace resources';
