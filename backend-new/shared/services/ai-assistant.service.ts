/**
 * AI Assistant Service
 * Provides AI-powered insights and suggestions for projects, activities, and resources
 */
import { getUserDisplayName } from './masking.service';

export interface ProjectHealthScore {
  score: number;
  status: 'excellent' | 'good' | 'fair' | 'poor';
  factors: {
    completeness: number;
    teamSize: number;
    progress: number;
    deadlines: number;
  };
  recommendations: string[];
}

export interface OverdueActivity {
  id: string;
  title: string;
  dueDate: string;
  daysOverdue: number;
  priority: string;
}

export interface TeamAnalysis {
  totalMembers: number;
  activeMembers: number;
  roles: Record<string, number>;
  workload: {
    userId: string;
    userName: string;
    taskCount: number;
  }[];
}

export interface DocumentReview {
  entityId: string;
  entityType: 'project' | 'activity' | 'resource';
  completeness: number;
  missingDocuments: string[];
  suggestions: string[];
}

export interface AIInsight {
  type: 'health' | 'overdue' | 'team' | 'documents' | 'progress';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  data?: any;
  action?: string;
}

class AIAssistantService {
  /**
   * Calculate project health score
   */
  calculateProjectHealth(project: any, activities: any[]): ProjectHealthScore {
    let score = 100;
    const factors = {
      completeness: 0,
      teamSize: 0,
      progress: 0,
      deadlines: 0,
    };
    const recommendations: string[] = [];

    // Completeness check
    const requiredFields = ['title', 'description', 'startDate', 'endDate'];
    const missingFields = requiredFields.filter(field => !project[field]);
    factors.completeness = 100 - (missingFields.length * 25);
    score -= (100 - factors.completeness) * 0.3;

    if (missingFields.length > 0) {
      recommendations.push(`Complete missing fields: ${missingFields.join(', ')}`);
    }

    // Team size check
    const teamSize = project.team?.length || 0;
    if (teamSize < 2) {
      factors.teamSize = 50;
      score -= 15;
      recommendations.push('Consider adding more team members for better collaboration');
    } else if (teamSize > 10) {
      factors.teamSize = 80;
      score -= 5;
      recommendations.push('Large team size may require better coordination');
    } else {
      factors.teamSize = 100;
    }
    // Progress check
    const completedActivities = activities.filter(a => a.actual_finish_date).length;
    const totalActivities = activities.length;
    factors.progress = totalActivities > 0 ? (completedActivities / totalActivities) * 100 : 100;
    score -= (100 - factors.progress) * 0.2;

    // Deadlines check
    const overdueActivities = activities.filter(a => {
      if (!a.dueDate || a.actual_finish_date) return false;
      return new Date(a.dueDate) < new Date();
    });
    factors.deadlines = overdueActivities.length === 0 ? 100 : Math.max(0, 100 - (overdueActivities.length * 20));
    score -= (100 - factors.deadlines) * 0.25;

    if (overdueActivities.length > 0) {
      recommendations.push(`${overdueActivities.length} activities are overdue`);
    }

    // Determine status
    let status: 'excellent' | 'good' | 'fair' | 'poor';
    if (score >= 85) status = 'excellent';
    else if (score >= 70) status = 'good';
    else if (score >= 50) status = 'fair';
    else status = 'poor';

    return {
      score: Math.max(0, Math.round(score)),
      status,
      factors,
      recommendations,
    };
  }

  /**
   * Detect overdue activities
   */
  detectOverdueActivities(activities: any[]): OverdueActivity[] {
    const now = new Date();
    
    return activities
      .filter(activity => {
        if (!activity.dueDate || activity.status === 'completed') return false;
        const dueDate = new Date(activity.dueDate);
        return dueDate < now;
      })
      .map(activity => {
        const dueDate = new Date(activity.dueDate);
        const daysOverdue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        
        return {
          id: activity.id,
          title: activity.title,
          dueDate: activity.dueDate,
          daysOverdue,
          priority: activity.priority || 'medium',
        };
      })
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
  }

  /**
   * Analyze team composition and workload
   */
  analyzeTeam(project: any, activities: any[]): TeamAnalysis {
    const team = project.team || [];
    const activeMembers = team.filter((member: any) => member.status !== 'inactive').length;
    
    // Count roles
    const roles: Record<string, number> = {};
    team.forEach((member: any) => {
      const role = member.role || 'member';
      roles[role] = (roles[role] || 0) + 1;
    });

    // Calculate workload
    const workload: Record<string, { userId: string; userName: string; taskCount: number }> = {};
    
    activities.forEach(activity => {
      if (activity.assigneeId) {
        if (!workload[activity.assigneeId]) {
          const assignee = team.find((m: any) => m.userId === activity.assigneeId);
          workload[activity.assigneeId] = {
            userId: activity.assigneeId,
            userName: getUserDisplayName(assignee?.user || assignee, 'Unknown'),
            taskCount: 0,
          };
        }
        workload[activity.assigneeId].taskCount++;
      }
    });

    const workloadArray = Object.values(workload).sort((a, b) => b.taskCount - a.taskCount);

    return {
      totalMembers: team.length,
      activeMembers,
      roles,
      workload: workloadArray,
    };
  }

