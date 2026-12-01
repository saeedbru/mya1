const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

const userId = '1d6cfc1e-4308-48e2-9760-6439c4fdb810';

pool.query(`
  WITH user_activities AS (
    SELECT a.id, a.title, a.description, a.status, a.project_id, a.metadata, a.parent_activity_id,
           p.title as projectName,
           pa.title as parentActivityTitle,
           pa.metadata as parentMetadata
    FROM activities a
    LEFT JOIN projects p ON a.project_id = p.id
    LEFT JOIN activities pa ON a.parent_activity_id = pa.id
    WHERE a.deleted_at IS NULL
      AND (
        a.creator_id = $1 
        OR a.metadata->'assignments' @> $2::jsonb
        OR (a.parent_activity_id IS NOT NULL AND pa.creator_id = $1)
        OR (a.parent_activity_id IS NOT NULL AND pa.metadata->'assignments' @> $2::jsonb)
      )
  ),
  activity_tasks AS (
    SELECT 
      ua.id as activity_id,
      ua.title as activity_title,
      ua.description as activity_description,
      ua.status as activity_status,
      ua.project_id,
      ua.projectName,
      ua.parent_activity_id,
      ua.parentActivityTitle,
      ua.metadata,
      jsonb_array_elements(COALESCE(ua.metadata->'schedule'->'tasks', '[]'::jsonb)) as task
    FROM user_activities ua
  ),
  filtered_tasks AS (
    SELECT 
      activity_id,
      activity_title,
      activity_description,
      activity_status,
      project_id,
      projectName,
      parent_activity_id,
      parentActivityTitle,
      metadata,
      task->>'id' as task_id,
      task->>'name' as task_name,
      task->>'endDate' as task_end_date,
      task->>'status' as task_status,
      task->'assignees' as task_assignees
    FROM activity_tasks
    WHERE task->'assignees' @> $3::jsonb
      AND task->>'endDate' IS NOT NULL
  )
  SELECT 
    ft.task_id as id,
    ft.task_name as title,
    ft.activity_description as description,
    ft.task_end_date as dueDate,
    ft.task_status as status,
    ft.project_id,
    ft.projectName,
    ft.parent_activity_id,
    ft.parentActivityTitle,
    ft.metadata,
    ft.activity_title,
    ft.activity_id
  FROM filtered_tasks ft
  ORDER BY 
    CASE WHEN (ft.task_end_date)::date < CURRENT_DATE THEN 0 ELSE 1 END,
    (ft.task_end_date)::date ASC
  LIMIT 10`,
  [userId, JSON.stringify([{ targetUserId: userId }]), JSON.stringify([userId])]
).then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});