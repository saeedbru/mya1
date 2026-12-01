const moduleAlias = require('module-alias');
moduleAlias.addAlias('@shared', './shared/dist');
moduleAlias.addAlias('@core', './services/core-api/dist/src');

const { getDatabase } = require('@shared/database/connection');
const SmartPostService = require('@core/services/smart-post.service');

async function test() {
  const service = new SmartPostService();
  const db = getDatabase();
  const projectId = '2d3191be-4ea1-4093-ae22-a0b77420dd32';
  const projectResult = await db.query('SELECT * FROM projects WHERE id = $1', [projectId]);
  if (projectResult.rowCount === 0) {
    console.log('Project not found');
    return;
  }
  const project = projectResult.rows[0];
  console.log('Project:', { id: project.id, cover_image_url: project.cover_image_url, image_album: project.image_album, creatorId: project.creator_id });
  const result = await service.upsertEntityPost('project_updated', project, project.creator_id);
  if (result) {
    console.log('Upserted post:', { id: result.id, entityData: result.entity_data });
  } else {
    console.log('Failed to upsert post');
  }
}

test().catch(console.error);
