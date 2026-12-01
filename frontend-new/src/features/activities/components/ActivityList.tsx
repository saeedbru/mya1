import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AddRounded as AddRoundedIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  Refresh as RefreshIcon,
  MoreVert as MoreVertIcon,
  CloseRounded as CloseRoundedIcon,
  ViewModule as ViewModuleIcon,
  ViewList as ViewListIcon,
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  TaskAltRounded as TaskIcon,
  Event as EventIcon,
  Flag as MilestoneIcon,
  Notifications as ReminderIcon,
  Groups as MeetingIcon,
  RateReview as ReviewIcon,
  FolderOpen as FolderOpenIcon,
} from '@mui/icons-material';
import { Link, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';
import activityService from '../services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { useActivityStore } from '../store/activity.store';
import { Activity } from '../types/activity.types';
import { getAPIBaseURL } from '../../../utils/api';
import { toDisplayDate } from '../../../utils/date';
import { useUserStore } from '../../../features/users/store/user.store';
import AddActivityDialog from '../../../components/common/AddActivityDialog';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { getStoredAuthToken, getStoredUser } from '../../../features/projects/utils/authStorage';
import { userHasRoleInActivity } from '../../../features/projects/utils/contentOwnership';
import { fixPersianMojibake } from '../../../utils/fixPersianMojibake';
import { useAuth } from '../../../features/auth/context/AuthContext';
import {
  Box,
  Container,
  Typography,
  Button,
  TextField,
  Grid,
  Card,
  CardContent,
  CardActions,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  LinearProgress,
  InputAdornment,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';

const _API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const SKELETON_COUNT = 6;

const fixContent = (val: any): string => fixPersianMojibake(String(val ?? ''));


const SkeletonRow = () => (
  <Card sx={{ mb: 1.5 }}>
    <CardContent sx={{ py: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box sx={{ width: 40, height: 40, borderRadius: 1, bgcolor: 'action.hover' }} />
      <Box sx={{ flexGrow: 1 }}>
        <Box sx={{ width: '60%', height: 20, borderRadius: 1, bgcolor: 'action.hover', mb: 1 }} />
        <Box sx={{ width: '40%', height: 16, borderRadius: 1, bgcolor: 'action.hover' }} />
      </Box>
      <Box sx={{ width: 80, height: 24, borderRadius: 1, bgcolor: 'action.hover' }} />
      <Box sx={{ width: 100, height: 24, borderRadius: 1, bgcolor: 'action.hover' }} />
    </CardContent>
  </Card>
);

interface ActivityListProps {
  myContentOnly?: boolean;
}

const ActivityList: React.FC<ActivityListProps> = ({ myContentOnly = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { activities, setActivities, addActivity, _setLoading, _setError } = useActivityStore();
  const { settings } = useUserStore();
  const { isGuest } = useAuth();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = String(getStoredUser()?.role || '').toLowerCase() === 'admin';

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<Activity | null>(null);

  const [_formData, setFormData] = useState({
    title: '',
    coordinatorName: '',
    projectSearch: '',
    projectID: '',
    startDate: '',
    endDate: '',
  });
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [resourcesByActivity, setResourcesByActivity] = useState<Record<string, any[]>>({});

  const projectNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    (projects || []).forEach((p: any) => {
      if (p.id && p.projectname) {
        map[String(p.id)] = p.projectname;
      }
    });
    return map;
  }, [projects]);

  const projectCoverMap = useMemo(() => {
    const map: Record<string, string> = {};
    (projects || []).forEach((p: any) => {
      const cover = p.cover_image_url || p.coverimage || '';
      if (p.id && cover) {
        map[String(p.id)] = cover;
      }
    });
    return map;
  }, [projects]);

  const loadResourcesForActivities = async (activityIds: string[]) => {
    try {
      const results = await Promise.allSettled(
        activityIds.map(async (aid) => {
          const resources = await resourceService.getByActivityId(aid);
          const list = Array.isArray(resources) ? resources : [];
          return [aid, list] as [string, any[]];
        })
      );
      const map: Record<string, any[]> = {};
      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          const [aid, list] = result.value;
          map[aid] = list;
        }
      });
      setResourcesByActivity((prev) => ({ ...prev, ...map }));
    } catch {
      // ignore resource loading failures - statement will just be empty
    }
  };

  useEffect(() => {
    loadActivities(true);
  }, []);

   const loadActivities = async (reset = false, pageOverride?: number) => {
    if (!reset && pageOverride === undefined) return;
    setIsLoading(true);
    if (reset) {
      setPage(1);
      setIsInitialLoading(false);
      setResourcesByActivity({});
    }

    const currentPage = pageOverride ?? (reset ? 1 : page);

    try {
      const filters: any = { page: currentPage, limit: 12 };
      if (searchQuery) filters.search = searchQuery;

      const data = await activityService.getActivities(filters);
      const activitiesArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.activities)
        ? data.activities
        : Array.isArray(data?.data)
        ? data.data
        : [];
      const seen = new Set<string>();
      const currentActivities = useActivityStore.getState().activities;
      const deduped = reset
        ? activitiesArray
        : activitiesArray.filter((item: any) => {
            const existingKeys = new Set(currentActivities.map((a: any) => String(a.id ?? JSON.stringify(a))));
            const key = item && item.id != null ? String(item.id) : JSON.stringify(item);
            if (existingKeys.has(key) || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
      setActivities((prev) => reset ? deduped : [...prev, ...deduped]);
      setHasMore(deduped.length >= 12);

      const ids = deduped.map((a: any) => a.id).filter(Boolean);
      if (ids.length > 0) {
        loadResourcesForActivities(ids);
      }
    } catch (err: any) {
      setErrorState(isAdmin ? err.message || t('activities_failed_load_activities') : t('activities_failed_load_activities'));
    } finally {
      setIsLoading(false);
    }
  };

  const getBriefResourceStatement = (activityId: string): string => {
    const resources = resourcesByActivity[activityId] || [];
    if (!resources.length) return '';

    const MAX_VISIBLE = 3;
    const visible = resources.slice(0, MAX_VISIBLE);
    const remaining = resources.length - MAX_VISIBLE;

    const briefForResource = (r: any) => {
      const name = r.resourcename || r.name || r.title || '';
      const type = r.type || '';
      if (!name && !type) return '';
      return t('resource_statement_brief', { name, type });
    };

    const parts = visible.map(briefForResource).filter(Boolean);
    if (!parts.length) return '';

    if (remaining > 0) {
      parts.push(t('resource_statement_brief_and_more', { name: '', type: '', count: remaining }));
    }

    return parts.join('، ');
  };

  const handleLoadMore = useCallback(() => {
    setPage((prevPage) => {
      const nextPage = prevPage + 1;
      loadActivities(false, nextPage);
      return nextPage;
    });
  }, [loadActivities]);

  const handleRefresh = useCallback(() => {
    loadActivities(true);
  }, [loadActivities]);

  const handleSearch = useCallback(() => {
    loadActivities(true);
  }, [loadActivities, searchQuery]);

  const handleOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    setFormData({
      title: '',
      coordinatorName: '',
      projectSearch: '',
      projectID: '',
      startDate: '',
      endDate: '',
    });
    setErrorState('');
  };

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch(`${getAPIBaseURL()}/users/public`);
        if (response.ok) {
          const data = await response.json();
          setAllUsers(Array.isArray(data?.data) ? data.data : []);
        }
      } catch (error) {
        console.error('Failed to fetch users:', error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const token = localStorage.getItem('access_token') || localStorage.getItem('token');
        const response = await fetch(`/api/v1/projects`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (response.ok) {
          const data = await response.json();
          setProjects(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error('Error loading projects:', error);
      }
    };
    loadProjects();
  }, []);

  const handleCreate = async (data: {
    title: string;
    projectId?: string;
    coordinatorId?: string;
    coordinatorName?: string;
    startDate?: string;
    endDate?: string;
    milestoneId?: string;
    milestoneIndex?: number;
  }) => {
    if (!data.title.trim()) return;

    const coordinatorName = (data.coordinatorName || '').trim();
    const coordinatorEmail = coordinatorName;
    let finalCoordinatorId = data.coordinatorId;

    if (coordinatorEmail && !finalCoordinatorId) {
      const userExists = allUsers.find(
        (u) =>
          (u.username && u.username.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.email && u.email.toLowerCase() === coordinatorName.toLowerCase())
      );
      if (userExists) {
        finalCoordinatorId = userExists.id;
      } else {
        setErrorState(t('coordinatorNotFound'));
        return;
      }
    }

    setErrorState('');
    setIsLoading(true);

    try {
      const dataToSend: any = {
        ...(data.title.trim() ? { title: data.title.trim() } : {}),
        ...(data.projectId ? { projectID: data.projectId } : {}),
        ...(coordinatorEmail ? { coordinator: coordinatorEmail, coordinator_id: finalCoordinatorId } : {}),
        ...(data.startDate ? { planned_start_date: data.startDate, start_date: data.startDate } : {}),
        ...(data.endDate ? { planned_finish_date: data.endDate, finish_date: data.endDate } : {}),
      };

      const newActivity = await activityService.createActivity(dataToSend);

      if (data.projectId && data.milestoneId) {
        try {
          const token = localStorage.getItem('access_token') || localStorage.getItem('token');
          const projectRes = await fetch(`/api/v1/projects/${data.projectId}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          let existingSchedule: any = {};
          if (projectRes.ok) {
            const projectData = await projectRes.json();
            existingSchedule = projectData?.schedule || {};
          }

          const newId = newActivity?.activity?.id || newActivity?.id;
          await fetch(`/api/v1/projects/${data.projectId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              schedule: {
                ...existingSchedule,
                activityMilestoneMap: {
                  ...(existingSchedule?.activityMilestoneMap || {}),
                  [newId]: data.milestoneId,
                },
              },
            }),
          });
        } catch (milestoneError) {
          console.error('Failed to save milestone mapping:', milestoneError);
        }
      }

      addActivity(newActivity);
      handleClose();
      navigate(`/activities/${newActivity.id}`);
    } catch (err: any) {
      setErrorState(isAdmin ? err.message || t('activities_failed_create_activity') : t('activities_failed_create_activity'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, activity: Activity) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
    setSelectedActivity(activity);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedActivity(null);
  };

  const getActivityPermissions = (activity: Activity) => {
    try {
      const token = getStoredAuthToken();
      if (!token || !activity) return { canEdit: false, canDelete: false };
      const userRaw = getStoredUser();
      if (!userRaw) return { canEdit: false, canDelete: false };
      const user = userRaw;
      const role = (user?.role || '').toString().trim().toLowerCase();
      if (role === 'admin') return { canEdit: true, canDelete: true };
      const acl = activity.acl || {};
      const editArr = Array.isArray(acl.edit) ? acl.edit : [];
      const deleteArr = Array.isArray(acl.delete) ? acl.delete : [];
      const meEmail = String(user.email || '').toLowerCase();
      const canEdit = !!meEmail && editArr.some((e: string) => String(e).toLowerCase() === meEmail);
      const canDelete = !!meEmail && deleteArr.some((e: string) => String(e).toLowerCase() === meEmail);
      return { canEdit, canDelete };
    } catch (_) {
      return { canEdit: false, canDelete: false };
    }
  };

  const handleDeleteClick = (activity: Activity) => {
    setActivityToDelete(activity);
    setDeleteConfirmOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (!activityToDelete) return;
    try {
      await activityService.deleteActivity(activityToDelete.id);
      setActivities((prev) => prev.filter((a) => a.id !== activityToDelete.id));
    } catch (err: any) {
      setErrorState(isAdmin ? err.message || t('activities_failed_delete_activity') : t('activities_failed_delete_activity'));
    }
    setDeleteConfirmOpen(false);
    setActivityToDelete(null);
  };

  const handleDeleteCancel = () => {
    setDeleteConfirmOpen(false);
    setActivityToDelete(null);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setTimeout(() => loadActivities(true), 0);
  };

  const hasActiveFilters = searchQuery;

  const visibleActivities = myContentOnly
    ? activities.filter((a: any) => userHasRoleInActivity(a))
    : activities;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'default';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'task': return <TaskIcon fontSize="small" />;
      case 'event': return <EventIcon fontSize="small" />;
      case 'milestone': return <MilestoneIcon fontSize="small" />;
      case 'reminder': return <ReminderIcon fontSize="small" />;
      case 'meeting': return <MeetingIcon fontSize="small" />;
      case 'review': return <ReviewIcon fontSize="small" />;
      default: return <TaskIcon fontSize="small" />;
    }
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 100) return 'success';
    if (progress >= 70) return 'primary';
    if (progress >= 40) return 'warning';
    return 'error';
  };

  if (isInitialLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 } }}>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>{t('activities')}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
            <Box sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 200 }, height: 56, bgcolor: 'action.hover', borderRadius: 1 }} />
            <Box sx={{ minWidth: { xs: '100%', sm: 150 }, height: 56, bgcolor: 'action.hover', borderRadius: 1 }} />
            <Box sx={{ minWidth: { xs: '100%', sm: 150 }, height: 56, bgcolor: 'action.hover', borderRadius: 1 }} />
          </Box>
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 } }}>
          <Typography variant="h4" sx={{ fontWeight: 700, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('activities')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
            {!isGuest && (
              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={handleOpen}
                size="small"
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                {t('activities_new_activity')}
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={isLoading}
              size="small"
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              {t('activities_refresh')}
            </Button>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrorState('')}>
            {error}
          </Alert>
        )}

        <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: 3 }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              placeholder={t('activities_search_activities')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <ManageSearchRoundedIcon sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              }}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 200 } }}
              size="small"
            />
            <Box sx={{ display: 'flex', gap: 1, width: { xs: '100%', sm: 'auto' } }}>
              {hasActiveFilters && (
                <Button
                  variant="text"
                  startIcon={<CloseRoundedIcon />}
                  onClick={handleClearFilters}
                  size="small"
                  sx={{ color: 'text.secondary', flexGrow: { xs: 1, sm: 0 } }}
                >
                  {t('common_clear') || 'CloseRounded'}
                </Button>
              )}
            </Box>
            <Box sx={{ display: 'flex', ml: 'auto' }}>
              <IconButton
                size="small"
                onClick={() => setViewMode('list')}
                color={viewMode === 'list' ? 'primary' : 'default'}
              >
                <ViewListIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                onClick={() => setViewMode('grid')}
                color={viewMode === 'grid' ? 'primary' : 'default'}
              >
                <ViewModuleIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>
        </Paper>

        {visibleActivities.length === 0 ? (
          <Card sx={{ p: { xs: 3, sm: 4, md: 6 }, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
            <FolderOpenIcon sx={{ fontSize: { xs: 48, sm: 64 }, mb: 2, opacity: 0.3 }} />
            <Typography variant="h6" sx={{ mb: 1, fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
              {myContentOnly
                ? (t('activities_no_my_activities') || 'No activities assigned to you')
                : t('activities_no_activities')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, px: { xs: 2, sm: 0 } }}>
              {hasActiveFilters
                ? t('activities_no_filtered_activities') || 'Try adjusting your filters to find what you are looking for.'
                : t('activities_no_activities_description') || 'Get started by creating your first activity.'}
            </Typography>
            {!hasActiveFilters && !isGuest && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={handleOpen}>
                {t('activities_new_activity')}
              </Button>
            )}
          </Card>
        ) : viewMode === 'list' ? (
          isMobile ? (
            <Box sx={{ mb: 3 }}>
              {visibleActivities.map((activity) => {
                const { canEdit, canDelete } = getActivityPermissions(activity);
                return (
                  <Card
                    key={activity.id}
                    sx={{ mb: 1.5, cursor: 'pointer', '&:hover': { boxShadow: 3 } }}
                    onClick={() => navigate(`/activities/${activity.id}`)}
                  >
                    <CardContent sx={{ pb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1 }}>
                        <Box sx={{ mt: 0.2 }}>
                          {getTypeIcon(activity.type || '')}
                        </Box>
                         <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                             <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                               {fixContent(activity.title) || '-'}
                             </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          {canEdit && (
                            <IconButton
                              size="small"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/activities/${activity.id}/edit`);
                              }}
                            >
                              <EditRoundedIcon fontSize="small" />
                            </IconButton>
                          )}
                          {canDelete && (
                            <IconButton
                              size="small"
                              color="error"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClick(activity);
                              }}
                            >
                              <DeleteRoundedIcon fontSize="small" />
                            </IconButton>
                          )}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                        {activity.type && (
                          <Chip
                            label={t('activity_types.' + activity.type) || activity.type}
                            size="small"
                            variant="outlined"
                          />
                        )}
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {activity.createdAt ? formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true }) : '-'}
                      </Typography>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          ) : (
            <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ mb: 3, overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 700, width: 40 }}></TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{t('activities_title_label') || 'Title'}</TableCell>
                    <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('createdAt')}</TableCell>
                    <TableCell sx={{ fontWeight: 700, minWidth: 50 }}>{t('actions')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleActivities.map((activity) => {
                    const { canEdit, canDelete } = getActivityPermissions(activity);
                    return (
                      <TableRow
                        key={activity.id}
                        hover
                        sx={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/activities/${activity.id}`)}
                      >
                        <TableCell>
                          {getTypeIcon(activity.type || '')}
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '0.95rem' }}>
                              {fixContent(activity.title) || '-'}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="text.secondary">
                            {activity.createdAt ? formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true }) : '-'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const { canEdit: _canEdit, canDelete: _canDelete } = getActivityPermissions(activity);
                            return (
                                <>
                                  {canEdit && (
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/activities/${activity.id}/edit`);
                                    }}
                                  >
                                    <EditRoundedIcon fontSize="small" />
                                  </IconButton>
                                )}
                                {canDelete && (
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      handleDeleteClick(activity);
                                    }}
                                  >
                                    <DeleteRoundedIcon fontSize="small" />
                                  </IconButton>
                                )}
                              </>
                            );
                          })()}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )
        ) : (
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {visibleActivities.map((activity) => {
              const progress = activity.progress ?? 0;
              const progressColor = getProgressColor(progress);
              return (
                <Grid item xs={12} sm={6} lg={4} key={activity.id}>
                  <Card
                    sx={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                      pt: 2,
                      pb: 1,
                      pl: 2,
                      pr: 2,
                      transition: 'box-shadow 0.2s, transform 0.15s',
                      '&:hover': {
                        boxShadow: 6,
                        transform: 'translateY(-2px)',
                      },
                    }}
                    onClick={() => navigate(`/activities/${activity.id}`)}
                  >
                    {activity.cover_image_url && (
                      <ResponsiveCoverImage
                        src={activity.cover_image_url}
                        alt={fixContent(activity.title || 'Activity cover')}
                        widthPercent={80}
                        fixedHeight={180}
                      />
                    )}
                    <CardContent sx={{ flexGrow: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography
                              variant="subtitle2"
                              sx={{ fontWeight: 600, lineHeight: 1.4, fontSize: '0.8rem' }}
                            >
                              {fixContent(activity.title) || '-'}
                            </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMenuClick(e, activity);
                            }}
                            sx={{ mt: -0.5, mr: -1 }}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                        {activity.type && (
                          <Chip
                            label={t('activity_types.' + activity.type) || activity.type}
                            size="small"
                            variant="outlined"
                            sx={{ fontWeight: 500, height: 24 }}
                          />
                        )}
                        {activity.priority && (
                          <Chip
                            label={activity.priority}
                            size="small"
                            color={(getPriorityColor(activity.priority)) as any}
                            variant="outlined"
                            sx={{ fontWeight: 500, height: 24 }}
                          />
                        )}
                      </Box>
                      <Box sx={{ mb: 1.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                            {t('activities_progress')}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                            {progress}%
                          </Typography>
                        </Box>
                        <LinearProgress
                          variant="determinate"
                          value={progress}
                          color={progressColor as any}
                          sx={{ height: 8, borderRadius: 4 }}
                        />
                      </Box>
                      {activity.dueDate && (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary">
                            {t('activities_due')}
                          </Typography>
                          <Typography variant="caption" sx={{ fontWeight: 500 }}>
                            {toDisplayDate(activity.dueDate, settings?.dateFormat)}
                          </Typography>
                        </Box>
                      )}
                    </CardContent>
                    <CardActions sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 1 }}>
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                          {activity.projectID && projectNameMap[String(activity.projectID)] ? (
                            <Tooltip title={projectNameMap[String(activity.projectID)]}>
                              <Avatar
                                src={projectCoverMap[String(activity.projectID)] || undefined}
                                sx={{ width: 28, height: 28, fontSize: '0.875rem', bgcolor: 'primary.main', color: 'primary.contrastText' }}
                              >
                                {(projectNameMap[String(activity.projectID)] || '?')[0]}
                              </Avatar>
                            </Tooltip>
                          ) : null}
                          {activity.userName || activity.userAvatar ? (
                            <Box
                              onClick={(e) => {
                                e.stopPropagation();
                                if (activity.creator_id) navigate(`/users/${activity.creator_id}`);
                              }}
                              sx={{ display: 'inline-flex', cursor: 'pointer' }}
                            >
                              <Avatar
                                src={activity.userAvatar}
                                sx={{ width: 28, height: 28, fontSize: '0.875rem' }}
                              >
                                {(activity.userName || '?')[0]}
                              </Avatar>
                            </Box>
                          ) : null}
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {activity.createdAt ? formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true }) : ''}
                        </Typography>
                      </Box>
                    </CardActions>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}

        {hasMore && visibleActivities.length > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2 }}>
            <Button
              variant="outlined"
              onClick={handleLoadMore}
              disabled={isLoading}
              size="small"
            >
              {isLoading ? <CircularProgress size={20} /> : t('activities_load_more')}
            </Button>
          </Box>
        )}

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          <MenuItem onClick={() => { navigate(`/activities/${selectedActivity?.id}/edit`); handleMenuClose(); }}>
            <EditRoundedIcon sx={{ mr: 1.5, fontSize: 20 }} /> {t('activities_edit_action')}
          </MenuItem>
          <MenuItem onClick={() => handleDeleteClick(selectedActivity!)} sx={{ color: 'error.main' }}>
            <DeleteRoundedIcon sx={{ mr: 1.5, fontSize: 20 }} /> {t('activities_delete_action')}
          </MenuItem>
        </Menu>

        <Dialog open={deleteConfirmOpen} onClose={handleDeleteCancel} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
            <IconButton size="small" onClick={handleDeleteCancel}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              {t('confirmDeleteActivity') || 'Are you sure you want to delete this activity? This action cannot be undone.'}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleDeleteCancel} size="small">{t('cancel') || 'Cancel'}</Button>
            <Button onClick={handleDeleteConfirm} color="error" variant="contained" size="small">
              {t('delete') || 'DeleteRounded'}
            </Button>
          </DialogActions>
        </Dialog>

        <AddActivityDialog
          open={open}
          onClose={handleClose}
          onSubmit={handleCreate}
          isSubmitting={isLoading}
          error={error}
          allUsers={allUsers}
          projects={projects}
        />
      </Box>
    </Container>
  );
};

export default ActivityList;
