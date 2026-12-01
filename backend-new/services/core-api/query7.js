const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

const userId = '1d6cfc1e-4308-48e2-9760-6439c4fdb810';

pool.query(`
  SELECT a.id, a.title, a.description, 
         COALESCE(
           a.planned_finish_date,
           NULLIF(a.metadata->>'finish_date', '')::date,
           NULLIF(a.metadata->>'end_date', '')::date
         ) as dueDate,
         a.status, a.project_id, a.metadata, a.parent_activity_id, 
         p.title as projectName,
         pa.title as parentActivityTitle
  FROM activities a
  LEFT JOIN projects p ON a.project_id = p.id
  LEFT JOIN activities pa ON a.parent_activity_id = pa.id
  WHERE a.deleted_at IS NULL
    AND COALESCE(
          a.planned_finish_date,
          NULLIF(a.metadata->>'finish_date', '')::date,
          NULLIF(a.metadata->>'end_date', '')::date
        ) IS NOT NULL
    AND COALESCE(
          a.planned_finish_date,
          NULLIF(a.metadata->>'finish_date', '')::date,
          NULLIF(a.metadata->>'end_date', '')::date
        ) >= CURRENT_DATE
    AND (
      a.creator_id = $1 
      OR a.metadata->'assignments' @> $2::jsonb
      OR (a.parent_activity_id IS NOT NULL AND pa.creator_id = $1)
      OR (a.parent_activity_id IS NOT NULL AND pa.metadata->'assignments' @> $2::jsonb)
    )
  ORDER BY COALESCE(
           a.planned_finish_date,
           NULLIF(a.metadata->>'finish_date', '')::date,
           NULLIF(a.metadata->>'end_date', '')::date
         ) ASC
  LIMIT 10`,
  [userId, JSON.stringify([{ targetUserId: userId }])]
).then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});