// Set environment variables from .env file
process.env.DATABASE_HOST = "localhost";
process.env.DATABASE_PORT = "5432";
process.env.DATABASE_NAME = "a1platform";
process.env.DATABASE_USER = "user";
process.env.DATABASE_PASSWORD = "password";
process.env.NODE_ENV = "development";

const { getDatabase } = require("./dist/shared/database/connection.js");

async function updateProjectDirect() {
  const db = getDatabase();
  const projectId = "2d3191be-4ea1-4093-ae22-a0b77420dd32";
  const query = `UPDATE projects SET projectname = 'PROJECT 2', title = 'PROJECT 2' WHERE id = '${projectId}'`;
  console.log("Query:", query);
  try {
    const result = await db.query(query);
    console.log("Update result:", result.rowCount);
  } catch (err) {
    console.error("Error:", err);
  }
}

updateProjectDirect();
