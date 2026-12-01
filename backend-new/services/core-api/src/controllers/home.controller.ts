import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import { getUserStorageBreakdown } from '../utils/storage.utils';

class HomeController {
  private db = getDatabase();

  async getHome(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      console.log('HOME_CONTROLLER userId:', userId);

      const [usersCount, projectsCount, activitiesCount, resourcesCount, postsCount] = await Promise.all([
        this.db.query('SELECT COUNT(*) FROM users WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) FROM projects WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) FROM activities WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) FROM resources WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) FROM posts WHERE deleted_at IS NULL')
      ]);

      const stats = {
        totalUsers: parseInt(usersCount.rows[0]?.count || '0', 10),
        totalProjects: parseInt(projectsCount.rows[0]?.count || '0', 10),
        totalActivities: parseInt(activitiesCount.rows[0]?.count || '0', 10),
        totalResources: parseInt(resourcesCount.rows[0]?.count || '0', 10),
        totalPosts: parseInt(postsCount.rows[0]?.count || '0', 10)
      };

      let myContent = {
        projects: 0,
        activities: 0,
        resources: 0,
        deliverables: 0
      };

      if (userId) {
        const [myProjectsResult, myActivitiesResult, myResourcesResult, myDeliverablesResult] = await Promise.all([
          this.db.query(
            `SELECT COUNT(DISTINCT p.id) as count
             FROM projects p
             WHERE p.deleted_at IS NULL
               AND (p.creator_id = $1 OR p.team @> $2::jsonb)`,
            [userId, JSON.stringify([{ userId }])]
          ),
          this.db.query(
            `SELECT COUNT(DISTINCT a.id) as count
             FROM activities a
             WHERE a.deleted_at IS NULL
               AND (a.creator_id = $1 OR a.metadata->'assignments' @> $2::jsonb)`,
            [userId, JSON.stringify([{ targetUserId: userId }])]
          ),
          this.db.query(
            `SELECT COUNT(DISTINCT r.id) as count
             FROM resources r
             WHERE r.deleted_at IS NULL
               AND (r.creator_id = $1 OR r.users @> $2::jsonb)`,
            [userId, JSON.stringify([{ userId }])]
          ),
          this.db.query(
            `SELECT COUNT(DISTINCT r.id) as count
             FROM resources r
             WHERE r.deleted_at IS NULL
               AND r.metadata->>'isDeliverable' = 'true'
               AND (r.creator_id = $1 OR r.users @> $2::jsonb)`,
            [userId, JSON.stringify([{ userId }])]
          )
        ]);

        console.log('HOME_CONTROLLER myProjectsResult:', myProjectsResult.rows[0]);
        console.log('HOME_CONTROLLER myActivitiesResult:', myActivitiesResult.rows[0]);
        console.log('HOME_CONTROLLER myResourcesResult:', myResourcesResult.rows[0]);
        console.log('HOME_CONTROLLER myDeliverablesResult:', myDeliverablesResult.rows[0]);

        myContent = {
          projects: parseInt(myProjectsResult.rows[0]?.count || '0', 10),
          activities: parseInt(myActivitiesResult.rows[0]?.count || '0', 10),
          resources: parseInt(myResourcesResult.rows[0]?.count || '0', 10),
          deliverables: parseInt(myDeliverablesResult.rows[0]?.count || '0', 10)
        };
      }

      console.log('HOME_CONTROLLER myContent:', myContent);

      const recentActivitiesResult = await this.db.query(
        `SELECT p.id, p.entity_id, p.entity_type, p.content, p.created_at, p.project_id, p.project_name,
                u.id as user_id, u.name as user_name, u.username as user_username, u.avatar_url as user_avatar
         FROM posts p
         LEFT JOIN users u ON p.user_id = u.id
         WHERE p.deleted_at IS NULL
         ORDER BY p.created_at DESC
         LIMIT 10`
      );

      const recentActivities = recentActivitiesResult.rows.map((post: any) => ({
        id: post.id,
        type: post.entity_type || 'post',
        action: post.content || 'Post created',
        description: post.project_name || post.entity_id || '',
        userId: post.user_id,
        userName: post.user_name || 'Unknown',
        userAvatar: post.user_avatar || undefined,
        entityId: post.entity_id || post.id,
        entityName: post.project_name || post.entity_type || 'Post',
        entityType: post.entity_type || 'post',
        createdAt: post.created_at
      }));

const upcomingDeadlinesResult = await this.db.query(
        `WITH user_projects AS (
           SELECT p.id, p.title as project_name, p.metadata,
                  p.projectname,
                  p.planned_start_date, p.planned_finish_date,
                  p.actual_start_date, p.actual_finish_date
           FROM projects p
           WHERE p.deleted_at IS NULL
             AND (p.creator_id = $1 OR p.team @> $4::jsonb)
         ),
         project_milestones AS (
           SELECT 
             up.id as project_id,
             up.project_name,
             up.metadata,
             jsonb_array_elements(COALESCE(up.metadata->'schedule'->'milestones', '[]'::jsonb)) as milestone
           FROM user_projects up
         ),
         filtered_project_milestones AS (
           SELECT 
             project_id,
             project_name,
             metadata,
             milestone->>'id' as milestone_id,
             milestone->>'name' as milestone_name,
             milestone->>'plannedDate' as milestone_planned_date,
             milestone->>'actualDate' as milestone_actual_date,
             milestone->>'status' as milestone_status
           FROM project_milestones
           WHERE milestone->>'plannedDate' IS NOT NULL
         ),
         user_activities AS (
           SELECT a.id, a.title, a.description, a.status, a.project_id, a.metadata, a.parent_activity_id,
                  a.planned_start_date, a.planned_finish_date,
                  a.actual_start_date, a.actual_finish_date,
                  p.title as projectName,
                  pa.title as parentActivityTitle,
                  pa.metadata as parentMetadata
           FROM activities a
           LEFT JOIN projects p ON a.project_id = p.id
           LEFT JOIN activities pa ON a.parent_activity_id = pa.id
           WHERE a.deleted_at IS NULL
             AND (
               a.creator_id = $1 
               OR a.metadata->'assignments' @> $2::jsonb
               OR (a.parent_activity_id IS NOT NULL AND pa.creator_id = $1)
               OR (a.parent_activity_id IS NOT NULL AND pa.metadata->'assignments' @> $2::jsonb)
             )
         ),
         activity_milestones AS (
           SELECT 
             ua.id as activity_id,
             ua.title as activity_title,
             ua.description as activity_description,
             ua.status as activity_status,
             ua.project_id,
             ua.projectName,
             ua.parent_activity_id,
             ua.parentActivityTitle,
             ua.metadata,
             jsonb_array_elements(COALESCE(ua.metadata->'schedule'->'milestones', '[]'::jsonb)) as milestone
           FROM user_activities ua
         ),
         filtered_activity_milestones AS (
           SELECT 
             activity_id,
             activity_title,
             activity_description,
             activity_status,
             project_id,
             projectName,
             parent_activity_id,
             parentActivityTitle,
             metadata,
             milestone->>'id' as milestone_id,
             milestone->>'name' as milestone_name,
             milestone->>'plannedDate' as milestone_planned_date,
             milestone->>'actualDate' as milestone_actual_date,
             milestone->>'status' as milestone_status
           FROM activity_milestones
           WHERE milestone->>'plannedDate' IS NOT NULL
         ),
         activity_tasks AS (
           SELECT 
             ua.id as activity_id,
             ua.title as activity_title,
             ua.description as activity_description,
             ua.status as activity_status,
             ua.project_id,
             ua.projectName,
             ua.parent_activity_id,
             ua.parentActivityTitle,
             ua.metadata,
             jsonb_array_elements(COALESCE(ua.metadata->'schedule'->'tasks', '[]'::jsonb)) as task
           FROM user_activities ua
         ),
         filtered_tasks AS (
            SELECT 
              activity_id,
              activity_title,
              activity_description,
              activity_status,
              project_id,
              projectName,
              parent_activity_id,
              parentActivityTitle,
              metadata,
              task->>'id' as task_id,
              task->>'name' as task_name,
              task->>'startDate' as task_start_date,
              task->>'endDate' as task_end_date,
              task->>'status' as task_status,
              task->'assignees' as task_assignees
            FROM activity_tasks
            WHERE task->'assignees' @> $3::jsonb
              AND task->>'endDate' IS NOT NULL
         ),
         project_dates AS (
           SELECT
             up.id as project_id,
             up.project_name,
             up.projectname,
             up.metadata,
             up.planned_start_date,
             up.planned_finish_date,
             up.actual_start_date,
             up.actual_finish_date
           FROM user_projects up
         ),
         activity_dates AS (
           SELECT
             ua.id as activity_id,
             ua.title as activity_title,
             ua.description as activity_description,
             ua.status as activity_status,
             ua.project_id,
             ua.projectName,
             ua.parent_activity_id,
             ua.parentActivityTitle,
             ua.metadata,
             ua.planned_start_date,
             ua.planned_finish_date,
             ua.actual_start_date,
             ua.actual_finish_date
           FROM user_activities ua
         ),
         combined AS (
           -- Project milestones
           SELECT 
             fpm.milestone_id as id,
             'milestone' as type,
             fpm.milestone_name as title,
             fpm.project_name as description,
              fpm.milestone_planned_date as dueDate,
              fpm.milestone_planned_date as startDate,
              NULL as planned_start_date,
              NULL as actual_start_date,
              NULL as planned_finish_date,
              NULL as actual_finish_date,
              fpm.milestone_status as status,
             fpm.project_id,
             fpm.project_name as projectName,
             NULL as parent_activity_id,
             NULL as parentActivityTitle,
             fpm.metadata,
             fpm.project_name as activity_title,
             NULL as activity_id
           FROM filtered_project_milestones fpm
           
           UNION ALL
           
           -- Activity milestones
           SELECT 
             fam.milestone_id as id,
             'milestone' as type,
             fam.milestone_name as title,
             fam.activity_title as description,
              fam.milestone_planned_date as dueDate,
              fam.milestone_planned_date as startDate,
              NULL as planned_start_date,
              NULL as actual_start_date,
              NULL as planned_finish_date,
              NULL as actual_finish_date,
              fam.milestone_status as status,
             fam.project_id,
             fam.projectName,
             fam.parent_activity_id,
             fam.parentActivityTitle,
             fam.metadata,
             fam.activity_title as activity_title,
             fam.activity_id
           FROM filtered_activity_milestones fam
           
           UNION ALL
           
           -- Activity tasks
           SELECT 
             ft.task_id as id,
             'task' as type,
             ft.task_name as title,
             ft.activity_description as description,
              ft.task_end_date as dueDate,
              ft.task_start_date as startDate,
              NULL as planned_start_date,
              NULL as actual_start_date,
              NULL as planned_finish_date,
              NULL as actual_finish_date,
              ft.task_status as status,
             ft.project_id,
             ft.projectName,
             ft.parent_activity_id,
             ft.parentActivityTitle,
             ft.metadata,
             ft.activity_title,
             ft.activity_id
            FROM filtered_tasks ft

            UNION ALL

            -- Project start/finish dates (from schedule tab)
            SELECT
              pd.project_id::text || '_start' as id,
              'project' as type,
              COALESCE(pd.projectname, pd.project_name) || ' — ' ||
                CASE WHEN pd.actual_start_date IS NOT NULL THEN 'Actual Start'
                     ELSE 'Planned Start' END as title,
              COALESCE(pd.projectname, pd.project_name) as description,
              COALESCE(pd.actual_start_date, pd.planned_start_date)::text as dueDate,
              COALESCE(pd.actual_start_date, pd.planned_start_date)::text as startDate,
              pd.planned_start_date::text as planned_start_date,
              pd.actual_start_date::text as actual_start_date,
              NULL as planned_finish_date,
              NULL as actual_finish_date,
              'active' as status,
              pd.project_id,
              COALESCE(pd.projectname, pd.project_name) as projectName,
              NULL as parent_activity_id,
              NULL as parentActivityTitle,
              pd.metadata,
              COALESCE(pd.projectname, pd.project_name) as activity_title,
              NULL as activity_id
            FROM project_dates pd
            WHERE COALESCE(pd.actual_start_date, pd.planned_start_date) IS NOT NULL

            UNION ALL

            SELECT
              pd.project_id::text || '_finish' as id,
              'project' as type,
              COALESCE(pd.projectname, pd.project_name) || ' — ' ||
                CASE WHEN pd.actual_finish_date IS NOT NULL THEN 'Actual Finish'
                     ELSE 'Planned Finish' END as title,
              COALESCE(pd.projectname, pd.project_name) as description,
              COALESCE(pd.actual_finish_date, pd.planned_finish_date)::text as dueDate,
              NULL as startDate,
              NULL as planned_start_date,
              NULL as actual_start_date,
              pd.planned_finish_date::text as planned_finish_date,
              pd.actual_finish_date::text as actual_finish_date,
              'active' as status,
              pd.project_id,
              COALESCE(pd.projectname, pd.project_name) as projectName,
              NULL as parent_activity_id,
              NULL as parentActivityTitle,
              pd.metadata,
              COALESCE(pd.projectname, pd.project_name) as activity_title,
              NULL as activity_id
            FROM project_dates pd
            WHERE COALESCE(pd.actual_finish_date, pd.planned_finish_date) IS NOT NULL

            UNION ALL

            -- Activity start/finish dates (from schedule tab)
            SELECT
              ad.activity_id::text || '_start' as id,
              'activity' as type,
              ad.activity_title || ' — ' ||
                CASE WHEN ad.actual_start_date IS NOT NULL THEN 'Actual Start'
                     ELSE 'Planned Start' END as title,
              ad.activity_description as description,
              COALESCE(ad.actual_start_date, ad.planned_start_date)::text as dueDate,
              COALESCE(ad.actual_start_date, ad.planned_start_date)::text as startDate,
              ad.planned_start_date::text as planned_start_date,
              ad.actual_start_date::text as actual_start_date,
              NULL as planned_finish_date,
              NULL as actual_finish_date,
              ad.activity_status as status,
              ad.project_id,
              ad.projectName,
              ad.parent_activity_id,
              ad.parentActivityTitle,
              ad.metadata,
              ad.activity_title,
              ad.activity_id
            FROM activity_dates ad
            WHERE COALESCE(ad.actual_start_date, ad.planned_start_date) IS NOT NULL

            UNION ALL

            SELECT
              ad.activity_id::text || '_finish' as id,
              'activity' as type,
              ad.activity_title || ' — ' ||
                CASE WHEN ad.actual_finish_date IS NOT NULL THEN 'Actual Finish'
                     ELSE 'Planned Finish' END as title,
              ad.activity_description as description,
              COALESCE(ad.actual_finish_date, ad.planned_finish_date)::text as dueDate,
              NULL as startDate,
              NULL as planned_start_date,
              NULL as actual_start_date,
              ad.planned_finish_date::text as planned_finish_date,
              ad.actual_finish_date::text as actual_finish_date,
              ad.activity_status as status,
              ad.project_id,
              ad.projectName,
              ad.parent_activity_id,
              ad.parentActivityTitle,
              ad.metadata,
              ad.activity_title,
              ad.activity_id
            FROM activity_dates ad
            WHERE COALESCE(ad.actual_finish_date, ad.planned_finish_date) IS NOT NULL
          )
         SELECT * FROM combined
         ORDER BY 
           CASE WHEN (dueDate)::date < CURRENT_DATE THEN 0 ELSE 1 END,
           (dueDate)::date ASC
         LIMIT 10`,
        [userId, JSON.stringify([{ targetUserId: userId }]), JSON.stringify([userId]), JSON.stringify([{ userId }])]
      );

      const now = new Date();
      const upcomingDeadlines = upcomingDeadlinesResult.rows.map((deadline: any) => {
        const dueDate = deadline.dueDate ? new Date(deadline.dueDate).toISOString() : new Date().toISOString();
        const due = deadline.dueDate ? new Date(deadline.dueDate) : null;
        const daysRemaining = due ? Math.max(0, Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : 0;
        
        let priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium';
        if (daysRemaining <= 1) priority = 'urgent';
        else if (daysRemaining <= 3) priority = 'high';
        else if (daysRemaining <= 7) priority = 'medium';
        else priority = 'low';

        const statusMap: Record<string, 'pending' | 'in_progress'> = {
          draft: 'pending',
          active: 'in_progress',
          completed: 'in_progress',
          archived: 'pending',
          // Map task statuses
          pending: 'pending',
          in_progress: 'in_progress',
          blocked: 'pending',
        };
        const status = statusMap[deadline.status] || 'pending';

        const metadata = deadline.metadata || {};
        const assignments = Array.isArray(metadata.assignments) ? metadata.assignments : [];
        const firstAssignee = assignments[0] || {};
        const assigneeId = firstAssignee.targetUserId || firstAssignee.userId || undefined;
        const assigneeName = firstAssignee.name || firstAssignee.username || undefined;

        // Include parent activity title in description for sub-tasks
        let description = deadline.description || '';
        if (deadline.parent_activity_id && deadline.parentActivityTitle) {
          description = `${deadline.parentActivityTitle} › ${description}`.trim();
        }

        return {
          id: deadline.id,
          type: deadline.type || 'task',
          title: deadline.title || '',
          description,
          dueDate,
          startDate: deadline.startDate ? new Date(deadline.startDate).toISOString() : undefined,
          plannedStartDate: deadline.planned_start_date ? new Date(deadline.planned_start_date).toISOString() : undefined,
          actualStartDate: deadline.actual_start_date ? new Date(deadline.actual_start_date).toISOString() : undefined,
          plannedFinishDate: deadline.planned_finish_date ? new Date(deadline.planned_finish_date).toISOString() : undefined,
          actualFinishDate: deadline.actual_finish_date ? new Date(deadline.actual_finish_date).toISOString() : undefined,
          priority,
          projectId: deadline.project_id || undefined,
          projectName: deadline.projectName || undefined,
          assigneeId,
          assigneeName,
          status,
          activityId: deadline.activity_id || undefined,
          activityTitle: deadline.activity_title || undefined,
        };
      });

      const notificationsResult = userId
        ? await this.db.query(
            `SELECT id, type, message, message_fa, meta, item_id, read_by, created_at
             FROM inbox
             WHERE to_user_id = $1
             ORDER BY created_at DESC
             LIMIT 20`,
            [userId]
          )
        : { rows: [] };

      const notifications = notificationsResult.rows.map((notification: any) => {
        const type = notification.type || 'info';
        const itemId = notification.item_id;
        const actionUrl = itemId ? `/${type}/${itemId}` : undefined;
        const title = (notification.message || '').split(':')[0] || type.charAt(0).toUpperCase() + type.slice(1);
        return {
          id: notification.id,
          type,
          title,
          message: notification.message,
          messageFa: notification.message_fa,
          isRead: notification.read_by ? notification.read_by.includes(userId) : false,
          createdAt: notification.created_at,
          actionUrl
        };
      });

      const activityChartResult = await this.db.query(
        `SELECT DATE(created_at) as date, COUNT(*) as count
         FROM activities
         WHERE deleted_at IS NULL
           AND created_at >= NOW() - INTERVAL '30 days'
         GROUP BY DATE(created_at)
         ORDER BY date ASC`
      );

      const activityChart = activityChartResult.rows.map((row: any) => ({
        date: row.date,
        activities: parseInt(row.count || '0', 10),
        projects: 0,
        resources: 0
      }));

      res.json({
        stats,
        recentActivities,
        upcomingDeadlines,
        notifications,
        activityChart,
        myContent
      });
    } catch (error) {
      next(error);
    }
  }

