const { getDatabase } = require('./dist/shared/database/connection.js');

async function testEnv() {
  const db = getDatabase();
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  console.log('DB_HOST:', process.env.DATABASE_HOST);
}

testEnv().catch(console.error);
