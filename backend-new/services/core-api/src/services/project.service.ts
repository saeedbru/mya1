import { Pool } from 'pg';
import fs from 'fs/promises';
import crypto from 'crypto';
import path from 'path';
import { Project, CreateProjectData, UpdateProjectData, ProjectFilters, ProjectTeamMember, ProjectSchedule } from '../types/project.types';
import { ActivityDocumentData } from '../types/activity.types';
import type { Milestone, Task } from '../utils/schedule.utils';
import SmartPostService from './smart-post.service';
import { normalizeMaskingState, MaskingState, getUserDisplayName } from '@shared/services/masking.service';
import { i18nService, Locale } from '@shared/i18n/i18n.service';
import permissionService from '@shared/services/permission.service';
import { getRecipientLocale, isSmsEnabledForUser } from '@shared/services/inbox.service';
import { translateRoleLabel } from '@shared/services/inbox-template.service';
import planService from './plan.service';
import { AppError } from '@shared/middleware/error.middleware';
import { sendEmail } from './email.service';
import { sendSms } from '@shared/services/sms.service';

type ProjectRecord = Record<string, unknown> & {
  documents?: unknown;
  image_album?: unknown;
  team?: unknown;
  schedule?: {
    milestones?: Array<Record<string, unknown> & { id?: string; name?: string; title?: string }>;
    plannedStartDate?: string | null;
    plannedFinishDate?: string | null;
    activityMilestoneMap?: Record<string, unknown>;
    [key: string]: unknown;
  };
  metadata?: { schedule?: ProjectSchedule; [key: string]: unknown } | null;
};

class ProjectService {
  private db: Pool;
  private smartPostService: SmartPostService;

  private normalizeProjectRecord(project: ProjectRecord): Project {
    if (!project || typeof project !== 'object') return project;

    const coverImage = project.cover_image_url || project.coverimage || null;
    const normalized = {
      ...project,
      coverimage: coverImage,
      cover_image_url: coverImage,
    };

    if (typeof normalized.documents === 'string') {
      try {
        normalized.documents = JSON.parse(normalized.documents);
      } catch {
        normalized.documents = [];
      }
    }

    if (typeof normalized.image_album === 'string') {
      try {
        normalized.image_album = JSON.parse(normalized.image_album);
      } catch {
        normalized.image_album = [];
      }
    }

    if (Array.isArray(normalized.image_album)) {
      normalized.image_album = normalized.image_album.filter((item: unknown) => {
        if (typeof item !== 'string') return false;
        const trimmed = item.trim();
        if (!trimmed) return false;
        return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
      });
    }

    if (typeof normalized.team === 'string') {
      try {
        normalized.team = JSON.parse(normalized.team);
      } catch {
        normalized.team = [];
      }
    }
    if (!Array.isArray(normalized.team)) {
      normalized.team = [];
    }

    if (Array.isArray(normalized.team)) {
      normalized.team = normalized.team.map((member: ProjectTeamMember) => {
        if (!member || typeof member !== 'object') return member;
        const updated = { ...member };
        if (updated.assignment && typeof updated.assignment === 'object') {
          updated.assignment = {
            ...updated.assignment,
            masking: normalizeMaskingState(updated.assignment.masking),
          };
        }
        return updated;
      });
    }

    if (!normalized.schedule || typeof normalized.schedule !== 'object') {
      normalized.schedule = { milestones: [] };
    }

    if (!Array.isArray(normalized.schedule.milestones)) {
      normalized.schedule.milestones = [];
    }

    normalized.schedule.milestones = (normalized.schedule.milestones || [])
      .filter((m: { id?: string; name?: string; title?: string } | null) => m && typeof m === 'object')
      .map((m: Record<string, unknown> & { id?: string }, index: number) => ({
        ...m,
        id: m.id || `milestone-${index}`,
      }));

    if (normalized.metadata && typeof normalized.metadata === 'object' && normalized.metadata.schedule) {
      let metadataSchedule: ProjectSchedule | string = normalized.metadata.schedule;
      if (typeof metadataSchedule === 'string') {
        try { metadataSchedule = JSON.parse(metadataSchedule); } catch { metadataSchedule = {}; }
      }
      const columnSchedule: NonNullable<ProjectRecord['schedule']> = normalized.schedule && typeof normalized.schedule === 'object' ? normalized.schedule : {};

      if ((!Array.isArray(columnSchedule.milestones) || columnSchedule.milestones.length === 0) &&
          Array.isArray((metadataSchedule as ProjectSchedule).milestones) && ((metadataSchedule as ProjectSchedule).milestones as Milestone[]).length > 0) {
        normalized.schedule = { ...columnSchedule, milestones: (metadataSchedule as ProjectSchedule).milestones as unknown as NonNullable<ProjectRecord['schedule']>['milestones'] };
      }

      const metadataMap = (metadataSchedule as ProjectSchedule).activityMilestoneMap;
      if (metadataMap && typeof metadataMap === 'object' && Object.keys(metadataMap).length > 0) {
        normalized.schedule = {
          ...(normalized.schedule || {}),
          activityMilestoneMap: {
            ...(metadataMap || {}),
            ...(normalized.schedule?.activityMilestoneMap || {}),
          },
        };
      }
    }

    const existingNames = (normalized.schedule.milestones || []).map((m: { name?: string; title?: string } | null) => (m?.name || m?.title || '').toLowerCase());
    const legacyNames = ['start', 'finish', 'شروع', 'پایان'];
    const hasLegacy = legacyNames.some((n) => existingNames.includes(n));

    const defaults = [
      { key: 'kickoff', names: ['kick-off', 'آغاز'] },
      { key: 'implementation', names: ['implementation', 'اجرا'] },
      { key: 'closure', names: ['delivery/closure', 'پایان'] },
    ];

    if (existingNames.length === 0 || hasLegacy) {
      const now = Date.now();
      const start = normalized.schedule.plannedStartDate || null;
      const finish = normalized.schedule.plannedFinishDate || null;
      const extras = defaults.map((d) => {
        const name = d.names[0];
        const date = d.key === 'closure' ? finish : start;
        return { id: `milestone-${d.key}-${now}`, name, plannedDate: date, date };
      });
      const cleaned = (normalized.schedule.milestones || []).filter((m: { name?: string; title?: string } | null) => {
        const n = (m?.name || m?.title || '').toLowerCase();
        return !legacyNames.includes(n) && !defaults.some((d) => d.names.includes(n));
      });
      normalized.schedule.milestones = [...cleaned, ...extras];
    }

    return normalized as unknown as Project;
  }

  constructor(db: Pool) {
    this.db = db;
    this.smartPostService = new SmartPostService();
  }