  async getUserStorage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const breakdown = await getUserStorageBreakdown(userId);

      const entityDetails = await Promise.all(
        breakdown.entities.map(async (entity) => {
          let name = '';
          let createdAt: string | null = null;

          if (entity.entityType === 'project') {
            const result = await this.db.query(
              'SELECT projectname, created_at FROM projects WHERE id = $1 AND deleted_at IS NULL',
              [entity.entityId]
            );
            if (result.rows[0]) {
              name = result.rows[0].projectname;
              createdAt = result.rows[0].created_at;
            }
          } else if (entity.entityType === 'activity') {
            const result = await this.db.query(
              'SELECT title, created_at FROM activities WHERE id = $1 AND deleted_at IS NULL',
              [entity.entityId]
            );
            if (result.rows[0]) {
              name = result.rows[0].title;
              createdAt = result.rows[0].created_at;
            }
          } else if (entity.entityType === 'resource') {
            const result = await this.db.query(
              'SELECT title, created_at FROM resources WHERE id = $1 AND deleted_at IS NULL',
              [entity.entityId]
            );
            if (result.rows[0]) {
              name = result.rows[0].title;
              createdAt = result.rows[0].created_at;
            }
          } else if (entity.entityType === 'user') {
            if (entity.entityId !== userId) {
              return null;
            }
            const result = await this.db.query(
              'SELECT username, created_at FROM users WHERE id = $1 AND deleted_at IS NULL',
              [entity.entityId]
            );
            if (result.rows[0]) {
              name = result.rows[0].username;
              createdAt = result.rows[0].created_at;
            }
          }

          return {
            entityType: entity.entityType,
            entityId: entity.entityId,
            name,
            createdAt,
            sizeBytes: entity.sizeBytes
          };
        })
      );

