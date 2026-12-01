import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import aiAssistantService from '@shared/services/ai-assistant.service';

class AIAssistantController {
  private db = getDatabase();

  async getProjectHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const projectResult = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [projectId]
      );

      if (!projectResult.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const healthScore = aiAssistantService.calculateProjectHealth(
        projectResult.rows[0],
        activitiesResult.rows
      );

      res.json(healthScore);
    } catch (error) {
      next(error);
    }
  }

  async getOverdueActivities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const overdueActivities = aiAssistantService.detectOverdueActivities(activitiesResult.rows);

      res.json(overdueActivities);
    } catch (error) {
      next(error);
    }
  }

  async getTeamAnalysis(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const projectResult = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [projectId]
      );

      if (!projectResult.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const teamAnalysis = aiAssistantService.analyzeTeam(
        projectResult.rows[0],
        activitiesResult.rows
      );

      res.json(teamAnalysis);
    } catch (error) {
      next(error);
    }
  }

  async getDocumentReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { entityType, entityId } = req.params;

      if (!['project', 'activity', 'resource'].includes(entityType)) {
        res.status(400).json({
          error: 'INVALID_ENTITY_TYPE',
          message: 'Entity type must be project, activity, or resource'
        });
        return;
      }

      const tableName = entityType === 'project' ? 'projects' : 
                       entityType === 'activity' ? 'activities' : 'resources';

      const entityResult = await this.db.query(
        `SELECT * FROM ${tableName} WHERE id = $1`,
        [entityId]
      );

      if (!entityResult.rows[0]) {
        res.status(404).json({
          error: 'ENTITY_NOT_FOUND',
          message: `${entityType} not found`
        });
        return;
      }

      const documentReview = aiAssistantService.reviewDocuments(
        entityResult.rows[0],
        entityType as 'project' | 'activity' | 'resource'
      );

      res.json(documentReview);
    } catch (error) {
      next(error);
    }
  }

  async getInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const projectResult = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [projectId]
      );

      if (!projectResult.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const insights = aiAssistantService.generateInsights(
        projectResult.rows[0],
        activitiesResult.rows
      );

      res.json(insights);
    } catch (error) {
      next(error);
    }
  }

  async getQuickActions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const projectResult = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [projectId]
      );

      if (!projectResult.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const insights = aiAssistantService.generateInsights(
        projectResult.rows[0],
        activitiesResult.rows
      );

      const quickActions = aiAssistantService.getQuickActions(insights);

      res.json(quickActions);
    } catch (error) {
      next(error);
    }
  }

  async generateReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { projectId } = req.params;

      const projectResult = await this.db.query(
        'SELECT * FROM projects WHERE id = $1',
        [projectId]
      );

      if (!projectResult.rows[0]) {
        res.status(404).json({
          error: 'PROJECT_NOT_FOUND',
          message: 'Project not found'
        });
        return;
      }

      const activitiesResult = await this.db.query(
        'SELECT * FROM activities WHERE project_id = $1',
        [projectId]
      );

      const report = aiAssistantService.generateProjectReport(
        projectResult.rows[0],
        activitiesResult.rows
      );

      res.json(report);
    } catch (error) {
      next(error);
    }
  }
}

export default new AIAssistantController();
