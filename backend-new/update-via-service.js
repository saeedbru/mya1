// Set environment variables from .env file
process.env.DATABASE_HOST = "localhost";
process.env.DATABASE_PORT = "5432";
process.env.DATABASE_NAME = "a1platform";
process.env.DATABASE_USER = "user";
process.env.DATABASE_PASSWORD = "password";
process.env.NODE_ENV = "development";

const path = require('path');
const __dirname = path.resolve();

const connectionPath = path.join(__dirname, 'shared', 'dist', 'database', 'connection.js');
const projectServicePath = path.join(__dirname, 'services', 'core-api', 'dist', 'src', 'services', 'project.service.js');

const { getDatabase } = require(connectionPath);
const ProjectService = require(projectServicePath);

async function updateProjectViaService() {
  const db = getDatabase();
  const projectService = new ProjectService(db);
  const projectId = "2d3191be-4ea1-4093-ae22-a0b77420dd32";
  const updateData = {
    projectname: "PROJECT 2",
    title: "PROJECT 2"
  };
  try {
    const updatedProject = await projectService.update(projectId, updateData);
    console.log("Updated project:", updatedProject);
  } catch (err) {
    console.error("Error updating project:", err);
  }
}

updateProjectViaService();
