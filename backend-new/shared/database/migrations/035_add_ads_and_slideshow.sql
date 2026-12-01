-- Migration: Add ads and slideshow management
-- Description: Create tables for ads and slideshow management

-- Create ads table
CREATE TABLE IF NOT EXISTS ads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url VARCHAR(500) NOT NULL,
    link_url VARCHAR(500),
    start_date TIMESTAMP WITH TIME ZONE,
    end_date TIMESTAMP WITH TIME ZONE,
    views INTEGER DEFAULT 0,
    clicks INTEGER DEFAULT 0,
    position INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'
);

-- Indexes for ads
CREATE INDEX IF NOT EXISTS idx_ads_active ON ads(is_active) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ads_position ON ads(position) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ads_dates ON ads(start_date, end_date) WHERE deleted_at IS NULL;

-- Create slideshow table
CREATE TABLE IF NOT EXISTS slideshow (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename VARCHAR(255) NOT NULL,
    url VARCHAR(500) NOT NULL,
    title VARCHAR(255),
    description TEXT,
    position INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}'
);

-- Indexes for slideshow
CREATE INDEX IF NOT EXISTS idx_slideshow_active ON slideshow(is_active) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_slideshow_position ON slideshow(position) WHERE deleted_at IS NULL;

-- Trigger to update updated_at timestamp for ads
CREATE OR REPLACE FUNCTION update_ads_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_ads_updated_at
    BEFORE UPDATE ON ads
    FOR EACH ROW
    EXECUTE FUNCTION update_ads_updated_at();

-- Trigger to update updated_at timestamp for slideshow
CREATE OR REPLACE FUNCTION update_slideshow_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_slideshow_updated_at
    BEFORE UPDATE ON slideshow
    FOR EACH ROW
    EXECUTE FUNCTION update_slideshow_updated_at();

-- Comments
COMMENT ON TABLE ads IS 'Advertisements with view/click tracking and scheduling';
COMMENT ON TABLE slideshow IS 'Slideshow images for homepage/landing page';
COMMENT ON COLUMN ads.views IS 'Number of times the ad was viewed';
COMMENT ON COLUMN ads.clicks IS 'Number of times the ad was clicked';
COMMENT ON COLUMN ads.position IS 'Display order/position';
COMMENT ON COLUMN slideshow.position IS 'Display order in slideshow';
