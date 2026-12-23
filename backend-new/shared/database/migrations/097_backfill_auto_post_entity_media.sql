-- 097_backfill_auto_post_entity_media.sql
-- Backfill auto-created entity posts with current entity cover/media.
-- Safe/idempotent: updates only entity-linked posts where stored media/cover differ.
-- Does not touch updated_at to avoid reordering feed for unchanged content.

-- Ensure columns exist (code expects cover_image_url on posts/post_versions)
ALTER TABLE posts ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE post_versions ADD COLUMN IF NOT EXISTS cover_image_url TEXT;


-- Projects (image_album column)
WITH project_media AS (
  SELECT
    pr.id AS entity_id,
    pr.cover_image_url,
    COALESCE((
      SELECT jsonb_agg(to_jsonb(val)) FROM (
        SELECT DISTINCT val FROM (
          SELECT CASE
            WHEN jsonb_typeof(elem) = 'string' THEN elem #>> '{}'
            WHEN jsonb_typeof(elem) = 'object' THEN COALESCE(elem->>'url', elem->>'file_url', elem->>'src', '')
            ELSE ''
          END AS val
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(pr.image_album) = 'array' THEN pr.image_album
              ELSE '[]'::jsonb
            END
          ) elem
          UNION ALL
          SELECT mf.file_url AS val
          FROM media_files mf
          WHERE mf.project_id = pr.id AND mf.deleted_at IS NULL AND mf.file_url IS NOT NULL AND mf.file_url <> ''
        ) s
        WHERE val IS NOT NULL AND val <> ''
      ) t
    ), '[]'::jsonb) AS media_urls
  FROM projects pr
  WHERE pr.deleted_at IS NULL
)
UPDATE posts p
SET
  cover_image_url = pm.cover_image_url,
  media_urls = pm.media_urls,
  entity_data = jsonb_set(
    jsonb_set(COALESCE(p.entity_data, '{}'::jsonb), '{cover_image_url}', to_jsonb(pm.cover_image_url)),
    '{media_urls}', pm.media_urls
  )
FROM project_media pm
WHERE p.entity_type = 'project'
  AND p.entity_id = pm.entity_id
  AND p.deleted_at IS NULL
  AND (
    COALESCE(p.cover_image_url, '') IS DISTINCT FROM COALESCE(pm.cover_image_url, '')
    OR COALESCE(p.media_urls, '[]'::jsonb) IS DISTINCT FROM pm.media_urls
    OR COALESCE(p.entity_data->>'cover_image_url', '') IS DISTINCT FROM COALESCE(pm.cover_image_url, '')
    OR COALESCE(p.entity_data->'media_urls', '[]'::jsonb) IS DISTINCT FROM pm.media_urls
  );

-- Activities (image_album stored in metadata.image_album)
WITH activity_media AS (
  SELECT
    a.id AS entity_id,
    a.cover_image_url,
    COALESCE((
      SELECT jsonb_agg(to_jsonb(val)) FROM (
        SELECT DISTINCT val FROM (
          SELECT CASE
            WHEN jsonb_typeof(elem) = 'string' THEN elem #>> '{}'
            WHEN jsonb_typeof(elem) = 'object' THEN COALESCE(elem->>'url', elem->>'file_url', elem->>'src', '')
            ELSE ''
          END AS val
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(a.metadata->'image_album') = 'array' THEN a.metadata->'image_album'
              ELSE '[]'::jsonb
            END
          ) elem
          UNION ALL
          SELECT mf.file_url AS val
          FROM media_files mf
          WHERE mf.activity_id = a.id AND mf.deleted_at IS NULL AND mf.file_url IS NOT NULL AND mf.file_url <> ''
        ) s
        WHERE val IS NOT NULL AND val <> ''
      ) t
    ), '[]'::jsonb) AS media_urls
  FROM activities a
  WHERE a.deleted_at IS NULL
)
UPDATE posts p
SET
  cover_image_url = am.cover_image_url,
  media_urls = am.media_urls,
  entity_data = jsonb_set(
    jsonb_set(COALESCE(p.entity_data, '{}'::jsonb), '{cover_image_url}', to_jsonb(am.cover_image_url)),
    '{media_urls}', am.media_urls
  )
FROM activity_media am
WHERE p.entity_type = 'activity'
  AND p.entity_id = am.entity_id
  AND p.deleted_at IS NULL
  AND (
    COALESCE(p.cover_image_url, '') IS DISTINCT FROM COALESCE(am.cover_image_url, '')
    OR COALESCE(p.media_urls, '[]'::jsonb) IS DISTINCT FROM am.media_urls
    OR COALESCE(p.entity_data->>'cover_image_url', '') IS DISTINCT FROM COALESCE(am.cover_image_url, '')
    OR COALESCE(p.entity_data->'media_urls', '[]'::jsonb) IS DISTINCT FROM am.media_urls
  );

-- Resources (image_album/images columns)
WITH resource_media AS (
  SELECT
    r.id AS entity_id,
    r.cover_image_url,
    COALESCE((
      SELECT jsonb_agg(to_jsonb(val)) FROM (
        SELECT DISTINCT val FROM (
          SELECT CASE
            WHEN jsonb_typeof(elem) = 'string' THEN elem #>> '{}'
            WHEN jsonb_typeof(elem) = 'object' THEN COALESCE(elem->>'url', elem->>'file_url', elem->>'src', '')
            ELSE ''
          END AS val
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(r.image_album) = 'array' THEN r.image_album
              ELSE '[]'::jsonb
            END
          ) elem
          UNION ALL
          SELECT CASE
            WHEN jsonb_typeof(elem) = 'string' THEN elem #>> '{}'
            WHEN jsonb_typeof(elem) = 'object' THEN COALESCE(elem->>'url', elem->>'file_url', elem->>'src', '')
            ELSE ''
          END AS val
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(r.images) = 'array' THEN r.images
              ELSE '[]'::jsonb
            END
          ) elem
          UNION ALL
          SELECT mf.file_url AS val
          FROM media_files mf
          WHERE mf.resource_id = r.id AND mf.deleted_at IS NULL AND mf.file_url IS NOT NULL AND mf.file_url <> ''
        ) s
        WHERE val IS NOT NULL AND val <> ''
      ) t
    ), '[]'::jsonb) AS media_urls
  FROM resources r
  WHERE r.deleted_at IS NULL
)
UPDATE posts p
SET
  cover_image_url = rm.cover_image_url,
  media_urls = rm.media_urls,
  entity_data = jsonb_set(
    jsonb_set(COALESCE(p.entity_data, '{}'::jsonb), '{cover_image_url}', to_jsonb(rm.cover_image_url)),
    '{media_urls}', rm.media_urls
  )
FROM resource_media rm
WHERE p.entity_type = 'resource'
  AND p.entity_id = rm.entity_id
  AND p.deleted_at IS NULL
  AND (
    COALESCE(p.cover_image_url, '') IS DISTINCT FROM COALESCE(rm.cover_image_url, '')
    OR COALESCE(p.media_urls, '[]'::jsonb) IS DISTINCT FROM rm.media_urls
    OR COALESCE(p.entity_data->>'cover_image_url', '') IS DISTINCT FROM COALESCE(rm.cover_image_url, '')
    OR COALESCE(p.entity_data->'media_urls', '[]'::jsonb) IS DISTINCT FROM rm.media_urls
  );