  /**
   * Review document completeness
   */
  reviewDocuments(entity: any, entityType: 'project' | 'activity' | 'resource'): DocumentReview {
    const requiredDocs: Record<string, string[]> = {
      project: ['requirements', 'timeline', 'budget', 'contracts'],
      activity: ['brief', 'deliverables', 'timeline'],
      resource: ['description', 'source', 'license'],
    };

    const required = requiredDocs[entityType] || [];
    const existingDocs = entity.documents || [];
    const existingDocNames = existingDocs.map((d: any) => d.name || d.type || '');
    
    const missingDocuments = required.filter(doc => 
      !existingDocNames.some((existing: string) => existing.toLowerCase().includes(doc.toLowerCase()))
    );

    const completeness = required.length > 0 
      ? Math.round(((required.length - missingDocuments.length) / required.length) * 100)
      : 100;

    const suggestions: string[] = [];
    if (missingDocuments.length > 0) {
      suggestions.push(`Add missing documents: ${missingDocuments.join(', ')}`);
    }
    if (completeness < 50) {
      suggestions.push('Document completeness is low - consider adding more documentation');
    }
    if (existingDocs.length === 0) {
      suggestions.push('No documents attached - start building documentation');
    }

    return {
      entityId: entity.id,
      entityType,
      completeness,
      missingDocuments,
      suggestions,
    };
  }

  /**
   * Generate comprehensive AI insights
   */
  generateInsights(project: any, activities: any[]): AIInsight[] {
    const insights: AIInsight[] = [];

    // Health score insight
    const healthScore = this.calculateProjectHealth(project, activities);
    insights.push({
      type: 'health',
      severity: healthScore.status === 'poor' ? 'critical' : healthScore.status === 'fair' ? 'warning' : 'info',
      title: 'Project Health',
      description: `Current health score: ${healthScore.score}/100 (${healthScore.status})`,
      data: healthScore,
      action: healthScore.recommendations.length > 0 ? healthScore.recommendations[0] : undefined,
    });

    // Overdue activities insight
    const overdueActivities = this.detectOverdueActivities(activities);
    if (overdueActivities.length > 0) {
      insights.push({
        type: 'overdue',
        severity: overdueActivities.length > 5 ? 'critical' : 'warning',
        title: 'Overdue Activities',
        description: `${overdueActivities.length} activities are overdue`,
        data: overdueActivities,
        action: 'Review and reschedule overdue activities',
      });
    }

    // Team analysis insight
    const teamAnalysis = this.analyzeTeam(project, activities);
    if (teamAnalysis.totalMembers === 0) {
      insights.push({
        type: 'team',
        severity: 'warning',
        title: 'No Team Members',
        description: 'Project has no team members assigned',
        action: 'Add team members to the project',
      });
    } else if (teamAnalysis.activeMembers < teamAnalysis.totalMembers * 0.5) {
      insights.push({
        type: 'team',
        severity: 'warning',
        title: 'Low Team Activity',
        description: `Only ${teamAnalysis.activeMembers} of ${teamAnalysis.totalMembers} members are active`,
        data: teamAnalysis,
        action: 'Reach out to inactive team members',
      });
    }

    // Document review insight
    const documentReview = this.reviewDocuments(project, 'project');
    if (documentReview.completeness < 70) {
      insights.push({
        type: 'documents',
        severity: documentReview.completeness < 30 ? 'critical' : 'warning',
        title: 'Document Completeness',
        description: `Document completeness: ${documentReview.completeness}%`,
        data: documentReview,
        action: documentReview.suggestions[0],
      });
    }

    // Progress insight
    const completedActivities = activities.filter(a => a.actual_finish_date).length;
    const totalActivities = activities.length;
    if (totalActivities > 0) {
      const progress = (completedActivities / totalActivities) * 100;
      insights.push({
        type: 'progress',
        severity: progress < 20 ? 'warning' : 'info',
        title: 'Project Progress',
        description: `${completedActivities}/${totalActivities} activities completed (${Math.round(progress)}%)`,
        data: { completed: completedActivities, total: totalActivities, progress },
      });
    }

    return insights.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, info: 2 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });
  }

  /**
   * Get quick actions based on insights
   */
  getQuickActions(insights: AIInsight[]): string[] {
    const actions: string[] = [];
    
    insights.forEach(insight => {
      if (insight.action) {
        actions.push(insight.action);
      }
    });

    // Add default quick actions
    actions.push('Generate project report');
    actions.push('Optimize timeline');
    actions.push('Find issues');
    actions.push('Assign tasks');

    return actions;
  }

  /**
   * Generate project report
   */
  generateProjectReport(project: any, activities: any[]): any {
    const healthScore = this.calculateProjectHealth(project, activities);
    const overdueActivities = this.detectOverdueActivities(activities);
    const teamAnalysis = this.analyzeTeam(project, activities);
    const documentReview = this.reviewDocuments(project, 'project');

    return {
      project: {
        id: project.id,
        title: project.title,
        status: project.status,
        createdAt: project.createdAt,
      },
      health: healthScore,
      progress: {
        total: activities.length,
        completed: activities.filter(a => a.actual_finish_date).length,
        inProgress: 0,
        overdue: overdueActivities.length,
      },
      team: teamAnalysis,
      documents: documentReview,
      insights: this.generateInsights(project, activities),
      generatedAt: new Date().toISOString(),
    };
  }
}

export default new AIAssistantService();
