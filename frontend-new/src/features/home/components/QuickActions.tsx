import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, Typography, Button, Box } from '@mui/material';
import {
  WorkspacesRounded as ProjectActionIcon,
  TaskAltRounded as TaskIcon,
  CloudUploadRounded as UploadIcon,
  PostAddRounded as EditRoundedIcon,
  GroupAddRounded as TeamIcon,
} from '@mui/icons-material';

interface QuickActionsProps {
  onNavigate: (route: string) => void;
  onNewPost?: () => void;
  onInviteTeam?: () => void;
  onUpload?: () => void;
}

const QuickActions: React.FC<QuickActionsProps> = ({ onNavigate, onNewPost, onInviteTeam, onUpload }) => {
  const { t } = useTranslation();
  const [dragOver, setDragOver] = useState(false);
  const dragCounter = useRef(0);

  const handleUploadClick = () => {
    if (onUpload) onUpload();
    else onNavigate('/resources/upload');
  };

  const actions = [
    {
      title: t('home_new_project'),
      description: t('home_new_project_desc'),
      icon: <ProjectActionIcon />,
      color: 'primary',
      onClick: () => onNavigate('/projects/create'),
      primary: true,
    },
    {
      title: t('home_new_activity'),
      description: t('home_new_activity_desc'),
      icon: <TaskIcon />,
      color: 'success',
      onClick: () => onNavigate('/activities/create'),
      primary: false,
    },
    {
      title: t('home_new_resource'),
      description: t('home_new_resource_desc'),
      icon: <UploadIcon />,
      color: 'info',
      onClick: () => onNavigate('/resources/create'),
      primary: false,
    },
    {
      title: t('home_new_post'),
      description: t('home_new_post_desc'),
      icon: <EditRoundedIcon />,
      color: 'warning',
      onClick: () => onNewPost?.(),
      primary: false,
    },
    {
      title: t('home_invite_team'),
      description: t('home_invite_team_desc'),
      icon: <TeamIcon />,
      color: 'secondary',
      onClick: () => onInviteTeam?.(),
      primary: false,
    },
  ];

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current += 1;
    if (e.dataTransfer.types?.includes('Files')) setDragOver(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) { dragCounter.current = 0; setDragOver(false); }
  };
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) handleUploadClick();
  };

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Typography variant="h6" sx={{ mb: 2.5, fontWeight: 600 }}>
          {t('home_quick_actions')}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            gap: 2,
            flexWrap: 'wrap',
            '& > *': { flex: '1 1 140px', minWidth: 0 },
          }}
        >
          {actions.map((action, index) => (
            <Button
              key={index}
              variant={action.primary ? 'contained' : 'outlined'}
              onClick={action.onClick}
              sx={{
                height: 'auto',
                py: { xs: 1.5, sm: 2 },
                px: { xs: 2, sm: 3 },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                textTransform: 'none',
                borderRadius: 2,
                borderWidth: action.primary ? 0 : 1,
                borderColor: action.primary ? 'transparent' : 'divider',
                bgcolor: action.primary ? `${action.color}.main` : 'transparent',
                color: action.primary ? 'white' : `${action.color}.main`,
                '&:hover': {
                  bgcolor: action.primary ? `${action.color}.dark` : `${action.color}.light`,
                  borderColor: action.primary ? 'transparent' : `${action.color}.main`,
                  transform: 'translateY(-2px)',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                },
                transition: 'all 0.2s ease',
              }}
            >
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: action.primary ? 'rgba(255,255,255,0.2)' : `${action.color}.light`,
                  color: action.primary ? 'white' : `${action.color}.dark`,
                }}
              >
                {action.icon}
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                {action.title}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  opacity: 0.8,
                  fontSize: '0.7rem',
                  lineHeight: 1.3,
                  display: { xs: 'none', sm: 'block' },
                }}
              >
                {action.description}
              </Typography>
            </Button>
          ))}
        </Box>

        {onUpload && (
          <Box
            onDragEnter={onDragEnter}
            onDragLeave={onDragLeave}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onClick={handleUploadClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleUploadClick(); }}
            sx={{
              mt: 2,
              p: 1.5,
              border: '1.5px dashed',
              borderColor: dragOver ? 'primary.main' : 'divider',
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              cursor: 'pointer',
              bgcolor: dragOver ? 'action.hover' : 'transparent',
              transition: 'all 0.2s ease',
              '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
            }}
          >
            <UploadIcon sx={{ fontSize: 20, color: dragOver ? 'primary.main' : 'text.secondary' }} />
            <Typography variant="body2" color={dragOver ? 'primary.main' : 'text.secondary'} sx={{ fontWeight: 500 }}>
              {t('home_drop_files_hint') || 'Drop files here to upload'}
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default QuickActions;
