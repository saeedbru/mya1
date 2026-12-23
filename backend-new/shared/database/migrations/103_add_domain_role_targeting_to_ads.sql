-- 103_add_domain_role_targeting_to_ads.sql
ALTER TABLE ads
  ADD COLUMN IF NOT EXISTS target_domains TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS target_roles TEXT[] NOT NULL DEFAULT '{}';
