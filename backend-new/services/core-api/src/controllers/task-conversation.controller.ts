import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import { v4 as uuidv4 } from 'uuid';

interface TaskInfo {
  conversationId?: string;
  title?: string;
  name?: string;
  assignees?: string[];
  [key: string]: unknown;
}

class TaskConversationController {
  private db = getDatabase();

  private getTasksFromEntity(entity: Record<string, unknown>) {
    const schedule = (() => {
      const meta = entity.metadata as Record<string, unknown> | undefined;
      if (meta && typeof meta === 'object' && meta.schedule && typeof meta.schedule === 'object') {
        return meta.schedule;
      }
      if (entity.schedule && typeof entity.schedule === 'object') {
        return entity.schedule;
      }
      return {};
    })();
    const tasks = (schedule as Record<string, unknown>).tasks;
    return Array.isArray(tasks) ? tasks : [];
  }

  private async findProjectTask(projectId: string, taskId: string): Promise<{ task: TaskInfo; creatorId: string } | null> {
    const projectResult = await this.db.query('SELECT * FROM projects WHERE id = $1 AND deleted_at IS NULL', [projectId]);
    if (!projectResult.rows[0]) return null;

    const project = projectResult.rows[0];
    const tasks = this.getTasksFromEntity(project);
    const task = tasks.find((t) => String(t.id) === String(taskId));
    if (!task) return null;

    return {
      task,
      creatorId: project.creator_id || project.creatorId,
    };
  }

  private async findActivityTask(activityId: string, taskId: string): Promise<{ task: TaskInfo; creatorId: string } | null> {
    const activityResult = await this.db.query('SELECT * FROM activities WHERE id = $1 AND deleted_at IS NULL', [activityId]);
    if (!activityResult.rows[0]) return null;

    const activity = activityResult.rows[0];
    const tasks = this.getTasksFromEntity(activity);
    const task = tasks.find((t) => String(t.id) === String(taskId));
    if (!task) return null;

    return {
      task,
      creatorId: activity.creator_id || '',
    };
  }

  async getOrCreate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentUserId = req.user?.userId;

      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const path = String(req.path || req.originalUrl || '');
      let entityType = '';
      if (path.includes('/projects/')) {
        entityType = 'projects';
      } else if (path.includes('/activities/')) {
        entityType = 'activities';
      }
      const entityId = String(req.params.id || '');
      const taskId = String(req.params.tid || '');

      if (!entityType || !entityId || !taskId) {
        res.status(400).json({ error: 'INVALID_PARAMS', message: 'Missing entityType, entityId, or taskId' });
        return;
      }

      let found: { task: TaskInfo; creatorId: string } | null = null;
      if (entityType === 'projects') {
        found = await this.findProjectTask(entityId, taskId);
      } else if (entityType === 'activities') {
        found = await this.findActivityTask(entityId, taskId);
      } else {
        res.status(400).json({ error: 'INVALID_ENTITY_TYPE', message: 'entityType must be projects or activities' });
        return;
      }

      if (!found) {
        res.status(404).json({ error: 'TASK_NOT_FOUND', message: 'Task not found' });
        return;
      }

      const { task, creatorId } = found;

      if (task.conversationId) {
        const existingConversation = await this.db.query(
          'SELECT * FROM conversations WHERE id = $1 AND deleted_at IS NULL',
          [task.conversationId]
        );
        if (existingConversation.rows[0]) {
          res.json(existingConversation.rows[0]);
          return;
        }
      }

      const taskTitle = String(task.title || task.name || 'Untitled Task');
      const assignees = Array.isArray(task.assignees) ? task.assignees : [];
      const participantIds = Array.from(new Set([currentUserId, creatorId, ...assignees].filter(Boolean)));

      const conversationId = uuidv4();
      const now = new Date().toISOString();

      await this.db.query(
        `INSERT INTO conversations (id, type, name, participants, created_by, settings, metadata, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          conversationId,
          'group',
          `Task: ${taskTitle}`,
          participantIds,
          currentUserId,
          JSON.stringify({}),
           JSON.stringify({ entityType, entityId, taskId, taskTitle }),
          now,
          now,
        ]
      );

      const participantRows = participantIds.map((userId: string, index: number) => ({
        id: uuidv4(),
        conversation_id: conversationId,
        user_id: userId,
        role: index === 0 ? 'admin' : 'member',
        joined_at: now,
      }));

      for (const participant of participantRows) {
        await this.db.query(
          `INSERT INTO conversation_participants (id, conversation_id, user_id, role, joined_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (conversation_id, user_id) DO NOTHING`,
          [participant.id, participant.conversation_id, participant.user_id, participant.role, participant.joined_at]
        );
      }

      const entityTable = entityType === 'projects' ? 'projects' : 'activities';
      const entityResult = await this.db.query(`SELECT * FROM ${entityTable} WHERE id = $1 AND deleted_at IS NULL`, [entityId]);
      if (entityResult.rows[0]) {
        const entity = entityResult.rows[0];
        const schedule = this.getTasksFromEntity(entity);
        const updatedTasks = schedule.map((t) => String(t.id) === String(taskId) ? { ...t, conversationId } : t);

        const updatedMetadata = {
          ...(entity.metadata || {}),
          schedule: {
            ...((entity.metadata && entity.metadata.schedule) || {}),
            tasks: updatedTasks,
          },
        };

        await this.db.query(
          `UPDATE ${entityTable} SET metadata = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL`,
          [JSON.stringify(updatedMetadata), entityId]
        );
      }

      const conversation = await this.db.query('SELECT * FROM conversations WHERE id = $1', [conversationId]);
      res.status(201).json(conversation.rows[0]);
    } catch (error) {
      console.error('getOrCreate task conversation error:', error);
      next(error);
    }
  }
}

export default new TaskConversationController();
