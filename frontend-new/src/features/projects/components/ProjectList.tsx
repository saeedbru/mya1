import React, { useState, useEffect, useCallback } from 'react';
import StandardDialog from '../../../components/common/StandardDialog';
import { Box, Container, Typography, Button, TextField, Grid, Card, CardContent, CardActions, Chip, CircularProgress, Alert, FormControl, InputLabel, Select, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, IconButton, InputAdornment, useMediaQuery, useTheme } from '@mui/material';
import { AddRounded as AddRoundedIcon, ManageSearchRounded as ManageSearchRoundedIcon, Refresh as RefreshIcon, CloseRounded as CloseRoundedIcon, ViewModule as ViewModuleIcon, ViewList as ViewListIcon, EditRounded as EditRoundedIcon, DeleteRounded as DeleteRoundedIcon, LocationOn as LocationOnIcon, FolderOpen as FolderOpenIcon, Groups as GroupsIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatRelativeToNow } from '../../../utils/date';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import projectService from '../services/project.service';
import { useProjectStore } from '../store/project.store';
import { Project } from '../types/project.types';
import { getTranslatedDomainLabel, getCurrentLanguage, tUI } from '../../../constants/projectDomainTranslations';
import { projectDomains } from '../../../constants/projectDomains';
import AddProjectForm from './AddProjectForm';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { formatNumber } from '@/utils/number';
import { getStoredAuthToken, getStoredUser } from '../utils/authStorage';
import { userHasRoleInProject } from '../utils/contentOwnership';
import { fixPersianMojibake } from '../../../utils/fixPersianMojibake';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { getUserDisplayName } from '../../../utils/userDisplayName';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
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

interface ProjectListProps {
  myContentOnly?: boolean;
}

