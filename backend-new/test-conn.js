// Set environment variables from .env file
process.env.DATABASE_HOST = 'localhost';
process.env.DATABASE_PORT = '5432';
process.env.DATABASE_NAME = 'a1platform';
process.env.DATABASE_USER = 'user';
process.env.DATABASE_PASSWORD = 'password';
process.env.NODE_ENV = 'development';

const { getDatabase } = require('./dist/shared/database/connection.js');

async function testConnection() {
  const db = getDatabase();
  try {
    const res = await db.query('SELECT NOW()');
    console.log('Time:', res.rows[0]);
  } catch (err) {
    console.error('Error:', err);
  }
}

testConnection();
