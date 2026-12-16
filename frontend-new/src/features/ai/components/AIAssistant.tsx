import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Typography,
  Card,
  CardContent, Button,
  TextField,
  Avatar,
  LinearProgress,
  Collapse,
  IconButton,
} from '@mui/material';
import {
  SmartToy as BotIcon,
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { useI18n } from '../../../contexts/I18nProvider';
import { formatNumber } from '@/utils/number';

interface AIAssistantProps {
  project?: any;
  activity?: any;
  material?: any;
  activities?: any[];
  team?: any[];
  materials?: any[];
  tools?: any[];
}

const AIAssistant: React.FC<AIAssistantProps> = ({
  project,
  activity,
  material,
  activities,
  team,
  materials,
  tools,
}) => {
  const { t } = useTranslation();
  const { t: _tI18n } = useI18n();
  const [insights, setInsights] = useState<any[]>([]);
  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [expanded, setExpanded] = useState(false);

  const generateInsights = () => {
    const newInsights: any[] = [];

    const entityType = material ? 'material' : activity ? 'activity' : 'project';
    const entity = material || activity || project;

    const overdueActivities = (activities || []).filter((a: any) => {
      if (!a.endDate) return false;
      const endDate = new Date(a.endDate);
      const today = new Date();
      return endDate < today && a.status !== 'completed';
    });

    if (overdueActivities.length > 0) {
      const activityNames = overdueActivities
        .slice(0, 2)
        .map((a: any) => a.title || '')
        .join('، ');
      newInsights.push({
        type: 'warning',
        icon: '⚠️',
        title: `${formatNumber(overdueActivities.length)} ${t('ai_overdue_activities')}`,
        description: t('ai_overdue_activities_desc', { activities: activityNames }),
        action: t('ai_view_action'),
        priority: 'high',
      });
    }

if (entityType !== 'material') {
      const teamSize = (team || []).filter((s: any) => s.role && s.role !== 'Client').length;

      if (teamSize < 3) {
        newInsights.push({
          type: 'info',
          icon: '👥',
          title: t('ai_small_team_title'),
          description: t('ai_small_team_desc'),
          action: t('ai_add_member_action'),
          priority: 'medium',
        });
      }
    }

    const hasDocuments = entity?.documents?.length > 0;
    if (!hasDocuments) {
      newInsights.push({
        type: 'info',
        icon: '📄',
        title: t('ai_incomplete_docs_title'),
        description: t('ai_incomplete_docs_desc'),
        action: t('ai_upload_action'),
        priority: 'low',
      });
    }

    if (entityType === 'project' && activities) {
      const completedActivities = (activities || []).filter((a: any) => a.status === 'completed').length;
      const totalActivities = activities?.length || 0;
      const progress = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

      if (progress > 0 && progress < 100) {
        newInsights.push({
          type: 'success',
          icon: '📊',
          title: t('ai_progress_title', { percent: progress }),
          description: t('ai_progress_desc', { completed: completedActivities, total: totalActivities }),
          action: t('ai_report_action'),
          priority: 'info',
        });
      }
    }

    setInsights(newInsights);
  };

  useEffect(() => {
    if (project || activity || material) {
      generateInsights();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- generateInsights reads same deps, defined above
  }, [project, activity, material, activities, team, materials, tools]);

  const handleAskQuestion = async () => {
    if (!question.trim()) return;

    const userMessage = { role: 'user', text: question };
    setChatHistory((prev) => [...prev, userMessage]);

    setTimeout(() => {
      const aiResponse = generateAIResponse(question);
      setChatHistory((prev) => [...prev, { role: 'ai', text: aiResponse }]);
    }, 500);

    setQuestion('');
  };

  const generateAIResponse = (query: string) => {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('overdue') || lowerQuery.includes('عقب') || lowerQuery.includes('تاخیر')) {
      const overdue = activities?.filter((a: any) => {
        if (!a.endDate) return false;
        return new Date(a.endDate) < new Date() && a.status !== 'completed';
      });
      return t('ai_response_overdue', { count: overdue?.length || 0 });
    }

if (lowerQuery.includes('team') || lowerQuery.includes('member') || lowerQuery.includes('تیم') || lowerQuery.includes('عضو')) {
      return t('ai_response_team', { count: team?.length || 0 });
    }

    if (lowerQuery.includes('progress') || lowerQuery.includes('status') || lowerQuery.includes('پیشرفت') || lowerQuery.includes('وضعیت')) {
      const completed = activities?.filter((a: any) => a.status === 'completed').length || 0;
      const total = activities?.length || 0;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return t('ai_response_progress', { percent, completed, total });
    }

    return t('ai_response_default');
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return '#ff4444';
      case 'medium':
        return '#ff9800';
      case 'low':
        return '#2196f3';
      default:
        return '#4caf50';
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Card>
        <CardContent sx={{ cursor: 'pointer' }} onClick={() => setExpanded((prev) => !prev)}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BotIcon sx={{ fontSize: 28 }} />
            <Typography variant="h6" fontWeight="bold" sx={{ flex: 1 }}>
              {t('ai_assistant_title')}
            </Typography>
            <IconButton size="small" disableRipple>
              {expanded ? <ExpandMoreIcon /> : <ChevronRightIcon />}
            </IconButton>
          </Box>
        </CardContent>
      </Card>

      <Collapse in={expanded}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
          {/* Health Score */}
          <Card>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
              <Box sx={{ position: 'relative', width: 80, height: 80 }}>
                <LinearProgress variant="determinate" value={75} sx={{ height: 8, borderRadius: 5 }} />
                <Avatar
                  sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    bgcolor: 'success.main',
                    width: 56,
                    height: 56,
                  }}
                >
                  <Typography variant="h6" color="white" fontWeight="bold">
                    75
                  </Typography>
                </Avatar>
              </Box>
              <Typography variant="body2" color="text.secondary">
                {t('ai_health_score')}
              </Typography>
            </CardContent>
          </Card>

          {/* Insights */}
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>
                💡 {t('ai_insights_title')}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {insights.map((insight, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      borderRight: `4px solid ${getPriorityColor(insight.priority)}`,
                      p: 2,
                      bgcolor: 'background.paper',
                      borderRadius: 1,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                      <Typography sx={{ fontSize: 20 }}>{insight.icon}</Typography>
                      <Typography variant="subtitle2" fontWeight="bold">
                        {insight.title}
                      </Typography>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      {insight.description}
                    </Typography>
                    {insight.action && (
                      <Button size="small" variant="contained">
                        {insight.action}
                      </Button>
                    )}
                  </Box>
                ))}

                {insights.length === 0 && (
                  <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
                    <Typography sx={{ fontSize: 32 }}>✅</Typography>
                    <Typography variant="body2">{t('ai_all_good')}</Typography>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>

          {/* Chat */}
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>
                💬 {t('ai_chat_title')}
              </Typography>
              <Box
                sx={{
                  maxHeight: 200,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  mb: 2,
                }}
              >
                {chatHistory.map((msg, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      bgcolor: msg.role === 'user' ? 'primary.main' : 'background.paper',
                      color: msg.role === 'user' ? 'white' : 'text.primary',
                      px: 2,
                      py: 1,
                      borderRadius: 2,
                      maxWidth: '85%',
                      border: msg.role === 'ai' ? '1px solid' : 'none',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="body2">{msg.text}</Typography>
                  </Box>
                ))}
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder={t('ai_chat_placeholder')}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleAskQuestion()}
                />
                <Button
                  variant="contained"
                  onClick={handleAskQuestion}
                  disabled={!question.trim()}
                >
                  {t('ai_send_button')}
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardContent>
              <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>
                ⚡ {t('ai_quick_actions_title')}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button variant="outlined" fullWidth sx={{ justifyContent: 'flex-start' }}>
                  <span>📈</span>
                  <span>{t('ai_generate_report')}</span>
                </Button>
                <Button variant="outlined" fullWidth sx={{ justifyContent: 'flex-start' }}>
                  <span>🎯</span>
                  <span>{t('ai_optimize')}</span>
                </Button>
                <Button variant="outlined" fullWidth sx={{ justifyContent: 'flex-start' }}>
                  <span>🔍</span>
                  <span>{t('ai_find_issues')}</span>
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Collapse>
    </Box>
  );
};

export default AIAssistant;