const ProjectList: React.FC<ProjectListProps> = ({ myContentOnly = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { projects, setProjects, addProject, removeProject } = useProjectStore();
  const { isGuest } = useAuth();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDomain, setFilterDomain] = useState<string>('');

  const knownDomainValues = new Set(projectDomains.flatMap((g) => g.options.map((o) => o.value)));
  const customDomainOptions = Array.from(
    new Set(
      projects
        .map((p) => String(p.projectDomain || p.project_domain || '').trim())
        .filter((v) => v && !knownDomainValues.has(v))
    )
  );
  if (filterDomain && !knownDomainValues.has(filterDomain) && !customDomainOptions.includes(filterDomain)) {
    customDomainOptions.push(filterDomain);
  }
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    loadProjects(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only effect, loadProjects defined below
  }, []);

  const loadProjects = async (reset = false, pageOverride?: number) => {
    if (!reset && pageOverride === undefined) return;
    setIsLoading(true);
    if (reset) {
      setPage(1);
    }

    const currentPage = pageOverride ?? (reset ? 1 : page);

    try {
      const filters: any = { page: currentPage, limit: 12 };
      if (filterDomain) filters.project_domain = filterDomain;
      if (searchQuery) filters.search = searchQuery;

      const data = await projectService.getProjects(filters);
      const projectsArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.projects)
        ? data.projects
        : Array.isArray(data?.data)
        ? data.data
        : [];
      const seen = new Set<string>();
      let deduped = projectsArray.filter((item: any) => {
        const key = item && item.id != null ? String(item.id) : JSON.stringify(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      if (!reset) {
        const currentProjectsList = useProjectStore.getState().projects;
        const existingKeys = new Set(currentProjectsList.map((p: any) => String(p.id ?? JSON.stringify(p))));
        deduped = deduped.filter((item: any) => {
          const key = item && item.id != null ? String(item.id) : JSON.stringify(item);
          return !existingKeys.has(key);
        });
      }

      setProjects(reset ? deduped : [...projects, ...deduped]);
      setHasMore(deduped.length > 12);
    } catch (err: any) {
      setErrorState(err.message || t('projects_failed_load_projects'));
    } finally {
      setIsLoading(false);
      setIsInitialLoading(false);
    }
  };

  const handleLoadMore = useCallback(() => {
    setPage((prevPage) => {
      const nextPage = prevPage + 1;
      loadProjects(false, nextPage);
      return nextPage;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadProjects identity stable for this session
  }, []);

  const handleRefresh = useCallback(() => {
    loadProjects(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadProjects identity stable for this session
  }, []);

  const handleSearch = useCallback(() => {
    loadProjects(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadProjects identity stable for this session
  }, []);

  const handleOpen = () => setOpen(true);
  const handleClose = () => setOpen(false);

  const handleCreateSubmit = async (payload: any) => {
    setErrorState('');
    setIsLoading(true);

    try {
      const { ownerSelectedUser, ...rest } = payload;

      const createBody: any = {
        projectname: rest.projectname.trim(),
        project_domain: rest.projectDomain || '',
        ...(rest.schedule?.milestones?.length ? { schedule: { milestones: rest.schedule.milestones } } : {}),
      };



      if (ownerSelectedUser && ownerSelectedUser.id) {
        createBody.team = [
          {
            role: 'Project Owner',
            userId: ownerSelectedUser.id,
            name: getUserDisplayName(ownerSelectedUser, ''),
            category: 'team',
            assignment: {
              targetUserId: ownerSelectedUser.id,
              masking: 'private',
              createdAt: new Date().toISOString(),
            },
          },
        ];
      }

      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      const resp = await fetch(`${API_BASE}/api/v1/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(createBody),
      });



      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));

        throw new Error(errBody?.message || errBody?.error || resp.statusText || 'Request failed');
      }

      const created = await resp.json();

      const newProject = created?.project || created;
      if (!newProject?.id) throw new Error('Invalid response from server');

      addProject(newProject);
      handleClose();
      navigate('/posts/create', {
        state: {
          entityId: newProject.id,
          entityType: 'project',
          entityName: newProject.projectname || newProject.name || '',
          returnTo: `/projects/${newProject.id}`,
        },
      });
    } catch (err: any) {
      setErrorState(err.message || t('projects_failed_create_project'));
    } finally {
      setIsLoading(false);
    }
  };

  const getProjectPermissions = (project: Project) => {
    try {
      const token = getStoredAuthToken();
      if (!token || !project) return { canEdit: false, canDelete: false };
      const userRaw = getStoredUser();
      if (!userRaw) return { canEdit: false, canDelete: false };
      const user = userRaw;
      const role = (user?.role || '').toString().trim().toLowerCase();
      if (role === 'admin') return { canEdit: true, canDelete: true };
      const meId = String(user.id || '');
      const isOwner = Array.isArray(project.team)
        ? project.team.some(
            (m: any) =>
              m &&
              String(m.role || '').toLowerCase() === 'project owner' &&
              String(m.userId || '') === meId
          )
        : false;
      if (isOwner) return { canEdit: true, canDelete: true };
      const acl = project.acl || {};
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

  const handleDeleteConfirm = async () => {
    if (!selectedProject) return;
    setDeleteLoading(true);
    try {
      await projectService.deleteProject(selectedProject.id);
      removeProject(selectedProject.id);
    } catch (err: any) {
      setErrorState(err.message || 'Failed to delete project');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setSelectedProject(null);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterDomain('');
    setTimeout(() => loadProjects(true), 0);
  };

  const hasActiveFilters = searchQuery || filterDomain;

  const visibleProjects = myContentOnly
    ? projects.filter((p: any) => userHasRoleInProject(p))
    : projects;

  if (isInitialLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 } }}>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>{t('projects_title')}</Typography>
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
            {t('projects_title')}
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
                {t('projects_new_project')}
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
              {t('projects_refresh')}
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
              placeholder={t('projects_search_placeholder')}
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
            <FormControl sx={{ minWidth: { xs: '100%', sm: 180 } }} size="small">
              <InputLabel id="project-domain-label">{tUI('projectDomain')}</InputLabel>
              <Select
                labelId="project-domain-label"
                value={filterDomain}
                label={tUI('projectDomain')}
                onChange={(e) => setFilterDomain(e.target.value)}
              >
                <MenuItem value="">{tUI('selectDomain')}</MenuItem>
                {projectDomains.map((group) =>
                  group.options.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {getTranslatedDomainLabel(opt.value, getCurrentLanguage())}
                    </MenuItem>
                  ))
                )}
                {customDomainOptions.map((domain) => (
                  <MenuItem key={domain} value={domain}>
                    {domain}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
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

        {visibleProjects.length === 0 ? (
          <Card sx={{ p: { xs: 3, sm: 4, md: 6 }, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
            <FolderOpenIcon sx={{ fontSize: { xs: 48, sm: 64 }, mb: 2, opacity: 0.3 }} />
            <Typography variant="h6" sx={{ mb: 1, fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
              {myContentOnly
                ? (t('projects_no_my_projects') || 'No projects assigned to you')
                : t('projects_no_projects')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, px: { xs: 2, sm: 0 } }}>
              {hasActiveFilters
                ? t('projects_no_filtered_projects') || 'Try adjusting your filters to find what you are looking for.'
                : t('projects_no_projects_description') || 'Get started by creating your first project.'}
            </Typography>
            {!hasActiveFilters && !isGuest && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={handleOpen}>
                {t('projects_new_project')}
              </Button>
            )}
          </Card>
        ) : viewMode === 'list' ? (
          isMobile ? (
            <Box sx={{ mb: 3 }}>
              {visibleProjects.map((project) => (
                <Card
                  key={project.id}
                  sx={{ mb: 1.5, cursor: 'pointer', '&:hover': { boxShadow: 3 } }}
                  onClick={() => navigate(`/projects/${project.id}`)}
                >
                  <CardContent sx={{ pb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1 }}>
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
                          {fixContent(project.projectname) || t('projects_untitled')}
                        </Typography>
                      </Box>
                       <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                         <IconButton
                           size="small"
                           onClick={(e) => {
                             e.stopPropagation();
                             setSelectedProject(project);
                             setDeleteConfirmOpen(true);
                           }}
                           color="error"
                           sx={{ mt: -0.5, mr: -1 }}
                         >
                           <DeleteRoundedIcon fontSize="small" />
                         </IconButton>
                       </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                       {project.projectDomain && (
                          <Chip
                              label={fixContent(getTranslatedDomainLabel(project.projectDomain, getCurrentLanguage()))}
                            size="small"
                            variant="outlined"
                          />
                        )}
                      <Chip
                        label={t('project_detail_team_members', { count: (project.team || []).length })}
                        size="small"
                      />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {(project.actual_start_date || project.schedule?.actualStartDate || project.schedule?.plannedStartDate || project.created_at || project.createdAt) ? formatRelativeToNow(project.actual_start_date || project.schedule?.actualStartDate || project.schedule?.plannedStartDate || project.created_at || project.createdAt) : '-'}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ mb: 3, overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell sx={{ fontWeight: 700 }}>{t('projects_title')}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{tUI('projectDomain')}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('project_detail_team_members_column')}</TableCell>
                      <TableCell sx={{ fontWeight: 700, minWidth: 50 }}>{t('actions')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleProjects.map((project) => (
                    <TableRow
                      key={project.id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/projects/${project.id}`)}
                    >
                      <TableCell>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
                            {fixContent(project.projectname) || t('projects_untitled')}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        {project.projectDomain && (
                          <Chip
                            label={fixContent(getTranslatedDomainLabel(project.projectDomain, getCurrentLanguage()))}
                            size="small"
                            variant="outlined"
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {formatNumber((project.team || []).length)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const { canEdit, canDelete } = getProjectPermissions(project);
                          return (
                            <>
                              {canEdit && (
                                <IconButton
                                  size="small"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/projects/${project.id}/edit`);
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
                                    setSelectedProject(project);
                                    setDeleteConfirmOpen(true);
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
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )
        ) : (
          <Grid container spacing={2} sx={{ mb: 3 }}>
              {visibleProjects.map((project) => (
                <Grid item xs={12} sm={6} lg={4} key={project.id}>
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
                  onClick={() => navigate(`/projects/${project.id}`)}
                >
                      {project.coverimage && (
                        <ResponsiveCoverImage
                          src={project.coverimage}
                          alt={fixContent(project.projectname || 'Project cover')}
                          widthPercent={80}
                          fixedHeight={180}
                        />
                      )}
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography
                              variant="subtitle2"
                              sx={{ fontWeight: 600, lineHeight: 1.3 }}
                              noWrap
                            >
                              {fixContent(project.projectname) || t('projects_untitled')}
                            </Typography>
                          </Box>
                           <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                             <IconButton
                               size="small"
                               onClick={(e) => {
                                 e.stopPropagation();
                                 setSelectedProject(project);
                                 setDeleteConfirmOpen(true);
                               }}
                               color="error"
                               sx={{ mt: -0.5, mr: -1 }}
                             >
                               <DeleteRoundedIcon fontSize="small" />
                             </IconButton>
                           </Box>
                        </Box>
                      </CardContent>
                      <CardActions sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover', flexDirection: 'column', alignItems: 'stretch', gap: 1 }}>
                        {project.projectDomain && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>{tUI('projectDomain')}:</Typography>
                            <Chip
                              label={fixContent(getTranslatedDomainLabel(project.projectDomain, getCurrentLanguage()))}
                              size="small"
                              variant="outlined"
                              sx={{ fontWeight: 500, height: 24 }}
                            />
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <GroupsIcon fontSize="small" color="action" titleAccess={t('project_detail_team_members_column') || 'Members'} />
                          <Chip
                            label={formatNumber((project.team || []).length)}
                            size="small"
                            sx={{ fontWeight: 500, height: 24 }}
                          />
                        </Box>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}

        {hasMore && visibleProjects.length > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2 }}>
            <Button
              variant="outlined"
              onClick={handleLoadMore}
              disabled={isLoading}
              size="small"
            >
              {isLoading ? <CircularProgress size={20} /> : t('projects_load_more')}
            </Button>
          </Box>
        )}

        {(() => {
          const projectsWithLocation = visibleProjects.filter(
            (p) => p.location?.lat != null && p.location?.lng != null
          );
          if (projectsWithLocation.length === 0) return null;
          const bounds = projectsWithLocation.map(
            (p) => [p.location!.lat!, p.location!.lng!] as [number, number]
          );
          return (
            <Paper sx={{ mb: 3 }} elevation={0} variant="outlined">
              <Box
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <LocationOnIcon sx={{ color: 'error.main' }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  {t('projects_map_title')}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                  ({formatNumber(projectsWithLocation.length)})
                </Typography>
              </Box>
              <Box sx={{ height: { xs: 300, sm: 400 }, p: { xs: 1, sm: 1.5 } }}>
                <MapContainer
                  bounds={bounds}
                  scrollWheelZoom={false}
                  style={{ height: '100%', width: '100%', borderRadius: 1 }}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  {projectsWithLocation.map((project) => {
                    const name = fixContent(project.projectname || t('projects_untitled'));
                    const icon = divIcon({
                      className: 'project-map-marker',
                      html: `<div style="
                        display:flex;
                        flex-direction:column;
                        align-items:center;
                        justify-content:flex-end;
                        width:140px;
                        height:44px;
                      ">
                        <div style="
                          background:#fff;
                          color:#000;
                          padding:3px 8px;
                          border-radius:4px;
                          font-size:12px;
                          white-space:nowrap;
                          font-weight:600;
                          box-shadow:0 1px 4px rgba(0,0,0,0.25);
                          margin-bottom:4px;
                          border:1px solid rgba(0,0,0,0.08);
                        ">${name}</div>
                        <div style="
                          width:12px;
                          height:12px;
                          background:#1976d2;
                          border-radius:50%;
                          border:2px solid #fff;
                          box-shadow:0 1px 4px rgba(0,0,0,0.3);
                        "></div>
                      </div>`,
                      iconSize: [140, 44],
                      iconAnchor: [70, 44],
                    });
                    return (
                      <Marker
                        key={project.id}
                        position={[project.location!.lat!, project.location!.lng!]}
                        icon={icon}
                      >
                        <Popup>
                          <Box
                            sx={{ cursor: 'pointer', '&:hover': { opacity: 0.8 } }}
                            onClick={() => navigate(`/projects/${project.id}`)}
                          >
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                              {name}
                            </Typography>
                            {project.address && (
                              <Typography variant="caption" color="text.secondary">
                                {fixContent(project.address)}
                              </Typography>
                            )}
                          </Box>
                        </Popup>
                      </Marker>
                    );
                  })}
                </MapContainer>
              </Box>
            </Paper>
          );
        })(        )}

        <StandardDialog
          open={open}
          onClose={handleClose}
          size="sm"
          fullScreenOnMobile
          title={t('projects_create_new_project_dialog')}
        >
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <AddProjectForm
            onSubmit={handleCreateSubmit}
            submitLabel={t('projects_create_button')}
            loading={isLoading}
            error={error}
            onError={setErrorState}
          />
        </StandardDialog>

        <ConfirmDeleteDialog
          open={deleteConfirmOpen}
          onClose={() => {
            setDeleteConfirmOpen(false);
            setSelectedProject(null);
          }}
          onConfirm={handleDeleteConfirm}
          title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
          message={t('confirmDeleteProject') || 'Are you sure you want to delete this project? This action cannot be undone.'}
          loading={deleteLoading}
           entityName={fixContent(selectedProject?.projectname)}
        />
      </Box>
    </Container>
  );
};

export default ProjectList;

