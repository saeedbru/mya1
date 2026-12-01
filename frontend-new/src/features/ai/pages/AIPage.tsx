import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
  Paper,
  Button,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Tabs,
  Tab,
  LinearProgress,
  Avatar,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  InputAdornment,
  Alert,
  Container,
} from '@mui/material';
import {
  AutoAwesomeRounded as AIIcon,
  CheckCircle as CheckIcon,
  Warning as WarningIcon,
  Info as InfoIcon,
  Lightbulb as IdeaIcon,
  Timeline as TimelineIcon,
  AutoGraph as AnalyticsIcon,
  SmartToy as BotIcon,
  Speed as SpeedIcon,
  Security as SecurityIcon,
  Psychology as PsychologyIcon,
  SupportAgent as SupportIcon,
  Send as SendIcon,
  CloseRounded as CloseRoundedIcon,
  PlayArrow as PlayIcon,
  Refresh as RefreshIcon,
  StarRounded as StarRoundedIcon,
} from '@mui/icons-material';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import { tokens } from '../../../styles/tokens';

const spinKeyframes = {
  '@keyframes spin': {
    from: { transform: 'rotate(0deg)' },
    to: { transform: 'rotate(360deg)' },
  },
};

interface Feature {
  icon: React.ReactNode;
  title: string;
  titleFa: string;
  description: string;
  descriptionFa: string;
  status?: string;
  statusText?: string;
  statusTextFa?: string;
  complexity?: string;
}

