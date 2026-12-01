const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

pool.query(`
  SELECT id, title, planned_finish_date, 
         metadata->>'finish_date' as finish_date, 
         metadata->>'end_date' as end_date, 
         metadata->'assignments' as assignments, 
         parent_activity_id 
  FROM activities 
  WHERE deleted_at IS NULL 
    AND (planned_finish_date IS NOT NULL 
         OR metadata->>'finish_date' IS NOT NULL 
         OR metadata->>'end_date' IS NOT NULL);
`).then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});