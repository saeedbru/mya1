const { Pool } = require('pg');
const { getDatabase } = require('./dist/shared/database/connection');
const ProjectService = require('./dist/services/core-api/src/services/project.service');
const SmartPostService = require('./dist/services/core-api/src/services/smart-post.service');

async function test() {
  const db = getDatabase();
  const projectService = new ProjectService(db);
  const smartPostService = new SmartPostService();

  const projectId = '2d3191be-4ea1-4093-ae22-a0b77420dd32';
  const project = await projectService.getById(projectId);
  if (!project) {
    console.log('Project not found');
    return;
  }

  console.log('Project:', {
    id: project.id,
    cover_image_url: project.cover_image_url,
    image_album: project.image_album,
    creatorId: project.creatorId
  });

  const result = await smartPostService.upsertEntityPost('project_updated', project, project.creatorId);
  if (result) {
    console.log('Upserted post:', {
      id: result.id,
      entityData: result.entity_data
    });
  } else {
    console.log('Failed to upsert post');
  }
}

test().catch(console.error);
