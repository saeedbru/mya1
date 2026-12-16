#!/usr/bin/env node
/**
 * Script to regenerate smart posts with bilingual content
 * Run with: node scripts/regenerate-smart-posts.js
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Load i18n translations
const faTranslations = JSON.parse(fs.readFileSync(path.join(__dirname, '../shared/i18n/fa.json'), 'utf8'));
const enTranslations = JSON.parse(fs.readFileSync(path.join(__dirname, '../shared/i18n/en.json'), 'utf8'));

// Simple i18n function
function t(key, locale, options = {}) {
  const translations = locale === 'fa' ? faTranslations : enTranslations;
  let message = key.split('.').reduce((obj, k) => obj?.[k], translations);
  
  if (!message) {
    // Fallback to English
    const fallback = key.split('.').reduce((obj, k) => obj?.[k], enTranslations);
    message = fallback || key;
  }
  
  if (options) {
    for (const [k, v] of Object.entries(options)) {
      message = message.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
    }
  }
  
  return message;
}

function getResourceLabel(locale, isDeliverable, title) {
  if (isDeliverable) {
    return title ? title : t('smartPost.resource_label_deliverable', locale);
  }
  return title ? title : t('smartPost.resource_label', locale);
}

function buildChangeDescription(changeDetails, author, locale) {
  if (!changeDetails) return '';
  
  const actor = author?.displayName || author?.display_name || author?.name || author?.username || author?.email || changeDetails.userName || changeDetails.userEmail || (locale === 'fa' ? 'یک کاربر' : 'A user');
  const role = changeDetails.role || (locale === 'fa' ? 'عضو تیم' : 'team member');
  const mediaUrl = changeDetails.mediaUrl;
  const documentTitle = changeDetails.documentTitle;
  const field = changeDetails.field;
  
  const action = changeDetails.action || '';
  
  switch (action) {
    case 'team_member_added':
      return t('smartPost.change.team_member_added', locale, { actor, role });
    case 'team_member_removed':
      return t('smartPost.change.team_member_removed', locale, { actor });
    case 'media_added':
      if (mediaUrl) {
        return t('smartPost.change.media_added', locale, { actor });
      }
      return t('smartPost.change.media_added_no_actor', locale);
    case 'media_removed':
      return t('smartPost.change.media_removed', locale, { actor });
    case 'media_changed':
      return t('smartPost.change.media_changed', locale, { actor });
    case 'cover_changed':
      return t('smartPost.change.cover_changed', locale, { actor });
    case 'cover_removed':
      return t('smartPost.change.cover_removed', locale, { actor });
    case 'schedule_updated':
      return t('smartPost.change.schedule_updated', locale, { actor });
    case 'milestone_added':
      return t('smartPost.change.milestone_added', locale, { actor });
    case 'milestone_updated':
      return t('smartPost.change.milestone_updated', locale, { actor });
    case 'milestone_removed':
      return t('smartPost.change.milestone_removed', locale, { actor });
    case 'task_added':
      return t('smartPost.change.task_added', locale, { actor });
    case 'task_updated':
      return t('smartPost.change.task_updated', locale, { actor });
    case 'task_removed':
      return t('smartPost.change.task_removed', locale, { actor });
    case 'document_added':
      if (documentTitle) {
        return t('smartPost.change.document_added', locale, { actor, documentTitle });
      }
      return t('smartPost.change.document_added_no_title', locale, { actor });
    case 'document_removed':
      return t('smartPost.change.document_removed', locale, { actor });
    case 'field_updated':
      if (field) {
        return t('smartPost.change.field_updated', locale, { actor, field });
      }
      return t('smartPost.change.field_updated_no_field', locale, { actor });
    default:
      if (action) {
        return t('smartPost.change.default', locale, { actor, action: action.replace(/_/g, ' ') });
      }
      return '';
  }
}

function generateContent(type, entityData, projectName, activityName, changeDescription, changeDetails, author, locale) {
  const isDeliverable = entityData?.metadata?.isDeliverable === true;
  const title = entityData?.title || entityData?.name || entityData?.servicename || '';
  const entityTitle = entityData?.projectname || entityData?.title || entityData?.name || entityData?.servicename || '';
  const prefix = entityTitle ? `${entityTitle}: ` : '';
  
  const specificChange = changeDescription || buildChangeDescription(changeDetails, author, locale);
  
  const wrap = (text) => text ? `${prefix}${text}` : '';
  
  const rl = getResourceLabel(locale, isDeliverable, title);
  
  switch (type) {
    case 'project_created':
      return wrap(specificChange || t('smartPost.project_created', locale));
    case 'project_updated':
      return wrap(specificChange || t('smartPost.project_updated', locale));
    case 'project_deleted':
      return wrap(specificChange || t('smartPost.project_deleted', locale));
    case 'activity_created':
      if (projectName) {
        return wrap(specificChange || t('smartPost.activity_created_to_project', locale, { projectName }));
      }
      return wrap(specificChange || t('smartPost.activity_created', locale));
    case 'activity_updated':
      if (activityName && projectName) {
        return wrap(specificChange || t('smartPost.activity_updated_in_project', locale, { activityName, projectName }));
      }
      return wrap(specificChange || t('smartPost.activity_updated', locale));
    case 'activity_deleted':
      if (activityName && projectName) {
        return wrap(specificChange || t('smartPost.activity_deleted_from_project', locale, { activityName, projectName }));
      }
      return wrap(specificChange || t('smartPost.activity_deleted', locale));
    case 'resource_added':
      if (activityName && projectName) {
        return wrap(specificChange || t('smartPost.resource_added_to_activity_project', locale, { resourceLabel: rl, activityName, projectName }));
      } else if (activityName) {
        return wrap(specificChange || t('smartPost.resource_added_to_activity', locale, { resourceLabel: rl, activityName }));
      } else if (projectName) {
        return wrap(specificChange || t('smartPost.resource_added_to_project', locale, { resourceLabel: rl, projectName }));
      }
      return wrap(specificChange || t('smartPost.resource_added', locale, { resourceLabel: rl }));
    case 'resource_updated':
      return wrap(specificChange || t('smartPost.resource_updated', locale, { resourceLabel: rl }));
    case 'resource_deleted':
      return wrap(specificChange || t('smartPost.resource_deleted', locale, { resourceLabel: rl }));
    case 'media_added':
      if (projectName) {
        return wrap(specificChange || t('smartPost.media_added_to_project', locale));
      } else if (activityName) {
        return wrap(specificChange || t('smartPost.media_added_to_activity', locale));
      }
      return wrap(specificChange || t('smartPost.media_added', locale));
    case 'media_removed':
      if (projectName) {
        return wrap(specificChange || t('smartPost.media_removed_from_project', locale));
      } else if (activityName) {
        return wrap(specificChange || t('smartPost.media_removed_from_activity', locale));
      }
      return wrap(specificChange || t('smartPost.media_removed', locale));
    case 'media_changed':
      if (projectName) {
        return wrap(specificChange || t('smartPost.media_changed_in_project', locale));
      } else if (activityName) {
        return wrap(specificChange || t('smartPost.media_changed_in_activity', locale));
      }
      return wrap(specificChange || t('smartPost.media_changed', locale));
    default:
      return wrap(specificChange || t('smartPost.default_activity', locale));
  }
}

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/a1',
  });
  
  try {
    // Fetch all smart posts (posts with entity_id)
    const result = await pool.query(`
      SELECT id, type, entity_id, entity_type, content, content_fa, content_en, 
             entity_data, project_name, activity_name, 
             metadata
      FROM posts 
      WHERE entity_id IS NOT NULL 
        AND entity_type IN ('project', 'activity', 'resource')
        AND deleted_at IS NULL
    `);
    
    console.log(`Found ${result.rows.length} smart posts to update`);
    
    for (const post of result.rows) {
      const entityData = typeof post.entity_data === 'string' ? JSON.parse(post.entity_data) : post.entity_data;
      // changeDetails not stored in DB, pass empty object
      const changeDetails = {};
      const author = entityData?.creator ? { name: entityData.creator } : null;
      
      const projectName = post.project_name || entityData?.projectname || '';
      const activityName = post.activity_name || entityData?.title || entityData?.name || '';
      
      const contentFa = generateContent(post.type, entityData, projectName, activityName, null, changeDetails, author, 'fa');
      const contentEn = generateContent(post.type, entityData, projectName, activityName, null, changeDetails, author, 'en');
      
      await pool.query(
        'UPDATE posts SET content_fa = $1, content_en = $2, updated_at = NOW() WHERE id = $3',
        [contentFa, contentEn, post.id]
      );
      
      console.log(`Updated post ${post.id} (${post.type}):`);
      console.log(`  FA: ${contentFa}`);
      console.log(`  EN: ${contentEn}`);
    }
    
    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

main();