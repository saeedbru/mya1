// Set environment variables from .env file
process.env.DATABASE_HOST = 'localhost';
process.env.DATABASE_PORT = '5432';
process.env.DATABASE_NAME = 'a1platform';
process.env.DATABASE_USER = 'user';
process.env.DATABASE_PASSWORD = 'password';
process.env.NODE_ENV = 'development';

const { getDatabase } = require('./dist/shared/database/connection.js');

async function updateProject() {
  const db = getDatabase();
  const projectId = '2d3191be-4ea1-4093-ae22-a0b77420dd32';
  const text = 'UPDATE projects SET projectname = , title =  WHERE id =  RETURNING *';
  const values = ['PROJECT 2', 'PROJECT 2', projectId];
  console.log('Query:', text);
  console.log('Values:', values);
  const result = await db.query(text, values);
  console.log('Update result:', result.rowCount);
  if (result.rowCount > 0) {
    console.log('Updated project:', result.rows[0]);
  } else {
    console.log('No project updated');
  }
}

updateProject().catch(console.error);
