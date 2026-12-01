const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'user', password: 'password', database: 'a1platform', port: 5432 });

pool.query(`
  SELECT id, name, username, email FROM users WHERE name ILIKE '%saeed%' OR username ILIKE '%saeed%';
`).then(r => {
  console.log(JSON.stringify(r.rows, null, 2));
  pool.end();
}).catch(e => {
  console.error(e);
  pool.end();
});