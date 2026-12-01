const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

const userId = '1d6cfc1e-4308-48e2-9760-6439c4fdb810';

pool.query(`
  SELECT a.id, a.title, a.description, 
         a.planned_finish_date,
         a.metadata->>'finish_date' as finish_date,
         a.metadata->>'end_date' as end_date,
         a.status, a.project_id, a.metadata, a.parent_activity_id, 
         p.title as projectName,
         pa.title as parentActivityTitle
  FROM activities a
  LEFT JOIN projects p ON a.project_id = p.id
  LEFT JOIN activities pa ON a.parent_activity_id = pa.id
  WHERE a.deleted_at IS NULL
    AND a.id = 'ad668419-a729-472a-8b70-e6498e1560d8';
`).then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});