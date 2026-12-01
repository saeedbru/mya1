import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Button,
  Box,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Alert,
  Chip,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import WorkspacesRounded from '@mui/icons-material/WorkspacesRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import Inventory2Rounded from '@mui/icons-material/Inventory2Rounded';
import homeService from '../services/home.service';

export interface InviteTeamModalProps {
  open: boolean;
  onClose: () => void;
}

interface SelectableEntity {
  id: string;
  name: string;
  type: 'project' | 'activity' | 'resource';
  route: string;
}

const InviteTeamModal: React.FC<InviteTeamModalProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [entities, setEntities] = useState<SelectableEntity[]>([]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    Promise.all([
      homeService.getMyProjects({ limit: 20 }),
      homeService.getMyActivities({ limit: 20 }),
      homeService.getMyResources({ limit: 20 }),
    ])
      .then(([projectsRes, activitiesRes, resourcesRes]) => {
        if (cancelled) return;
        const items: SelectableEntity[] = [];
        (projectsRes.projects || []).forEach((p: any) => {
          items.push({
            id: p.id,
            name: p.projectname || p.title || 'Untitled Project',
            type: 'project',
            route: `/projects/${p.id}`,
          });
        });
        (activitiesRes.activities || []).forEach((a: any) => {
          items.push({
            id: a.id,
            name: a.title || 'Untitled Activity',
            type: 'activity',
            route: `/activities/${a.id}`,
          });
        });
        (resourcesRes.resources || []).forEach((r: any) => {
          items.push({
            id: r.id,
            name: r.title || r.name || r.resourcename || 'Untitled Resource',
            type: 'resource',
            route: `/resources/${r.id}`,
          });
        });
        setEntities(items);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || t('home_failed_load'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, t]);

  const handleSelect = (entity: SelectableEntity) => {
    onClose();
    navigate(`${entity.route}?tab=team&openAddMember=true`);
  };

  const grouped = {
    project: entities.filter((e) => e.type === 'project'),
    activity: entities.filter((e) => e.type === 'activity'),
    resource: entities.filter((e) => e.type === 'resource'),
  };

  const total = entities.length;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {t('home_invite_team')}
        </Typography>
        <IconButton onClick={onClose} size="small">
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
          {t('home_invite_team_select_entity')}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : total === 0 ? (
          <Alert severity="info">
            {t('home_invite_team_no_access')}
          </Alert>
        ) : (
          <List dense disablePadding>
            {grouped.project.length > 0 && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="caption" sx={{ px: 2, color: 'text.secondary', fontWeight: 600 }}>
                  {t('home_invite_team_projects')}
                </Typography>
                {grouped.project.map((entity) => (
                  <ListItemButton key={entity.id} onClick={() => handleSelect(entity)}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <WorkspacesRounded color="primary" fontSize="small" />
                    </ListItemIcon>
                    <ListItemText primary={entity.name} />
                    <Chip label={t('project')} size="small" color="primary" variant="outlined" />
                  </ListItemButton>
                ))}
              </Box>
            )}
            {grouped.activity.length > 0 && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="caption" sx={{ px: 2, color: 'text.secondary', fontWeight: 600 }}>
                  {t('home_invite_team_activities')}
                </Typography>
                {grouped.activity.map((entity) => (
                  <ListItemButton key={entity.id} onClick={() => handleSelect(entity)}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <TaskAltRounded color="success" fontSize="small" />
                    </ListItemIcon>
                    <ListItemText primary={entity.name} />
                    <Chip label={t('activity')} size="small" color="success" variant="outlined" />
                  </ListItemButton>
                ))}
              </Box>
            )}
            {grouped.resource.length > 0 && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="caption" sx={{ px: 2, color: 'text.secondary', fontWeight: 600 }}>
                  {t('home_invite_team_resources')}
                </Typography>
                {grouped.resource.map((entity) => (
                  <ListItemButton key={entity.id} onClick={() => handleSelect(entity)}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <Inventory2Rounded color="info" fontSize="small" />
                    </ListItemIcon>
                    <ListItemText primary={entity.name} />
                    <Chip label={t('resource')} size="small" color="info" variant="outlined" />
                  </ListItemButton>
                ))}
              </Box>
            )}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cancel') || 'Cancel'}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default InviteTeamModal;
