const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

pool.query(`
  SELECT a.id, a.title, a.metadata->'schedule'->'tasks' as tasks
  FROM activities a
  WHERE a.deleted_at IS NULL
    AND a.metadata->'schedule'->'tasks' IS NOT NULL;
`).then(r => {
  r.rows.forEach(row => {
    if (row.tasks) {
      const tasks = Array.isArray(row.tasks) ? row.tasks : JSON.parse(row.tasks);
      tasks.forEach(task => {
        console.log(`Activity: ${row.title}, Task: ${task.name}, Status: ${task.status}`);
      });
    }
  });
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});