  async getAll(filters: ProjectFilters = {}, viewerId?: string): Promise<Project[]> {
    const {
      visibility,
      status,
      project_domain,
      search,
      creator_id,
      includeDrafts,
      editableOnly
    } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (project_domain) {
      conditions.push(`project_domain = $${paramIndex}`);
      params.push(project_domain);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (!status && !creator_id && !includeDrafts) {
      if (viewerId) {
        conditions.push(`(status != $${paramIndex} OR creator_id = $${paramIndex + 1})`);
        params.push('draft', viewerId);
        paramIndex += 2;
      } else {
        conditions.push(`status != $${paramIndex}`);
        params.push('draft');
        paramIndex++;
      }
    }

    conditions.push(`deleted_at IS NULL`);

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // If editableOnly is requested, fetch more records to account for filtering
    const fetchLimit = editableOnly ? limit * 3 : limit;

    const query = `
      SELECT * FROM projects
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(fetchLimit, offset);

    const result = await this.db.query(query, params);
    let projects = result.rows.map((row) => this.normalizeProjectRecord(row));

    // Filter by edit access if requested
    if (editableOnly && viewerId) {
      // Create a minimal user object for permission checking
      const viewer = { userId: viewerId };
      projects = projects.filter((project) => permissionService.canEditProject(viewer, project));
      // Apply pagination after filtering
      projects = projects.slice(0, limit);
    }

    return projects;
  }

  async getById(id: string): Promise<Project | null> {
    const result = await this.db.query(
      'SELECT * FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (!result.rows[0]) return null;

    const project = result.rows[0];

    let likes = 0;
    let likedBy: string[] = [];

    try {
      const likesCountResult = await this.db.query(
        `SELECT COUNT(*) as count FROM likes WHERE entity_type = 'project' AND entity_id = $1`,
        [id]
      );
      likes = parseInt(likesCountResult.rows[0]?.count || '0', 10);
    } catch {
      likes = 0;
    }

    try {
      const likedByResult = await this.db.query(
        `SELECT user_email FROM likes WHERE entity_type = 'project' AND entity_id = $1`,
        [id]
      );
      likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);
    } catch {
      likedBy = [];
    }

    let normalized = this.normalizeProjectRecord({
      ...project,
      likes,
      likedBy,
    });

    const creatorId = normalized.creator_id || normalized.creatorId;
    const hasPrimaryOwner = Array.isArray(normalized.team) && normalized.team.some((member: ProjectTeamMember) => {
      const role = String(member?.role || member?.displayRole || '').trim().toLowerCase();
      return role === 'project owner' || role === 'owner';
    });
    if (creatorId && !hasPrimaryOwner) {
      const creatorMember = normalized.team.find(
        (member: ProjectTeamMember) => String(member?.userId || member?.id || '') === String(creatorId)
      );
      if (creatorMember) {
        creatorMember.id = creatorMember.id || creatorMember.userId || creatorId;
        creatorMember.role = 'Project Owner';
        creatorMember.displayRole = 'Project Owner';
      } else {
        normalized.team.push({
          id: creatorId,
          role: 'Project Owner',
          displayRole: 'Project Owner',
          userId: creatorId,
          category: 'team',
          assignment: { targetUserId: creatorId, masking: 'public' },
        });
      }
    }

    console.log('ProjectService.getById normalized', {
      projectId: normalized.id,
      schedule: normalized.schedule,
      activityMilestoneMap: normalized.schedule?.activityMilestoneMap,
      milestones: normalized.schedule?.milestones?.map((m: Milestone) => ({ id: m.id, name: m.name })),
    });

    if (Array.isArray(normalized.team) && normalized.team.length > 0) {
      const userIds = normalized.team
        .filter((m: ProjectTeamMember) => m && typeof m === 'object')
        .map((m: ProjectTeamMember) => m.userId)
        .filter((userId: string | undefined): userId is string => Boolean(userId));

      if (userIds.length > 0) {
        let usersResult;
        try {
          usersResult = await this.db.query(
            'SELECT id, name, display_name, username, email FROM users WHERE id = ANY($1::uuid[])',
            [userIds]
          );
        } catch {
          usersResult = { rows: [] };
        }
        const usersMap = new Map(usersResult.rows.map((u) => [String(u.id), u]));

        normalized = {
          ...normalized,
          team: normalized.team.map((member: ProjectTeamMember) => {
            if (!member || typeof member !== 'object') return member;
            if (!member.userId) return member;
            const user = usersMap.get(String(member.userId));
            if (!user) return member;
            return {
              ...member,
              name: getUserDisplayName(user, '') || member.name,
              user: {
                id: user.id,
                name: user.name,
                display_name: user.display_name,
                displayName: user.display_name,
                username: user.username,
                email: user.email,
              },
            };
          }),
        };
      }
    }

    try {
      const tableDocs = await this.getDocuments(id);
      if (Array.isArray(tableDocs) && tableDocs.length > 0) {
        const jsonbDocs = Array.isArray(normalized.documents) ? normalized.documents : [];
        const seen = new Set<string>();
        const merged = [...jsonbDocs];
        for (const doc of tableDocs) {
          const key = String(doc?.id || doc?.file_url || doc?.file || '');
          if (!key || seen.has(key)) continue;
          seen.add(key);
          const exists = merged.some((d) => String(d?.id || d?.file_url || d?.file || '') === key);
          if (!exists) {
            merged.push(doc);
          }
        }
        normalized.documents = merged;
      }
    } catch {
      /* ignore document merge errors */
    }

    return normalized;
  }

  async create(data: CreateProjectData, creatorId: string, locale: Locale = 'en'): Promise<Project> {
    const {
      projectname,
      projectDomain,
      project_domain,
      description,
      visibility = 'public',
      schedule,
      acl,
      team,
      coverimage,
      cover_image_url
    } = data;

    console.log('ProjectService.create', {
      projectDomain,
      project_domain,
      scheduleHasMilestones: Array.isArray(schedule?.milestones),
      scheduleMilestoneCount: Array.isArray(schedule?.milestones) ? schedule.milestones.length : 0,
      scheduleMilestones: schedule?.milestones,
      teamLength: Array.isArray(team) ? team.length : 'not-array',
      team,
    });

    const normalizedDescription = description && typeof description === 'object' ? description : (description ? { Objectives: String(description) } : {});
    const normalizedAcl = acl && typeof acl === 'object' ? acl : {};
    const normalizedSchedule = schedule && typeof schedule === 'object' ? { ...schedule } : {};
    const normalizedTeam = Array.isArray(team) ? team : [];

    const seenOwnerUserIds = new Set<string>();
    const dedupedTeam = normalizedTeam.filter((member) => {
      if (!member || typeof member !== 'object') return false;
      const uid = String(member.userId || '');
      if (!uid) return true;
      if (seenOwnerUserIds.has(uid)) return false;
      seenOwnerUserIds.add(uid);
      return true;
    });

    if (creatorId) {
      const hasPrimaryOwner = dedupedTeam.some((member) => {
        const role = String(member?.role || member?.displayRole || '').trim().toLowerCase();
        return role === 'project owner' || role === 'owner';
      });

      if (!hasPrimaryOwner) {
        const creatorMember = dedupedTeam.find(
        (member: ProjectTeamMember) => String(member?.userId || member?.id || '') === String(creatorId)
        );

        if (creatorMember) {
          creatorMember.id = creatorMember.id || creatorMember.userId || creatorId;
          creatorMember.role = 'Project Owner';
          creatorMember.displayRole = 'Project Owner';
        } else {
          dedupedTeam.push({
            id: creatorId,
            role: 'Project Owner',
            displayRole: 'Project Owner',
            userId: creatorId,
            category: 'team',
            assignment: {
              targetUserId: creatorId,
              masking: 'public',
              createdAt: new Date().toISOString(),
            },
          });
        }
      }
    }

    console.log('ProjectService.create deduped team', {
      teamLength: dedupedTeam.length,
      team: dedupedTeam,
    });

    const legacyNames = ['start', 'finish', 'شروع', 'پایان'];
    const hasLegacy = (normalizedSchedule.milestones || []).some((m) => legacyNames.includes(((m?.name || (m as { title?: string }).title || '') as string).toLowerCase()));

    console.log('ProjectService.create normalize check', {
      hasMilestonesArray: Array.isArray(normalizedSchedule.milestones),
      milestoneCount: normalizedSchedule.milestones?.length || 0,
      hasLegacy,
      willCreateDefaults: !Array.isArray(normalizedSchedule.milestones) || normalizedSchedule.milestones.length === 0 || hasLegacy,
    });

    if (!Array.isArray(normalizedSchedule.milestones) || normalizedSchedule.milestones.length === 0 || hasLegacy) {
      const { v4: uuidv4 } = await import('uuid');
      const kickoffName = i18nService.t('schedule.default_kickoff_milestone', locale);
      const implementationName = i18nService.t('schedule.default_implementation_milestone', locale);
      const closureName = i18nService.t('schedule.default_closure_milestone', locale);
      normalizedSchedule.milestones = [
        {
          id: uuidv4(),
          name: kickoffName,
          plannedDate: normalizedSchedule.plannedStartDate || null,
          date: normalizedSchedule.plannedStartDate || null,
        },
        {
          id: uuidv4(),
          name: implementationName,
          plannedDate: normalizedSchedule.plannedStartDate || null,
          date: normalizedSchedule.plannedStartDate || null,
        },
        {
          id: uuidv4(),
          name: closureName,
          plannedDate: normalizedSchedule.plannedFinishDate || null,
          date: normalizedSchedule.plannedFinishDate || null,
        },
      ] as unknown as Milestone[];
    }

    const coverImageValue = coverimage || cover_image_url || null;

    const result = await this.db.query(
      `INSERT INTO projects (projectname, title, project_domain, description, visibility, status, creator_id, cover_image_url, acl, schedule, team)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        projectname,
        projectname,
        projectDomain || project_domain || null,
        JSON.stringify(normalizedDescription),
        visibility,
        'active',
        creatorId,
        coverImageValue,
        JSON.stringify(normalizedAcl),
        JSON.stringify(normalizedSchedule),
        JSON.stringify(dedupedTeam)
      ]
    );

    const project = this.normalizeProjectRecord(result.rows[0]);

    console.log('ProjectService.create result', { 
      project_domain: project.project_domain, 
      schedule: project.schedule,
      milestones: project.schedule?.milestones 
    });

    await planService.incrementUsage(creatorId, 'project');