      const validEntities = entityDetails.filter((item): item is NonNullable<typeof item> => item !== null);
      const totalBytes = validEntities.reduce((sum, entity) => sum + entity.sizeBytes, 0);

      res.json({
        totalBytes,
        totalEntities: validEntities.length,
        entities: validEntities
      });
    } catch (error) {
      next(error);
    }
  }

  async getAdminStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const [usersResult, projectsResult, postsResult, adsResult, activitiesResult, resourcesResult] = await Promise.all([
        this.db.query('SELECT COUNT(*) as count FROM users WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) as count FROM projects WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) as count FROM posts WHERE deleted_at IS NULL'),
        this.db.query("SELECT COUNT(*) as count FROM ads WHERE is_active = true"),
        this.db.query('SELECT COUNT(*) as count FROM activities WHERE deleted_at IS NULL'),
        this.db.query('SELECT COUNT(*) as count FROM resources WHERE deleted_at IS NULL'),
      ]);

      res.json({
        totalUsers: parseInt(usersResult.rows[0]?.count || '0', 10),
        totalProjects: parseInt(projectsResult.rows[0]?.count || '0', 10),
        totalPosts: parseInt(postsResult.rows[0]?.count || '0', 10),
        activeAds: parseInt(adsResult.rows[0]?.count || '0', 10),
        totalActivities: parseInt(activitiesResult.rows[0]?.count || '0', 10),
        totalResources: parseInt(resourcesResult.rows[0]?.count || '0', 10),
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new HomeController();