const AIPage: React.FC = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(0);
  const [demoChatOpen, setDemoChatOpen] = useState(false);
  const [demoPredictOpen, setDemoPredictOpen] = useState(false);
  const [demoOptimizeOpen, setDemoOptimizeOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: string; text: string }[]>([
    { role: 'ai', text: t('ai_chat_greeting') },
  ]);
  const [isTyping, setIsTyping] = useState(false);

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleSendMessage = () => {
    if (!chatMessage.trim()) return;
    const userMsg = { role: 'user', text: chatMessage };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatMessage('');
    setIsTyping(true);
    setTimeout(() => {
      const responses = [
        t('ai_demo_response_1'),
        t('ai_demo_response_2'),
        t('ai_demo_response_3'),
        t('ai_demo_response_4'),
        t('ai_demo_response_5'),
      ];
      const aiMsg = {
        role: 'ai',
        text: responses[Math.floor(Math.random() * responses.length)],
      };
      setChatMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 1500);
  };

  const currentFeatures: Feature[] = [
    {
      icon: <WarningIcon />,
      title: 'ai_overdue_activities',
      titleFa: '?????????? ??? ??????',
      description: 'ai_overdue_activities_desc',
      descriptionFa: '?? ??? ?????? ??????????? ?? ?? ???? ????????? ??????? ? ??? ?? ???? ??????.',
      status: 'active',
      statusText: 'ai_status_active',
      statusTextFa: 'ai_status_active',
    },
    {
      icon: <GroupsRoundedIcon />,
      title: 'ai_small_team_title',
      titleFa: '??? ????',
      description: 'ai_small_team_desc',
      descriptionFa: '??? ?? ?? ??? ?????? ? ????? ????? ???? ? ????????? ?????????? ????? ??????.',
      status: 'active',
      statusText: 'ai_status_active',
      statusTextFa: 'ai_status_active',
    },
    {
      icon: <TimelineIcon />,
      title: 'ai_progress_title',
      titleFa: '??????: ?%',
      description: 'ai_progress_desc',
      descriptionFa: '???? ?????? ????? ?? ?? ???? ????????? ?????? ? ????? ??????.',
      status: 'active',
      statusText: 'ai_status_active',
      statusTextFa: 'ai_status_active',
    },
    {
      icon: <SupportIcon />,
      title: 'ai_chat_title',
      titleFa: '?? ?????? ??????',
      description: 'ai_chat_placeholder',
      descriptionFa: '???? ?? ?????? ???? ?????? ?????? ?? ???? ????? ???.',
      status: 'beta',
      statusText: 'ai_status_beta',
      statusTextFa: 'ai_status_beta',
    },
  ];

  const futureFeatures: Feature[] = [
    {
      icon: <StarRoundedIcon />,
      title: 'smart_prioritization',
      titleFa: '??????????? ??????',
      description: 'smart_prioritization_desc',
      descriptionFa: '??? ?????? ?? ??? ?????? ????????? ?? ?? ???? ??????????? ??????? ? ????? ??????????? ??????.',
      complexity: t('activities_medium'),
    },
    {
      icon: <AnalyticsIcon />,
      title: 'predictive_analytics',
      titleFa: '????? ??????????????',
      description: 'predictive_analytics_desc',
      descriptionFa: '????? ????? ????? ? ???????? ??????? ?? ??? ?? ???? ???????? ??????.',
      complexity: t('activities_medium'),
    },
    {
      icon: <SpeedIcon />,
      title: 'auto_scheduling',
      titleFa: '????????? ??????',
      description: 'auto_scheduling_desc',
      descriptionFa: '?? ??????? ?? ??????? ?????? ?? ??? ?????? ?????????? ????? ????? ????? ??????.',
      complexity: t('activities_medium'),
    },
    {
      icon: <PsychologyIcon />,
      title: 'document_intelligence',
      titleFa: '??? ???',
      description: 'document_intelligence_desc',
      descriptionFa: '??????? ????? ?? ?? ??? ?????? ?? ????? ????? ??? ??????? ??????.',
      complexity: t('activities_medium'),
    },
    {
      icon: <SecurityIcon />,
      title: 'risk_assessment',
      titleFa: '??????? ????',
      description: 'risk_assessment_desc',
      descriptionFa: '?? ??????? ?? ????? ???????? ??????? ???????? ????? ?? ??????? ? ??????? ??????.',
      complexity: t('activities_medium'),
    },
    {
      icon: <StarRoundedIcon />,
      title: 'smart_recommendations',
      titleFa: '????????? ??????',
      description: 'smart_recommendations_desc',
      descriptionFa: '????????? ????????? ??? ???? ????? ????? ? ?????? ??? ?????? ????.',
      complexity: t('activities_medium'),
    },
  ];

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 3, sm: 4, md: 5 } }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 4, md: 5 } }}>
        {/* Hero */}
        <Paper
          sx={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            borderRadius: tokens.borderRadius.lg,
            overflow: 'hidden',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 3 }, p: { xs: 3, sm: 4, md: 5 } }}>
            <Avatar
              sx={{
                bgcolor: 'rgba(255,255,255,0.2)',
                width: { xs: 64, sm: 80 },
                height: { xs: 64, sm: 80 },
              }}
            >
              <AIIcon sx={{ fontSize: { xs: 48, sm: 64 }, color: 'white' }} />
            </Avatar>
            <Box>
              <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' }, fontWeight: 700, color: 'white', gutterBottom: true }}>
                {t('ai_platform_title') || 'AI-Powered Platform'}
              </Typography>
              <Typography variant="subtitle1" sx={{ color: 'rgba(255,255,255,0.9)', maxWidth: 700 }}>
                {t('ai_platform_description') || 'Experience the future of intelligent project management with AI-driven insights, automation, and smart recommendations.'}
              </Typography>
            </Box>
          </Box>
        </Paper>

        {/* Stats */}
        <Grid container spacing={3}>
          <Grid item xs={12} sm={3}>
            <Card sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'primary.main' }}>
                  4
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('ai_active_features') || 'Active Features'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Card sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'secondary.main' }}>
                  6
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('ai_coming_soon') || 'Coming Soon'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Card sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
                  {t('ai_beta_badge') || 'Beta'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('ai_current_status') || 'Current Status'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={3}>
            <Card sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'info.main' }}>
                  AI
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('ai_powered_by') || 'Powered by Advanced AI'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Tabs */}
        <Paper sx={{ borderRadius: tokens.borderRadius.lg, overflow: 'hidden' }}>
          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="scrollable"
            allowScrollButtonsMobile
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab icon={<CheckIcon />} iconPosition="start" label={t('ai_current_features') || 'Current Features'} />
            <Tab icon={<IdeaIcon />} iconPosition="start" label={t('ai_future_features') || 'Future Features'} />
            <Tab icon={<PlayIcon />} iconPosition="start" label={t('ai_live_demos') || 'Live Demos'} />
          </Tabs>

          <Box sx={{ p: { xs: 2, sm: 3 } }}>
            {activeTab === 0 && (
              <Box>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
                  {t('ai_current_features_title') || 'Currently Available AI Features'}
                </Typography>
                <Grid container spacing={3}>
                  {currentFeatures.map((feature, idx) => (
                    <Grid item xs={12} sm={6} md={6} key={idx}>
                      <Card sx={{ height: '100%' }}>
                        <CardContent sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                            <Avatar sx={{ bgcolor: 'primary.main' }}>{feature.icon}</Avatar>
                            <Box sx={{ flex: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                  {t(feature.title) || feature.titleFa}
                                </Typography>
                                <Chip
                                  label={t(feature.statusText)}
                                  color={feature.status === 'active' ? 'success' : 'warning'}
                                  size="small"
                                />
                              </Box>
                              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.7 }}>
                                {t(feature.description) || feature.descriptionFa}
                              </Typography>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            )}

            {activeTab === 1 && (
              <Box>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1, sm: 2 } }}>
                  {t('ai_future_features_title') || 'Coming Soon: Next Generation AI'}
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
                  {t('ai_future_features_desc') || 'These powerful AI features are currently in development and will be available in future updates.'}
                </Typography>
                <Grid container spacing={3}>
                  {futureFeatures.map((feature, idx) => (
                    <Grid item xs={12} sm={6} md={4} key={idx}>
                      <Card sx={{ height: '100%' }}>
                        <CardContent>
                          <Avatar sx={{ bgcolor: 'primary.main', mb: 2 }}>{feature.icon}</Avatar>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
                            {t(feature.title) || feature.titleFa}
                          </Typography>
                          <Chip
                            label={`${t('complexity') || 'Complexity'}: ${feature.complexity}`}
                            size="small"
                            variant="outlined"
                            sx={{ mb: 2 }}
                          />
                          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                            {t(feature.description) || feature.descriptionFa}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            )}

            {activeTab === 2 && (
              <Box>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1, sm: 2 } }}>
                  {t('ai_demos_title') || 'Interactive AI Demos'}
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
                  {t('ai_demos_desc') || 'Experience how AI will enhance your workflow with these interactive demos.'}
                </Typography>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                          <Avatar sx={{ bgcolor: 'success.main' }}><BotIcon /></Avatar>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                              {t('ai_demo_chat_title') || 'AI Chat Assistant'}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {t('ai_demo_chat_desc') || 'Ask questions about your project in natural language'}
                            </Typography>
                          </Box>
                        </Box>
                        <Button variant="contained" fullWidth startIcon={<PlayIcon />} onClick={() => setDemoChatOpen(true)}>
                          {t('ai_try_demo') || 'Try Demo'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                          <Avatar sx={{ bgcolor: 'primary.main' }}><AnalyticsIcon /></Avatar>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                              {t('ai_demo_predict_title') || 'Predictive Analytics'}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {t('ai_demo_predict_desc') || 'See how AI predicts project outcomes and risks'}
                            </Typography>
                          </Box>
                        </Box>
                        <Button variant="contained" fullWidth startIcon={<PlayIcon />} onClick={() => setDemoPredictOpen(true)}>
                          {t('ai_try_demo') || 'Try Demo'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>

                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                          <Avatar sx={{ bgcolor: 'secondary.main' }}><SpeedIcon /></Avatar>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                              {t('ai_demo_optimize_title') || 'Auto Optimization'}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {t('ai_demo_optimize_desc') || 'Watch AI optimize your project schedule automatically'}
                            </Typography>
                          </Box>
                        </Box>
                        <Button variant="contained" fullWidth startIcon={<PlayIcon />} onClick={() => setDemoOptimizeOpen(true)}>
                          {t('ai_try_demo') || 'Try Demo'}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              </Box>
            )}
          </Box>
        </Paper>

        {/* Chat Demo Dialog */}
        <Dialog open={demoChatOpen} onClose={() => setDemoChatOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <Typography variant="h6">{t('ai_demo_chat_title') || 'AI Chat Assistant Demo'}</Typography>
            <IconButton onClick={() => setDemoChatOpen(false)} aria-label={t('close') || 'CloseRounded'}>
              <CloseRoundedIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', height: { xs: 350, sm: 400 } }}>
              <Box
                sx={{
                  flex: 1,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  p: 2,
                  bgcolor: 'background.default',
                  borderRadius: tokens.borderRadius.md,
                  mb: 2,
                }}
              >
                {chatMessages.map((msg, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      bgcolor: msg.role === 'user' ? 'primary.main' : 'background.paper',
                      color: msg.role === 'user' ? 'white' : 'text.primary',
                      px: 2,
                      py: 1,
                      borderRadius: tokens.borderRadius.md,
                      maxWidth: { xs: '90%', sm: '80%' },
                      border: msg.role === 'ai' ? '1px solid' : 'none',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="body2">{msg.text}</Typography>
                  </Box>
                ))}
                {isTyping && (
                  <Box sx={{ alignSelf: 'flex-start', bgcolor: 'background.paper', px: 2, py: 1, borderRadius: tokens.borderRadius.md, border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary">
                      {t('ai_typing') || 'Thinking...'}
                    </Typography>
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder={t('ai_chat_placeholder') || 'Type your question...'}
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton color="primary" onClick={handleSendMessage} disabled={!chatMessage.trim()} aria-label={t('send') || 'Send'}>
                          <SendIcon />
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
              </Box>
            </Box>
          </DialogContent>
        </Dialog>

        {/* Predictions Demo Dialog */}
        <Dialog open={demoPredictOpen} onClose={() => setDemoPredictOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <Typography variant="h6">{t('ai_demo_predict_title') || 'Predictive Analytics Demo'}</Typography>
            <IconButton onClick={() => setDemoPredictOpen(false)} aria-label={t('close') || 'CloseRounded'}>
              <CloseRoundedIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Card>
                  <CardContent>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      {t('ai_predicted_completion') || 'Predicted Completion'}
                    </Typography>
                    <Typography variant="h4" fontWeight="bold" color="primary">
                      {t('dec_15_2024')}
                    </Typography>
                    <LinearProgress variant="determinate" value={75} sx={{ mt: 2, height: 8 }} />
                    <Typography variant="caption" color="text.secondary">
                      {t('confidence')}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card>
                  <CardContent>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      {t('ai_risk_level') || 'Risk Level'}
                    </Typography>
                    <Typography variant="h4" fontWeight="bold" color="warning.main">
                      {t('activities_medium')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      {t('potential_delays_detected')}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12}>
                <Alert severity="info" icon={<InfoIcon />}>
                  <Typography variant="body2">
                    {t('ai_predict_note') ||
                      'Based on current progress and historical data, AI predicts your project will be completed 3 days earlier than planned. However, attention is needed for Activities 3 and 7.'}
                  </Typography>
                </Alert>
              </Grid>
            </Grid>
          </DialogContent>
        </Dialog>

        {/* Optimization Demo Dialog */}
        <Dialog open={demoOptimizeOpen} onClose={() => setDemoOptimizeOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            <Typography variant="h6">{t('ai_demo_optimize_title') || 'Auto Optimization Demo'}</Typography>
            <IconButton onClick={() => setDemoOptimizeOpen(false)} aria-label={t('close') || 'CloseRounded'}>
              <CloseRoundedIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="body1" sx={{ mb: 3 }}>
                {t('ai_optimize_before') ||
                  'Before Optimization: 12 activities, estimated 45 days, 3 bottlenecks'}
              </Typography>
              <RefreshIcon
                sx={{
                  fontSize: { xs: 48, sm: 64 },
                  color: 'primary.main',
                  animation: 'spin 2s linear infinite',
                  ...spinKeyframes,
                }}
              />
              <Typography variant="h6" fontWeight="bold" color="success.main" sx={{ mt: 2 }}>
                {t('ai_optimize_after') || 'After AI Optimization: 10 days saved, 2 bottlenecks resolved'}
              </Typography>
              <List sx={{ maxWidth: 500, mx: 'auto', mt: 2, textAlign: 'left' }}>
                <ListItem>
                  <ListItemIcon><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={t('ai_optimize_1') || 'Reordered 3 activities for better flow'} />
                </ListItem>
                <ListItem>
                  <ListItemIcon><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={t('ai_optimize_2') || 'Merged 2 parallel tasks to reduce overhead'} />
                </ListItem>
                <ListItem>
                  <ListItemIcon><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={t('ai_optimize_3') || 'Suggested resource reallocation for critical path'} />
                </ListItem>
              </List>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>
    </Container>
  );
};

export default AIPage;