    return project;
  }

  async update(id: string, data: UpdateProjectData): Promise<Project | null> {
    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    console.log('ProjectService.update called', { id, hasDocuments: 'documents' in data, documents: data.documents, scheduleKeys: data.schedule ? Object.keys(data.schedule) : [], activityMilestoneMap: data.schedule?.activityMilestoneMap });

    if ('projectname' in data) {
      updates.push(`projectname = $${paramIndex}`);
      params.push(data.projectname || '');
      paramIndex++;
    }
    if ('projectDomain' in data || 'project_domain' in data) {
      updates.push(`project_domain = $${paramIndex}`);
      params.push(data.projectDomain || data.project_domain);
      paramIndex++;
    }
    if ('description' in data) {
      updates.push(`description = $${paramIndex}`);
      const desc = data.description;
      params.push(JSON.stringify(typeof desc === 'object' ? desc : { Objectives: String(desc || '') }));
      paramIndex++;
    }
    if ('visibility' in data) {
      updates.push(`visibility = $${paramIndex}`);
      params.push(data.visibility);
      paramIndex++;
    }
    if ('status' in data) {
      updates.push(`status = $${paramIndex}`);
      params.push(data.status);
      paramIndex++;
    }
    if ('coverimage' in data || 'cover_image_url' in data) {
      const newCover = data.coverimage || data.cover_image_url || '';
      const existingResult = await this.db.query(
        'SELECT cover_image_url FROM projects WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );
      const existingCover = existingResult.rows[0]?.cover_image_url || null;
      if (existingCover && existingCover !== newCover) {
        try {
          const mediaResult = await this.db.query(
            'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
            [existingCover]
          );
          let filePath = mediaResult.rows[0]?.file_path || null;
          if (!filePath) {
            const relativePath = existingCover.startsWith('/uploads/')
              ? existingCover.slice('/uploads/'.length)
              : existingCover.startsWith('/media/')
              ? existingCover.slice('/media/'.length)
              : existingCover;
          filePath = path.resolve(__dirname, '../../../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);
          }
          if (filePath) {
            try {
              await fs.unlink(filePath);
            } catch (err) {
              console.error('Failed to delete previous cover file:', err);
            }
          }
          await this.db.query(
            'DELETE FROM media_files WHERE file_url = $1',
            [existingCover]
          );
        } catch (err) {
          console.error('Failed to clear previous cover media record:', err);
        }
      }
      updates.push(`cover_image_url = $${paramIndex}`);
      params.push(newCover);
      paramIndex++;
    }
    if ('location_lat' in data || 'location' in data) {
      updates.push(`location_lat = $${paramIndex}`);
      params.push(data.location_lat ?? data.location?.lat ?? null);
      paramIndex++;
    }
    if ('location_lng' in data || 'location' in data) {
      updates.push(`location_lng = $${paramIndex}`);
      params.push(data.location_lng ?? data.location?.lng ?? null);
      paramIndex++;
    }
    if ('location_address' in data || 'address' in data) {
      updates.push(`location_address = $${paramIndex}`);
      params.push(data.location_address ?? data.address ?? null);
      paramIndex++;
    }
    if ('structured_address' in data) {
      updates.push(`structured_address = $${paramIndex}`);
      params.push(data.structured_address ? JSON.stringify(data.structured_address) : null);
      paramIndex++;
    }
    if ('acl' in data) {
      updates.push(`acl = $${paramIndex}`);
      params.push(JSON.stringify(data.acl || {}));
      paramIndex++;
    }
    if ('planned_start_date' in data) {
      updates.push(`planned_start_date = $${paramIndex}`);
      params.push(data.planned_start_date || null);
      paramIndex++;
    }
    if ('planned_finish_date' in data) {
      updates.push(`planned_finish_date = $${paramIndex}`);
      params.push(data.planned_finish_date || null);
      paramIndex++;
    }
    if ('actual_start_date' in data) {
      updates.push(`actual_start_date = $${paramIndex}`);
      params.push(data.actual_start_date || null);
      paramIndex++;
    }
    if ('actual_finish_date' in data) {
      updates.push(`actual_finish_date = $${paramIndex}`);
      params.push(data.actual_finish_date || null);
      paramIndex++;
    }
    if ('schedule' in data) {
      updates.push(`schedule = $${paramIndex}`);
      params.push(JSON.stringify(data.schedule || {}));
      paramIndex++;
    }
    console.log('ProjectService.update schedule param', {
      schedule: data.schedule,
      activityMilestoneMap: data.schedule?.activityMilestoneMap,
      milestonesCount: Array.isArray(data.schedule?.milestones) ? data.schedule.milestones.length : 0,
    });
    if ('team' in data) {
      const incomingTeam = Array.isArray(data.team) ? data.team : [];
      const ownerRole = String('Project Owner').toLowerCase();
      const owners = incomingTeam.filter((m) => String(m.role || '').toLowerCase() === ownerRole);
      if (owners.length > 1) {
        throw new AppError('owner_already_exists', 403, 'owner_already_exists');
      }
      updates.push(`team = $${paramIndex}`);
      params.push(JSON.stringify(incomingTeam));
      paramIndex++;
    }
    if ('image_album' in data || 'imageAlbum' in data) {
      const newAlbum = (data.image_album || data.imageAlbum || []) as string[];
      const currentProjectResult = await this.db.query(
        'SELECT image_album FROM projects WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );
      const currentAlbum = Array.isArray(currentProjectResult.rows[0]?.image_album)
        ? currentProjectResult.rows[0].image_album
        : [];

      const removedUrls = currentAlbum.filter((url: string) => !newAlbum.includes(url));
      const addedUrls = newAlbum.filter((url: string) => !currentAlbum.includes(url));

      if (removedUrls.length > 0) {
        for (const url of removedUrls) {
          try {
            const mediaResult = await this.db.query(
              'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
              [url]
            );
            if (mediaResult.rows[0]?.file_path) {
              try {
                await fs.unlink(mediaResult.rows[0].file_path);
              } catch (err) {
                console.error('Failed to delete physical media file:', err);
              }
            }
        await this.db.query(
          'DELETE FROM media_files WHERE file_url = $1',
          [url]
        );
          } catch (err) {
            console.error('Failed to delete media file record:', err);
          }
        }
      }

      let mediaChangeType: 'media_added' | 'media_removed' | 'media_changed' | null = null;
      if (addedUrls.length > 0 && removedUrls.length > 0) {
        mediaChangeType = 'media_changed';
      } else if (addedUrls.length > 0) {
        mediaChangeType = 'media_added';
      } else if (removedUrls.length > 0) {
        mediaChangeType = 'media_removed';
      }

      updates.push(`image_album = $${paramIndex}`);
      params.push(JSON.stringify(newAlbum));
      paramIndex++;

      // Store media change info for smart post
      if (mediaChangeType) {
        data.__mediaChangeType = mediaChangeType;
        data.__addedMediaUrls = addedUrls;
        data.__removedMediaUrls = removedUrls;
      }
    }
    if ('documents' in data) {
      updates.push(`documents = $${paramIndex}`);
      params.push(JSON.stringify(data.documents || []));
      paramIndex++;
    }

    if (updates.length === 0) {
      return this.getById(id);
    }

    params.push(id);

    const query = `
      UPDATE projects
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING *
    `;

    console.log('ProjectService.update query', { updates, query, paramsCount: params.length });

    const result = await this.db.query(query, params);
    const project = result.rows[0] || null;
    const normalizedProject = this.normalizeProjectRecord(project);

    const changedFields = updates
      .map((u) => u.split(' = ')[0])
      .filter(Boolean);
    const _changeDescription = this.buildProjectChangeDescription(changedFields, data);

    // Check if there was a media change and post accordingly
    const mediaChangeType = data.__mediaChangeType;
    const _addedMediaUrls = data.__addedMediaUrls;
    const _removedMediaUrls = data.__removedMediaUrls;

    if (normalizedProject) {
      if (mediaChangeType) {
        // Create a smart post for the media change (add/remove/change)
        this.smartPostService.upsertEntityPost({
          type: 'media_changed',
          entityData: normalizedProject
        }).catch(() => {});
      }
      // Other changes don't trigger posts
    }

    return normalizedProject;
  }

  private buildProjectChangeDescription(changedFields: string[], _data: object): string {
    const labels: Record<string, string> = {
      projectname: 'name',
      project_domain: 'domain',
      description: 'description',
      visibility: 'visibility',
      status: 'status',
      cover_image_url: 'cover image',
      location_lat: 'location',
      location_lng: 'location',
      location_address: 'location',
      structured_address: 'address',
      acl: 'permissions',
      planned_start_date: 'dates',
      planned_finish_date: 'dates',
      actual_start_date: 'dates',
      actual_finish_date: 'dates',
      schedule: 'schedule',
      team: 'team',
      image_album: 'media',
      documents: 'documents',
    };

    const uniqueLabels = Array.from(
      new Set(
        changedFields
          .map((f) => labels[f] || f)
          .filter((label, idx, arr) => arr.indexOf(label) === idx)
      )
    );

    if (uniqueLabels.length === 0) return '';
    return `Project updated: ${uniqueLabels.join(', ')}`;
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;

    const result = await this.db.query(
      'UPDATE projects SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    const deleted = !!result.rowCount && result.rowCount > 0;

    if (deleted) {
      try {
        await this.smartPostService.deletePostsByEntity('project', id);
      } catch (postError) {
        console.error('Failed to delete posts for deleted project:', postError);
      }
      try {
          await planService.decrementUsage(existing.creator_id || existing.creatorId, 'project');
      } catch (planError) {
        console.error('Failed to decrement plan usage for deleted project:', planError);
      }
    }

    return deleted;
  }

  async updateVisibility(id: string, visibility: 'public' | 'private' | 'hidden'): Promise<Project | null> {
    const result = await this.db.query(
      'UPDATE projects SET visibility = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [visibility, id]
    );

    if (!result.rows[0]) return null;
    return this.normalizeProjectRecord(result.rows[0]);
  }

  async addTeamMember(projectId: string, teamMember: {
    id?: string;
    userId?: string;
    name?: string;
    role: string;
    displayRole?: string;
    category?: string;
    assignment?: {
      masking?: string;
      targetUserId?: string;
    };
  }, assignedByUserId?: string, assignedByName?: string, locale: Locale = 'en') {
    try {
      const project = await this.getById(projectId);
      if (!project) {
        throw new Error('Project not found');
      }

      const normalizedRole = String(teamMember.role || '').toLowerCase();
      const ownerRole = String('Project Owner').toLowerCase();

      if (normalizedRole === ownerRole) {
        const existingTeam = Array.isArray(project.team) ? project.team : [];
        const currentOwner = existingTeam.find((m) => String(m.role || '').toLowerCase() === ownerRole);
        const newOwnerId = teamMember.userId || teamMember.id;
        const assignedById = assignedByUserId;

        if (currentOwner && String(currentOwner.userId || '') !== String(newOwnerId || '')) {
          if (!assignedById || String(currentOwner.userId || '') !== String(assignedById)) {
            throw new AppError('owner_already_exists', 403, 'owner_already_exists');
          }
        }

        const updatedTeam = existingTeam
          .filter((m) => String(m.role || '').toLowerCase() !== ownerRole || String(m.userId || '') === String(newOwnerId || ''))
          .map((m) => {
            if (String(m.role || '').toLowerCase() === ownerRole && String(m.userId || '') !== String(newOwnerId || '')) {
              return null;
            }
            return m;
          })
          .filter((m): m is ProjectTeamMember => Boolean(m));

        project.team = updatedTeam;
      }

      const { v4: uuidv4 } = await import('uuid');
      const newMember = {
        id: teamMember.id || uuidv4(),
        userId: teamMember.userId,
        name: teamMember.name,
        role: teamMember.role,
        displayRole: teamMember.displayRole || teamMember.role,
        category: (teamMember.category || 'team') as 'team',
        assignment: {
          masking: normalizeMaskingState(teamMember.assignment?.masking || (teamMember.userId && assignedByUserId && teamMember.userId !== assignedByUserId ? 'public' : 'public')),
          targetUserId: (teamMember.assignment?.targetUserId || teamMember.userId) as string,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      };

      const existingTeam = Array.isArray(project.team) ? project.team : [];
      const newMemberUserId = teamMember.userId || teamMember.id;
      const existingMemberWithSameUserAndRole = existingTeam.find(
        (m) => String(m.userId || '') === String(newMemberUserId || '') && String(m.role || '').toLowerCase() === String(teamMember.role || '').toLowerCase()
      );

      if (existingMemberWithSameUserAndRole) {
        project.team = existingTeam.map((m) =>
          String(m.userId || '') === String(newMemberUserId || '') && String(m.role || '').toLowerCase() === String(teamMember.role || '').toLowerCase()
            ? { ...newMember, id: m.id || newMember.id }
            : m
        );
      } else {
        project.team = [...existingTeam, newMember];
      }

      const teamToSave = Array.isArray(project.team) ? project.team : [];
      await this.db.query(
        'UPDATE projects SET team = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(teamToSave), projectId]
      );

      if (normalizedRole === ownerRole) {
        const newOwnerId = teamMember.userId || teamMember.id;
        await this.db.query(
          'UPDATE projects SET creator_id = $1 WHERE id = $2',
          [newOwnerId, projectId]
        );
      }

      if (teamMember.userId) {
        const defaultMasking = (teamMember.userId && assignedByUserId && teamMember.userId !== assignedByUserId) ? 'public' : 'public';
        await this.db.query(
          `INSERT INTO entity_assignments (entity_type, entity_id, role, category, user_id, masking, assigned_by_user_id, assigned_by_name, status)
           VALUES ('project', $1, $2, $3, $4, $5, $6, $7, 'pending')
           ON CONFLICT (entity_type, entity_id, user_id, role) 
           DO UPDATE SET masking = EXCLUDED.masking, updated_at = NOW()`,
          [
            projectId,
            teamMember.role,
            'team',
            teamMember.userId,
            teamMember.assignment?.masking ? normalizeMaskingState(teamMember.assignment.masking) : defaultMasking,
            assignedByUserId,
            assignedByName
          ]
        );

        const fromUserName = await this.getUserDisplayName(assignedByUserId, locale) || assignedByName || i18nService.t('system', locale);
        const roleMsg = translateRoleLabel(teamMember.role, locale);
        const roleMsgFa = translateRoleLabel(teamMember.role, 'fa');
        const assignedUserEmail = await this.getUserEmail(teamMember.userId, locale);
        const message = i18nService.t('notification.user_assigned_project', locale, {
          userName: fromUserName,
          projectName: project.projectname,
          role: roleMsg
        });
        const messageFa = i18nService.t('notification.user_assigned_project', 'fa', {
          userName: fromUserName,
          projectName: project.projectname,
          role: roleMsgFa
        });
const recipientLocale = await getRecipientLocale(teamMember.userId, locale);
await this.db.query(
          `INSERT INTO inbox (type, item_id, role, to_user_id, to_email, from_user_id, from_email, masking, message, message_fa, template_key, template_params, locale)
           VALUES ('projectAssignment', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
             projectId,
             teamMember.role,
             teamMember.userId,
             assignedUserEmail,
             assignedByUserId,
             fromUserName,
             'private',
             message,
             messageFa,
             'notification.user_assigned_project',
             JSON.stringify({ userName: fromUserName, projectName: project.projectname, role: teamMember.role }),
             recipientLocale
           ]
         );

const assignedPhone = await this.getUserPhone(teamMember.userId);
        if (assignedPhone && (assignedPhone.startsWith('+98') || assignedPhone.startsWith('98')) && (await isSmsEnabledForUser(teamMember.userId, 'project'))) {
          try {
            const appUrl = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
    const smsText = i18nService.t('notification.assignment_sms', recipientLocale, {
      entityType: i18nService.t('project', recipientLocale),
      entityName: project.projectname,
      role: translateRoleLabel(teamMember.role, recipientLocale),
      url: `${appUrl}/projects/${projectId}`,
    });
            await sendSms(assignedPhone, smsText, { templateKey: 'project_assignment_sms', locale: recipientLocale });
            console.log(`[sms/shared] Sent to ${assignedPhone}`);
          } catch (smsError) {
            console.error('[sms] Failed to send SMS:', smsError);
          }
        }
        // Send email
        const assignedEmail = await this.getUserEmail(teamMember.userId, locale);
        if (assignedEmail) {
          const emailSubject = i18nService.t('notification.user_assigned_project', recipientLocale, { userName: fromUserName, projectName: project.projectname, role: translateRoleLabel(teamMember.role, recipientLocale) });
          const emailHtml = `<p>${emailSubject}</p>`;
          await sendEmail(assignedEmail, emailSubject, emailHtml, recipientLocale).catch(console.error);
        }
      }

      return newMember;
    } catch (error) {
      console.error('addTeamMember service error:', error);
      throw error;
    }
  }

  private async getUserDisplayName(userId: string | undefined | null, locale: Locale = 'en'): Promise<string> {
    if (!userId) return i18nService.t('system', locale);
    try {
      const result = await this.db.query(
        'SELECT name, display_name, username, email, metadata FROM users WHERE id = $1',
        [userId]
      );
      if (result.rows.length === 0) return i18nService.t('system', locale);
      const user = result.rows[0];
      let firstName = '';
      let lastName = '';
      if (user.metadata) {
        try {
          const metadata = typeof user.metadata === 'string' ? JSON.parse(user.metadata) : user.metadata;
          firstName = String(metadata.firstName || '').trim();
          lastName = String(metadata.lastName || '').trim();
        } catch {
          // ignore metadata parse errors
        }
      }
      return getUserDisplayName({ ...user, firstName, lastName }, i18nService.t('system', locale));
    } catch {
      return i18nService.t('system', locale);
    }
  }

private async getUserPhone(userId: string | undefined | null): Promise<string | null> {
    if (!userId) return null;
    try {
      const result = await this.db.query('SELECT phone FROM users WHERE id = $1', [userId]);
      return result.rows[0]?.phone || null;
    } catch {
      return null;
    }
  }

  private async getUserEmail(userId: string | undefined | null, _locale: Locale = 'en'): Promise<string | null> {
    if (!userId) return null;
    try {
      const result = await this.db.query('SELECT email FROM users WHERE id = $1', [userId]);
      return result.rows[0]?.email || null;
    } catch {
      return null;
    }
  }

  async deleteTeamMember(projectId: string, memberId: string): Promise<Project | null> {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    const existingTeam = Array.isArray(project.team) ? project.team : [];
    const target = String(memberId || '');
    let removeIndex = existingTeam.findIndex((m) => m?.id && String(m.id) === target);
    if (removeIndex === -1 && target && target !== 'undefined') {
      removeIndex = existingTeam.findIndex((m) => m?.userId && String(m.userId) === target);
    }

    if (removeIndex === -1) {
      return this.getById(projectId);
    }

    const memberToDelete = existingTeam[removeIndex];
    const teamWithoutDeleted = existingTeam.filter((_: unknown, index: number) => index !== removeIndex);
    const isOwner = String(memberToDelete.role || '').toLowerCase() === 'project owner';
    let newOwner: ProjectTeamMember | null = null;

    if (isOwner) {
      if (teamWithoutDeleted.length === 0) {
        throw new AppError('cannot_remove_only_owner', 403, 'cannot_remove_only_owner');
      }

      newOwner = teamWithoutDeleted[0];
      const updatedTeam = teamWithoutDeleted.map((m: ProjectTeamMember, index: number) => {
        if (index === 0) {
          return {
            ...m,
            role: 'Project Owner',
            assignment: {
              ...m.assignment,
              masking: 'private',
              updatedAt: new Date().toISOString()
            }
          };
        }
        return m;
      });

      await this.db.query(
        'UPDATE projects SET team = $1, creator_id = $3, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(updatedTeam), projectId, newOwner.userId || newOwner.id]
      );

      await this.db.query(
        `INSERT INTO entity_assignments (entity_type, entity_id, role, category, user_id, masking, assigned_by_user_id, assigned_by_name, status)
         VALUES ('project', $1, $2, $3, $4, $5, $6, $7, 'pending')
         ON CONFLICT (entity_type, entity_id, user_id, role)
         DO UPDATE SET masking = EXCLUDED.masking, updated_at = NOW()`,
        [
          projectId,
          'Project Owner',
          'team',
          newOwner.userId || newOwner.id,
          'private',
          newOwner.userId || newOwner.id,
          getUserDisplayName(newOwner.user || newOwner, 'User')
        ]
      );
    } else {
      const updatedTeam = teamWithoutDeleted;

      await this.db.query(
        'UPDATE projects SET team = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(updatedTeam), projectId]
      );
    }

    const isNewOwnerSameUser = newOwner && memberToDelete.userId && String(newOwner.userId) === String(memberToDelete.userId);
    if (memberToDelete.userId && !isNewOwnerSameUser) {
      await this.db.query(
        `DELETE FROM entity_assignments WHERE entity_type = 'project' AND entity_id = $1 AND user_id = $2 AND LOWER(role) = LOWER($3)`,
        [projectId, memberToDelete.userId, memberToDelete.role || '']
      );
    }

    return this.getById(projectId);
  }

  async count(filters: ProjectFilters = {}, viewerId?: string): Promise<number> {
    const { visibility, status, project_domain, creator_id, search } = filters;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (project_domain) {
      conditions.push(`project_domain = $${paramIndex}`);
      params.push(project_domain);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (!status && !creator_id) {
      if (viewerId) {
        conditions.push(`(status != $${paramIndex} OR creator_id = $${paramIndex + 1})`);
        params.push('draft', viewerId);
        paramIndex += 2;
      } else {
        conditions.push(`status != $${paramIndex}`);
        params.push('draft');
        paramIndex++;
      }
    }

    conditions.push(`deleted_at IS NULL`);

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `SELECT COUNT(*) as count FROM projects ${whereClause}`;
    const result = await this.db.query(query, params);

    return parseInt(result.rows[0].count, 10);
  }

  async addDocument(projectId: string, document: ActivityDocumentData) {
    const docId = document?.id || crypto.randomUUID();
    const fileUrl = document?.file || document?.file_url || document?.url || null;
    const title = document?.title || document?.name || 'Untitled';
    const fileName = document?.fileName || document?.file_name || (fileUrl ? fileUrl.split('/').pop() : null) || document?.original_name || null;
    const mimeType = document?.mimeType || document?.mime_type || null;
    const fileSize = document?.fileSize || document?.file_size || null;
    const description = document?.description || null;
    const visibility = document?.visibility || 'public';

    try {
      await this.db.query(
        `INSERT INTO documents (file_url, title, visibility, viewers, uploaded_by, project_id, activity_id, resource_id, file_name, mime_type, file_size, description, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
         ON CONFLICT DO NOTHING`,
        [fileUrl, title, visibility, [], document?.uploadedBy || null, projectId, null, null, fileName, mimeType, fileSize, description]
      );
    } catch (err) {
      console.error('Failed to insert document into documents table:', err);
    }

    const normalizedDocument = {
      id: docId,
      title,
      file: fileUrl,
      file_url: fileUrl,
      url: fileUrl,
      name: title,
      mimeType,
      mime_type: mimeType,
      fileSize,
      file_size: fileSize,
      description,
      visibility,
      uploadedAt: document?.uploadedAt || new Date().toISOString(),
      uploaded_by: document?.uploadedBy || null
    };

    const result = await this.db.query(
      'UPDATE projects SET documents = COALESCE(documents, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING documents',
      [[], JSON.stringify(normalizedDocument), projectId]
    );

    return result.rows[0]?.documents || [];
  }

  async removeDocument(projectId: string, docId: string) {
    try {
      let fileUrl: string | null = null;
      let updatedDocuments = null;

      // Look up the document in the documents table. The id column is uuid while
      // file_url/file_name are text, so cast id to text to keep the parameter type
      // consistent and avoid "operator does not exist: text = uuid".
      try {
        const docResult = await this.db.query(
          'SELECT file_url FROM documents WHERE project_id = $1 AND (id::text = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL',
          [projectId, docId]
        );
        if (docResult.rows[0]?.file_url) {
          fileUrl = docResult.rows[0].file_url;
        }
      } catch (err) {
        console.error('removeDocument: failed to look up document in documents table:', err);
      }

      // Fallback: match against the project's stored documents. This covers legacy
      // ids and projects whose documents column is a single object instead of an array.
      if (!fileUrl) {
        try {
          const projectResult = await this.db.query(
            'SELECT documents FROM projects WHERE id = $1 AND deleted_at IS NULL',
            [projectId]
          );
          const docs = projectResult.rows[0]?.documents;
          const docList = Array.isArray(docs) ? docs : docs && typeof docs === 'object' ? [docs] : [];
          const match = docList.find(
            (d) => String(d?.id || '') === String(docId) || String(d?.file || d?.file_url || '') === String(docId)
          );
          if (match?.file || match?.file_url) {
            fileUrl = match.file || match.file_url;
          }
        } catch (err) {
          console.error('removeDocument: failed JSONB fallback lookup:', err);
        }
      }

      // Delete the physical file from disk.
      if (fileUrl) {
        try {
          const uploadsRoot = path.resolve(__dirname, '../../../../uploads');
          const relativePath = fileUrl.startsWith('/uploads/')
            ? fileUrl.slice('/uploads/'.length)
            : fileUrl.startsWith('/media/')
            ? fileUrl.slice('/media/'.length)
            : fileUrl.replace(/^\/+/, '');
          const absolutePath = path.join(uploadsRoot, relativePath);
          await fs.unlink(absolutePath);
        } catch (err) {
          console.error('removeDocument: failed to delete physical file:', err);
        }
      }

      // Soft-delete the documents table row(s).
      try {
        await this.db.query(
          'UPDATE documents SET deleted_at = NOW() WHERE project_id = $1 AND (id::text = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL',
          [projectId, docId]
        );
      } catch (err) {
        console.error('removeDocument: failed to soft-delete from documents table:', err);
      }

      // Remove the entry from the project's documents JSONB. Handles both array and
      // single-object shapes, and matches by id or by file path so legacy entries
      // pointing at the deleted file are cleaned up as well.
      try {
        const result = await this.db.query(
          `UPDATE projects SET documents = (
            CASE
              WHEN jsonb_typeof(COALESCE(documents, '[]'::jsonb)) = 'array' THEN (
                SELECT COALESCE(jsonb_agg(d), '[]'::jsonb) FROM jsonb_array_elements(COALESCE(documents, '[]'::jsonb)) d
                WHERE COALESCE(d->>'id', '') <> $1
                  AND COALESCE(d->>'file', d->>'file_url', d->>'url', '') <> $1
                  AND COALESCE(d->>'file', d->>'file_url', d->>'url', '') <> $3
              )
              WHEN jsonb_typeof(COALESCE(documents, '[]'::jsonb)) = 'object' THEN (
                CASE
                  WHEN COALESCE(documents->>'id', '') = $1
                    OR COALESCE(documents->>'file', documents->>'file_url', documents->>'url', '') = $1
                    OR COALESCE(documents->>'file', documents->>'file_url', documents->>'url', '') = $3
                  THEN '[]'::jsonb
                  ELSE documents
                END
              )
              ELSE COALESCE(documents, '[]'::jsonb)
            END
          ), updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING documents`,
          [docId, projectId, fileUrl || '']
        );
        updatedDocuments = result.rows[0]?.documents;
      } catch (err) {
        console.error('removeDocument: failed to update projects.documents JSONB:', err);
        updatedDocuments = [];
      }

      return updatedDocuments || [];
    } catch (error) {
      console.error('removeDocument: UNEXPECTED error:', error);
      return [];
    }
  }

  async getDocuments(projectId: string) {
    const tableResult = await this.db.query(
      'SELECT * FROM documents WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
      [projectId]
    );

    if (tableResult.rows.length > 0) {
      return tableResult.rows.map((row) => ({
        id: row.id,
        title: row.title,
        file: row.file_url,
        file_url: row.file_url,
        url: row.file_url,
        name: row.file_name,
        mimeType: row.mime_type,
        mime_type: row.mime_type,
        fileSize: row.file_size,
        file_size: row.file_size,
        description: row.description,
        visibility: row.visibility,
        viewers: row.viewers || [],
        uploaded_by: row.uploaded_by,
        createdAt: row.created_at,
        created_at: row.created_at,
        updatedAt: row.updated_at,
        updated_at: row.updated_at
      }));
    }

    const projectResult = await this.db.query(
      'SELECT documents FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    if (!projectResult.rows[0]) {
      return [];
    }

    const documents = projectResult.rows[0]?.documents;
    if (typeof documents === 'string') {
      try {
        return JSON.parse(documents);
      } catch {
        return [];
      }
    }

    return Array.isArray(documents) ? documents : [];
  }

  async addAlbumImage(projectId: string, filename: string, uploadedBy?: string, fileInfo?: { originalName: string; path: string; mimeType: string; size: number }) {
    const result = await this.db.query(
      'UPDATE projects SET image_album = COALESCE(image_album, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING image_album',
      [[], JSON.stringify([filename]), projectId]
    );

    if (fileInfo && uploadedBy) {
      try {
        await this.db.query(
          `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, project_id, is_public)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            fileInfo.originalName,
            path.basename(fileInfo.path),
            fileInfo.mimeType,
            fileInfo.size,
            fileInfo.mimeType.startsWith('video') ? 'video' : 'image',
            'local',
            fileInfo.path,
            filename,
            uploadedBy,
            projectId,
            true,
          ]
        );
      } catch (err) {
        console.error('Failed to insert media into media_files:', err);
      }
    }

    const project = await this.getById(projectId);
    if (project) {
      this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: project
      }).catch(() => {});
    }

    return result.rows[0]?.image_album || [];
  }

  async updateSchedule(projectId: string, schedule: ProjectSchedule) {
    console.log('ProjectService.updateSchedule called', { projectId, scheduleKeys: schedule ? Object.keys(schedule) : [], activityMilestoneMap: schedule?.activityMilestoneMap });
    const existingResult = await this.db.query(
      'SELECT schedule FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );
    const existingSchedule = existingResult.rows[0]?.schedule || {};
    const mergedSchedule = { ...existingSchedule, ...(schedule || {}) };
    console.log('ProjectService.updateSchedule merged', { mergedKeys: Object.keys(mergedSchedule), activityMilestoneMap: mergedSchedule.activityMilestoneMap });

    await this.db.query(
      'UPDATE projects SET schedule = $1::jsonb, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING schedule',
      [JSON.stringify(mergedSchedule), projectId]
    );
    const afterResult = await this.db.query(
      'SELECT schedule FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );
    console.log('ProjectService.updateSchedule after save', { activityMilestoneMap: afterResult.rows[0]?.schedule?.activityMilestoneMap });

    return mergedSchedule;
  }

  async addMilestone(projectId: string, milestone: Milestone) {
    await this.db.query(
      'UPDATE projects SET metadata = jsonb_set(metadata, $1, (metadata->> $1)::jsonb || $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING metadata->>$1 as schedule',
      ['{schedule}', JSON.stringify({ ...milestone, id: milestone.id || Date.now().toString() }), projectId]
    );

    return milestone;
  }

  async updateMilestone(projectId: string, milestoneId: string, data: Partial<Milestone>) {
    await this.db.query(
      'UPDATE projects SET metadata = jsonb_set(metadata, $1, jsonb_set(metadata->> $1, $2, $3::jsonb)), updated_at = NOW() WHERE id = $4 AND deleted_at IS NULL RETURNING metadata->>$1 as schedule',
      ['{schedule}', JSON.stringify(milestoneId), JSON.stringify(data), projectId]
    );

    return data;
  }

  async deleteMilestone(projectId: string, milestoneId: string) {
    const result = await this.db.query(
      "UPDATE projects SET metadata = jsonb_set(metadata, '{schedule}', (metadata->>'schedule')::jsonb - $2), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING metadata->>'schedule' as schedule",
      [projectId, milestoneId]
    );

    return result.rows[0]?.schedule || {};
  }

  async addTask(projectId: string, task: Task) {
    await this.db.query(
      'UPDATE projects SET metadata = jsonb_set(metadata, $1, (metadata->> $1)::jsonb || $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING metadata->>$1 as schedule',
      ['{schedule}', JSON.stringify({ ...task, id: task.id || Date.now().toString() }), projectId]
    );

    return task;
  }

  async updateTask(projectId: string, taskId: string, data: Partial<Task>) {
    await this.db.query(
      'UPDATE projects SET metadata = jsonb_set(metadata, $1, jsonb_set(metadata->> $1, $2, $3::jsonb)), updated_at = NOW() WHERE id = $4 AND deleted_at IS NULL RETURNING metadata->>$1 as schedule',
      ['{schedule}', JSON.stringify(taskId), JSON.stringify(data), projectId]
    );

    return data;
  }

  async deleteTask(projectId: string, taskId: string) {
    const result = await this.db.query(
      "UPDATE projects SET metadata = jsonb_set(metadata, '{schedule}', (metadata->>'schedule')::jsonb - $2), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING metadata->>'schedule' as schedule",
      [projectId, taskId]
    );

    return result.rows[0]?.schedule || {};
  }

  async updateACL(projectId: string, acl: { view?: string[]; edit?: string[]; delete?: string[] }) {
    const result = await this.db.query('UPDATE projects SET acl = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING acl', [acl, projectId]);
    return result.rows[0]?.acl || acl;
  }

  async updateAssignment(projectId: string, assignment: Record<string, unknown>) {
    const result = await this.db.query('UPDATE projects SET assignment = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING assignment', [assignment, projectId]);
    return result.rows[0]?.assignment || assignment;
  }

  async getFeed(filters: ProjectFilters = {}) {
    const feedFilters: ProjectFilters = { ...filters, visibility: 'public' };
    return this.getAll(feedFilters);
  }

  async getPopular(limit: number = 20) {
    const result = await this.db.query(
      `SELECT p.*, COUNT(l.id) as likes_count FROM projects p
       LEFT JOIN likes l ON l.entity_type = 'project' AND l.entity_id = p.id
       WHERE p.visibility = 'public' AND p.deleted_at IS NULL
       GROUP BY p.id
       ORDER BY likes_count DESC, p.created_at DESC
       LIMIT $1`,
      [limit]
    );

    return result.rows.map((row) => this.normalizeProjectRecord({ ...row, likes: parseInt(row.likes_count || '0', 10) }));
  }

  async getByUser(userId: string, filters: ProjectFilters = {}) {
    const userFilters = { ...filters, creator_id: userId };
    return this.getAll(userFilters);
  }

  async getByDomain(domain: string, filters: ProjectFilters = {}) {
    const domainFilters = { ...filters, project_domain: domain };
    return this.getAll(domainFilters);
  }

  async getAccessibleByUser(userId: string, filters: ProjectFilters = {}) {
    const { page: _page, limit: _limit, ...restFilters } = filters;
    const allProjects = await this.getAll({ ...restFilters, limit: 10000, includeDrafts: true }, userId);
    const viewer = { userId };
    return allProjects.filter((project) => {
      try {
        return permissionService.canViewProject(viewer, project) || project.creator_id === userId;
      } catch {
        return project.visibility === 'public' || project.creator_id === userId;
      }
    });
  }

  async transferProjectOwnership(projectId: string, newOwnerUserId: string, currentOwnerUserId: string, locale: Locale = 'en') {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    const ownerRole = 'Project Owner';
    const existingTeam = Array.isArray(project.team) ? project.team : [];
    const currentOwner = existingTeam.find((m) => String(m.role || '').toLowerCase() === String(ownerRole).toLowerCase());

    if (!currentOwner) {
      throw new AppError('project_has_no_owner', 400, 'project_has_no_owner');
    }

    if (String(currentOwner.userId || '') !== String(currentOwnerUserId)) {
      throw new AppError('only_current_owner_can_transfer', 403, 'only_current_owner_can_transfer');
    }

    const updatedTeam = existingTeam.map((m) => {
      if (String(m.role || '').toLowerCase() === String(ownerRole).toLowerCase()) {
        return null;
      }
      return m;
    }).filter((m): m is ProjectTeamMember => Boolean(m));

    const { v4: uuidv4 } = await import('uuid');
    const newOwnerMember: ProjectTeamMember = {
      id: uuidv4(),
      userId: newOwnerUserId,
      name: await this.getUserDisplayName(newOwnerUserId, locale),
      role: ownerRole,
      displayRole: ownerRole,
      category: 'team',
      assignment: {
        masking: 'private',
        targetUserId: newOwnerUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    };

    updatedTeam.push(newOwnerMember);

    await this.db.query(
      'UPDATE projects SET team = $1, creator_id = $3, updated_at = NOW() WHERE id = $2',
      [JSON.stringify(updatedTeam), projectId, newOwnerUserId]
    );

    await this.db.query(
      `INSERT INTO entity_assignments (entity_type, entity_id, role, category, user_id, masking, assigned_by_user_id, assigned_by_name, status)
       VALUES ('project', $1, $2, $3, $4, $5, $6, $7, 'pending')`,
      [projectId, ownerRole, 'team', newOwnerUserId, 'private', currentOwnerUserId, await this.getUserDisplayName(currentOwnerUserId, locale)]
    );

    try {
      const newOwnerName = await this.getUserDisplayName(newOwnerUserId, locale);
      const fromUserName = await this.getUserDisplayName(currentOwnerUserId, locale);
      const roleMsg = i18nService.t(ownerRole, locale);
      const roleMsgFa = i18nService.t(ownerRole, 'fa');
      const message = i18nService.t('notification.user_assigned_project', locale, {
        userName: fromUserName,
        projectName: project.projectname,
        role: roleMsg
      });
      const messageFa = i18nService.t('notification.user_assigned_project', 'fa', {
        userName: fromUserName,
        projectName: project.projectname,
        role: roleMsgFa
      });

      await this.db.query(
        `INSERT INTO inbox (type, item_id, role, to_user_id, to_email, from_user_id, from_email, masking, message, message_fa, template_key, template_params, locale)
         VALUES ('projectAssignment', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [projectId, ownerRole, newOwnerUserId, null, currentOwnerUserId, newOwnerName, 'private', message, messageFa, 'notification.user_assigned_project', JSON.stringify({ userName: fromUserName, projectName: project.projectname, role: ownerRole }), await getRecipientLocale(newOwnerUserId, locale)]
      );
    } catch (inboxError) {
      console.error('Failed to create transfer ownership inbox entry:', inboxError);
    }

    return this.getById(projectId);
  }

  async updateTeamMember(projectId: string, memberId: string, data: Partial<ProjectTeamMember> & { assignment?: Partial<ProjectTeamMember['assignment']> }, assignedByUserId?: string, assignedByName?: string, locale: Locale = 'en') {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    const existingTeam = Array.isArray(project.team) ? project.team : [];
    const memberIndex = existingTeam.findIndex((m) => String(m.id) === String(memberId));

    if (memberIndex === -1) {
      return null;
    }

    const existingMember = existingTeam[memberIndex];
    const ownerRole = String('Project Owner').toLowerCase();
    const newRole = String(data?.role || existingMember.role || '').toLowerCase();

    if (String(existingMember.role || '').toLowerCase() === ownerRole && newRole !== ownerRole) {
      throw new AppError('cannot_remove_owner_role', 403, 'cannot_remove_owner_role');
    }
    if (newRole === ownerRole && String(existingMember.role || '').toLowerCase() !== ownerRole) {
      throw new AppError('cannot_assign_owner_role', 403, 'cannot_assign_owner_role');
    }

    const updatedMember = {
      ...existingMember,
      ...data,
      id: existingMember.id,
      assignment: {
        ...existingMember.assignment,
        ...(data.assignment || {}),
        updatedAt: new Date().toISOString()
      },
      updatedAt: new Date().toISOString()
    };

    const updatedTeam = [...existingTeam];
    updatedTeam[memberIndex] = updatedMember;

    await this.db.query(
      'UPDATE projects SET team = $1, updated_at = NOW() WHERE id = $2',
      [JSON.stringify(updatedTeam), projectId]
    );

    const targetUserId = existingMember.userId || existingMember.id;
    if (targetUserId) {
      const fromUserName = await this.getUserDisplayName(assignedByUserId, locale) || assignedByName || i18nService.t('system', locale);
      const roleLabel = data.role || existingMember.role || '';
      const roleMsg = translateRoleLabel(roleLabel, locale);
      const roleMsgFa = translateRoleLabel(roleLabel, 'fa');
      const message = i18nService.t('notification.user_assigned_project', locale, {
        userName: fromUserName,
        projectName: project.projectname,
        role: roleMsg,
      });
      const messageFa = i18nService.t('notification.user_assigned_project', 'fa', {
        userName: fromUserName,
        projectName: project.projectname,
        role: roleMsgFa,
      });
      const recipientLocale = await getRecipientLocale(targetUserId, locale);
      const assignedUserEmail = await this.getUserEmail(targetUserId, locale);
      await this.db.query(
        `INSERT INTO inbox (type, item_id, role, to_user_id, to_email, from_user_id, from_email, masking, message, message_fa, template_key, template_params, locale)
         VALUES ('projectAssignment', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          projectId,
          roleLabel,
          targetUserId,
          assignedUserEmail,
          assignedByUserId,
          fromUserName,
          'private',
          message,
          messageFa,
          'notification.user_assigned_project',
          JSON.stringify({ userName: fromUserName, projectName: project.projectname, role: roleLabel }),
          recipientLocale
        ]
      );

      const assignedPhone = await this.getUserPhone(targetUserId);
      if (assignedPhone && (assignedPhone.startsWith('+98') || assignedPhone.startsWith('98')) && (await isSmsEnabledForUser(targetUserId, 'project'))) {
        try {
          const appUrl = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
          const smsText = i18nService.t('notification.assignment_sms', recipientLocale, {
            entityType: i18nService.t('project', recipientLocale),
            entityName: project.projectname,
            role: translateRoleLabel(roleLabel, recipientLocale),
            url: `${appUrl}/projects/${projectId}`,
          });
          await sendSms(assignedPhone, smsText, { templateKey: 'project_assignment_sms', locale: recipientLocale });
          console.log(`[sms/shared] Sent to ${assignedPhone}`);
        } catch (smsError) {
          console.error('[sms] Failed to send SMS:', smsError);
        }
      }
      const assignedEmail = await this.getUserEmail(targetUserId, locale);
      if (assignedEmail) {
        const emailSubject = i18nService.t('notification.user_assigned_project', recipientLocale, { userName: fromUserName, projectName: project.projectname, role: translateRoleLabel(roleLabel, recipientLocale) });
        const emailHtml = `<p>${emailSubject}</p>`;
        await sendEmail(assignedEmail, emailSubject, emailHtml, recipientLocale).catch(console.error);
      }
    }

    return updatedMember;
  }

  async updateTeamMemberMasking(projectId: string, memberId: string, masking: MaskingState) {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    const existingTeam = Array.isArray(project.team) ? project.team : [];
    const memberIndex = existingTeam.findIndex((m) => String(m.id || m.userId || m.user?.id || '') === String(memberId));

    if (memberIndex === -1) {
      console.error('updateTeamMemberMasking: member not found', { projectId, memberId, teamIds: existingTeam.map((m) => m.id) });
      return null;
    }

    const existingMember = existingTeam[memberIndex];
    const updatedMember = {
      ...existingMember,
      assignment: {
        ...existingMember.assignment,
        masking,
        updatedAt: new Date().toISOString()
      },
      updatedAt: new Date().toISOString()
    };

    const updatedTeam = [...existingTeam];
    updatedTeam[memberIndex] = updatedMember;

    await this.db.query(
      'UPDATE projects SET team = $1, updated_at = NOW() WHERE id = $2',
      [JSON.stringify(updatedTeam), projectId]
    );

    return updatedMember;
  }

  async removeAlbumImage(projectId: string, imageUrl: string) {
    const result = await this.db.query(
      `UPDATE projects SET image_album = (
         SELECT jsonb_agg(d) FROM jsonb_array_elements(COALESCE(image_album, $1::jsonb)) d
         WHERE COALESCE(d->>'url', d #>> '{}') <> $2
       ), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING image_album`,
      ['[]', imageUrl, projectId]
    );

    try {
      const mediaResult = await this.db.query(
        'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
        [imageUrl]
      );

      let filePath = mediaResult.rows[0]?.file_path || null;
      if (!filePath) {
          const relativePath = imageUrl.startsWith('/uploads/')
            ? imageUrl.slice('/uploads/'.length)
            : imageUrl.startsWith('/media/')
            ? imageUrl.slice('/media/'.length)
            : imageUrl;
        filePath = path.resolve(__dirname, '../../../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);
      }

      if (filePath) {
        try {
          await fs.unlink(filePath);
        } catch (err) {
          console.error('Failed to delete physical media file:', err);
        }
      }

      await this.db.query(
        'DELETE FROM media_files WHERE file_url = $1',
        [imageUrl]
      );
    } catch (err) {
      console.error('Failed to delete media file record:', err);
    }

    const project = await this.getById(projectId);
    if (project) {
      this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: project
      }).catch(() => {});
    }

    return result.rows[0]?.image_album || [];
  }

  async promoteToCover(projectId: string, imageUrl: string) {
    const project = await this.getById(projectId);
    if (!project) {
      return null;
    }

    const previousCoverUrl = project.cover_image_url;

    if (previousCoverUrl && previousCoverUrl !== imageUrl) {
      try {
        const mediaResult = await this.db.query(
          'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
          [previousCoverUrl]
        );

        if (mediaResult.rows[0]?.file_path) {
          try {
            await fs.unlink(mediaResult.rows[0].file_path);
          } catch (err) {
            console.error('Failed to delete previous cover file:', err);
          }
        }

        await this.db.query(
          'DELETE FROM media_files WHERE file_url = $1',
          [previousCoverUrl]
        );
      } catch (err) {
        console.error('Failed to clear previous cover media record:', err);
      }
    }

    const result = await this.db.query(
      'UPDATE projects SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [imageUrl, projectId]
    );

    if (!result.rows[0]) {
      return null;
    }

    const updatedProject = this.normalizeProjectRecord(result.rows[0]);
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: updatedProject
    }).catch(() => {});

    return updatedProject;
  }

  async uploadCover(projectId: string, coverUrl: string, uploadedBy: string, fileInfo?: { originalName: string; path: string; mimeType: string; size: number }) {
    const project = await this.getById(projectId);
    if (!project) {
      return null;
    }

    const previousCoverUrl = project.cover_image_url;

    if (previousCoverUrl && previousCoverUrl !== coverUrl) {
      try {
        const mediaResult = await this.db.query(
          'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
          [previousCoverUrl]
        );

        if (mediaResult.rows[0]?.file_path) {
          try {
            await fs.unlink(mediaResult.rows[0].file_path);
          } catch (err) {
            console.error('Failed to delete previous cover file:', err);
          }
        }

        await this.db.query(
          'DELETE FROM media_files WHERE file_url = $1',
          [previousCoverUrl]
        );
      } catch (err) {
        console.error('Failed to clear previous cover media record:', err);
      }
    }

    const result = await this.db.query(
      'UPDATE projects SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [coverUrl, projectId]
    );

    if (!result.rows[0]) {
      return null;
    }

    if (fileInfo) {
      try {
        await this.db.query(
          `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, project_id, is_public)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            fileInfo.originalName,
            path.basename(fileInfo.path),
            fileInfo.mimeType,
            fileInfo.size,
            fileInfo.mimeType.startsWith('video') ? 'video' : 'image',
            'local',
            fileInfo.path,
            coverUrl,
            uploadedBy,
            projectId,
            true,
          ]
        );
      } catch (err) {
        console.error('Failed to register cover media:', err);
      }
    }

    const updatedProject = this.normalizeProjectRecord(result.rows[0]);
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: updatedProject
    }).catch(() => {});

    return updatedProject;
  }

  async removeCoverImage(projectId: string) {
    const project = await this.getById(projectId);
    if (!project) {
      return null;
    }

    const coverUrl = project.cover_image_url;

    const result = await this.db.query(
      'UPDATE projects SET cover_image_url = NULL, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING cover_image_url',
      [projectId]
    );

    if (coverUrl) {
      try {
        const mediaResult = await this.db.query(
          'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
          [coverUrl]
        );

        let filePath = mediaResult.rows[0]?.file_path || null;
        if (!filePath) {
          const relativePath = coverUrl.startsWith('/uploads/')
            ? coverUrl.slice('/uploads/'.length)
            : coverUrl.startsWith('/media/')
            ? coverUrl.slice('/media/'.length)
            : coverUrl;
           filePath = path.resolve(__dirname, '../../../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);
        }

        if (filePath) {
          try {
            await fs.unlink(filePath);
          } catch (err) {
            console.error('Failed to delete physical cover file:', err);
          }
        }

        await this.db.query(
          'DELETE FROM media_files WHERE file_url = $1',
          [coverUrl]
        );
      } catch (err) {
        console.error('Failed to delete media file record:', err);
      }
    }

    const updatedProject = await this.getById(projectId);
    if (updatedProject) {
      this.smartPostService.upsertEntityPost({
        type: 'cover_changed',
        entityData: updatedProject
      }).catch(() => {});
    }

    return result.rows[0]?.cover_image_url;
  }

  async getACL(projectId: string) {
    const result = await this.db.query(
      'SELECT acl FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    if (!result.rows[0]) {
      return null;
    }

    return result.rows[0]?.acl || {};
  }

  async getAssignments(projectId: string) {
    const result = await this.db.query(
      'SELECT assignment FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    if (!result.rows[0]) {
      return [];
    }

    const assignment = result.rows[0]?.assignment;
    if (typeof assignment === 'string') {
      try {
        return JSON.parse(assignment);
      } catch {
        return [];
      }
    }

    return Array.isArray(assignment) ? assignment : [];
  }

  async addLaborRow(data: { projectId: string; taskId?: string; date?: string; hours?: number; description?: string; userId?: string; rate?: number; createdBy?: string; [key: string]: unknown }) {
    const { projectId, taskId, date, hours, description, userId, rate, createdBy } = data;

    const laborRow = {
      id: Date.now().toString(),
      projectId,
      taskId: taskId || null,
      date: date || new Date().toISOString().split('T')[0],
      hours: hours || 0,
      description: description || '',
      userId: userId || createdBy,
      rate: rate || 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await this.db.query(
      `UPDATE projects SET metadata = jsonb_set(
         COALESCE(metadata, '{}'::jsonb),
         '{laborRows}',
         COALESCE(metadata->'laborRows', '[]'::jsonb) || $1::jsonb
       ), updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL`,
      [JSON.stringify(laborRow), projectId]
    );

    return laborRow;
  }

  async getLaborRows(filters: { projectId?: string; taskId?: string; dateFrom?: string; dateTo?: string; userId?: string; page?: number; limit?: number }) {
    const { projectId, taskId, dateFrom, dateTo, userId, page = 1, limit = 50 } = filters;

    const result = await this.db.query(
      'SELECT metadata FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    if (!result.rows[0]) {
      return [];
    }

    const metadata = result.rows[0]?.metadata || {};
    const laborRows: { taskId?: string; date: string; userId?: string; id?: string }[] = Array.isArray(metadata.laborRows) ? metadata.laborRows : [];

    let filtered = laborRows;

    if (taskId) {
      filtered = filtered.filter((row) => row.taskId === taskId);
    }

    if (dateFrom) {
      filtered = filtered.filter((row) => row.date >= dateFrom);
    }

    if (dateTo) {
      filtered = filtered.filter((row) => row.date <= dateTo);
    }

    if (userId) {
      filtered = filtered.filter((row) => row.userId === userId);
    }

    const offset = (page - 1) * limit;
    return filtered.slice(offset, offset + limit);
  }

  async updateLaborRow(id: string, data: Record<string, unknown>) {
    const projectsResult = await this.db.query(
      `SELECT id, metadata FROM projects WHERE metadata->'laborRows' IS NOT NULL AND deleted_at IS NULL`
    );

    for (const row of projectsResult.rows) {
      const laborRows: { id?: string }[] = row.metadata?.laborRows || [];
      const existingRow = Array.isArray(laborRows) ? laborRows.find((r) => String(r.id) === String(id)) : null;
      if (existingRow) {
        const updatedRow = { ...existingRow, ...data, id: existingRow.id, updatedAt: new Date().toISOString() };
        const updatedRows = laborRows.map((r) => String(r.id) === String(id) ? updatedRow : r);

        const result = await this.db.query(
          `UPDATE projects SET metadata = jsonb_set(metadata, '{laborRows}', $1::jsonb), updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING 1`,
          [JSON.stringify(updatedRows), row.id]
        );

        if (result.rows[0]) {
          return updatedRow;
        }
      }
    }

    return null;
  }

  async deleteLaborRow(id: string): Promise<boolean> {
    const projectsResult = await this.db.query(
      `SELECT id, metadata FROM projects WHERE metadata->'laborRows' IS NOT NULL AND deleted_at IS NULL`
    );

    for (const row of projectsResult.rows) {
      const laborRows = row.metadata?.laborRows || [];
      const hasRow = Array.isArray(laborRows) && laborRows.some((r) => String(r.id) === String(id));
      if (hasRow) {
        const result = await this.db.query(
          `UPDATE projects SET metadata = jsonb_set(
             metadata,
             '{laborRows}',
             (SELECT jsonb_agg(r) FROM jsonb_array_elements(COALESCE(metadata->'laborRows', '[]'::jsonb)) r WHERE r->>'id' <> $1)
           ), updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING 1`,
          [id, row.id]
        );
        return !!result.rows[0];
      }
    }

    return false;
  }
}

export default ProjectService;
