import React, { useState, useEffect, useCallback } from 'react';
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
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  IconButton,
  Paper,
  Avatar,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  ManageSearchRounded as ManageSearchRoundedIcon,
  CloseRounded as CloseRoundedIcon,
  Refresh as RefreshIcon,
  Inventory2Rounded as Inventory2RoundedIcon,
  InsertDriveFile as FileIcon,
  Inventory as MaterialIcon,
  Construction as EquipmentIcon,
  Engineering as ServiceIcon,
  FolderOpen as FolderOpenIcon,
  DeleteRounded as DeleteRoundedIcon,
  ViewModule as ViewModuleIcon,
  ViewList as ViewListIcon,
} from '@mui/icons-material';
import { InputAdornment, useMediaQuery, useTheme } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import resourceService from '../services/resource.service';
import { useResourceStore } from '../store/resource.store';
import { Resource } from '../types/resource.types';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import AddResourceModal from './AddResourceModal';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { normalizeAvatarUrl } from '../../../utils/api';
import { fixPersianMojibake } from '../../../utils/fixPersianMojibake';
import { userHasRoleInResource } from '../../../features/projects/utils/contentOwnership';
import { useAuth } from '../../../features/auth/context/AuthContext';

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

interface ResourceListProps {
  myContentOnly?: boolean;
}

const ResourceList: React.FC<ResourceListProps> = ({ myContentOnly = false }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { resources, setResources, _addResource, _setLoading, _setError } = useResourceStore();
  const { isGuest } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('');
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [resourceToDelete, setResourceToDelete] = useState<Resource | null>(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const didInitialLoad = React.useRef(false);

  const loadResources = useCallback(async (reset = false, pageOverride?: number) => {
    if (!reset && pageOverride === undefined) return;
    setIsLoading(true);
    if (reset) {
      setPage(1);
      setIsInitialLoading(false);
    }

    const currentPage = pageOverride ?? (reset ? 1 : page);

    try {
      const filters: any = { page: currentPage, limit: 12 };
      if (filterType) filters.type = filterType;
      if (searchQuery) filters.search = searchQuery;

      const data = await resourceService.getResources(filters);
      const resourcesArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.resources)
        ? data.resources
        : Array.isArray(data?.data)
        ? data.data
        : [];
      const seen = new Set<string>();
      const currentResources = useResourceStore.getState().resources;
      const existingKeys = new Set(currentResources.map((r: any) => String(r.id ?? JSON.stringify(r))));
      const deduped = resourcesArray.filter((item: any) => {
        const key = item && item.id != null ? String(item.id) : JSON.stringify(item);
        if (seen.has(key)) return false;
        if (!reset && existingKeys.has(key)) return false;
        seen.add(key);
        return true;
      });
      setResources(reset ? deduped : [...currentResources, ...deduped]);
      setHasMore(deduped.length >= 12);
    } catch (err: any) {
      setErrorState(err.message || t('resources_failed_load_resources'));
    } finally {
      setIsLoading(false);
    }
  }, [filterType, searchQuery, page, t]);

  useEffect(() => {
    if (!didInitialLoad.current) {
      didInitialLoad.current = true;
      loadResources(true);
    }
  }, [searchQuery, filterType, loadResources]);

  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      loadResources(true);
    }, 3000);

    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery, loadResources]);

  useEffect(() => {
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    typeDebounceRef.current = setTimeout(() => {
      loadResources(true);
    }, 1000);

    return () => {
      if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    };
  }, [filterType, loadResources]);

  const handleLoadMore = useCallback(() => {
    setPage((prevPage) => {
      const nextPage = prevPage + 1;
      loadResources(false, nextPage);
      return nextPage;
    });
  }, [loadResources]);

  const handleRefresh = useCallback(() => {
    loadResources(true);
  }, [loadResources]);

  const handleSearch = useCallback(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    loadResources(true);
  }, [loadResources, searchQuery, filterType]);

  const handleDelete = async (resource: Resource) => {
    setResourceToDelete(resource);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!resourceToDelete) return;
    setDeleteLoading(true);
    try {
      await resourceService.deleteResource(resourceToDelete.id);
      loadResources(true);
    } catch (err: any) {
      setErrorState(err.message || t('resources_failed_delete_resource'));
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setResourceToDelete(null);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterType('');
    setTimeout(() => loadResources(true), 0);
  };

  const hasActiveFilters = searchQuery || filterType;

  const visibleResources = myContentOnly
    ? resources.filter((r: any) => userHasRoleInResource(r))
    : resources;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'material': return <MaterialIcon />;
      case 'equipment': return <EquipmentIcon />;
      case 'service': return <ServiceIcon />;
      default: return <FileIcon />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'material': return 'primary';
      case 'equipment': return 'warning';
      case 'service': return 'success';
      default: return 'default';
    }
  };

  const getListingStatusColor = (status?: string) => {
    switch (status) {
      case 'for_sale': return 'success';
      case 'not_for_sale':
      default: return 'default';
    }
  };

  const getCardFooterBg = (status?: string) => {
    switch (status) {
      case 'for_sale': return 'success.light';
      case 'not_for_sale': return 'primary.light';
      default: return 'action.hover';
    }
  };

  const getListingStatusLabel = (status?: string) => {
    if (!status) return '';
    return t(`marketplace_status_${status}`) || status;
  };

  const formatAvailableCount = (count?: number) => {
    if (count == null) return '';
    return `${t('marketplace_available_count') || 'Available'}: ${count}`;
  };

  const formatOfferedCount = (resource: Resource) =>
    `${t('marketplace_offered_count_label') || 'Offered Count'}: ${resource.offered_count ?? 1}`;

  const _formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  if (isInitialLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 } }}>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>{t('resources_title')}</Typography>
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
            {t('resources_title')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
            {!isGuest && (
              <Button
                variant="contained"
                onClick={() => setIsAddModalOpen(true)}
                size="small"
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                {t('addNewResource') || '+New Resource'}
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
              {t('resources_refresh')}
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
              placeholder={t('resources_search_resources')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
            <FormControl sx={{ minWidth: { xs: '100%', sm: 150 } }} size="small">
              <InputLabel>{t('resources_type')}</InputLabel>
              <Select
                value={filterType}
                label={t('resources_type')}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <MenuItem value="">{t('resources_all_types')}</MenuItem>
                <MenuItem value="material">{t('resources_material') || 'Material'}</MenuItem>
                <MenuItem value="equipment">{t('resources_equipment') || 'Equipment'}</MenuItem>
                <MenuItem value="service">{t('resources_service') || 'Service'}</MenuItem>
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

        {visibleResources.length === 0 ? (
          <Card sx={{ p: { xs: 3, sm: 4, md: 6 }, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
            <FolderOpenIcon sx={{ fontSize: { xs: 48, sm: 64 }, mb: 2, opacity: 0.3 }} />
            <Typography variant="h6" sx={{ mb: 1, fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
              {myContentOnly
                ? (t('resources_no_my_resources') || 'No resources assigned to you')
                : t('resources_no_resources')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, px: { xs: 2, sm: 0 } }}>
              {hasActiveFilters
                ? t('resources_no_filtered_resources') || 'Try adjusting your filters to find what you are looking for.'
                : t('resources_no_resources_description') || 'Get started by uploading your first resource.'}
            </Typography>
             {!hasActiveFilters && !isGuest && (
               <Button variant="contained" onClick={() => setIsAddModalOpen(true)}>
                 {t('addNewResource') || '+New Resource'}
               </Button>
             )}
           </Card>
         ) : viewMode === 'list' ? (
          isMobile ? (
            <Box sx={{ mb: 3 }}>
              {visibleResources.map((resource) => (
                <Card
                  key={resource.id}
                  sx={{ mb: 1.5, cursor: 'pointer', '&:hover': { boxShadow: 3 } }}
                  onClick={() => navigate(`/resources/${resource.id}`)}
                >
                  <CardContent sx={{ pb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1 }}>
                       <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
                            {fixContent(resource.title) || t('resources_untitled')}
                          </Typography>
                       </Box>
                      <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(resource);
                            }}
                            sx={{ mt: -0.5, mr: -1 }}
                            color="error"
                          >
                            <DeleteRoundedIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                      </Box>
                    <Typography variant="caption" color="text.secondary">
                      {resource.created_at ? formatDistanceToNow(new Date(resource.created_at), { addSuffix: true, locale: (i18n.language?.startsWith('fa')) ? faIR : undefined }) : '-'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      {formatOfferedCount(resource)}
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
                     <TableCell sx={{ fontWeight: 700 }}>{t('resources_title')}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('resources_type')}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('marketplace_offered_count_label') || 'Offered Count'}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('marketplace_status_label')}</TableCell>
                     <TableCell sx={{ fontWeight: 700, minWidth: 50 }}>{t('actions')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleResources.map((resource) => (
                    <TableRow
                      key={resource.id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/resources/${resource.id}`)}
                    >
                      <TableCell>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                            {fixContent(resource.resourcename || resource.name || resource.title) || t('resources_untitled')}
                          </Typography>
                        </Box>
                      </TableCell>
                       <TableCell>
                         <Chip label={resource.type} size="small" color={getTypeColor(resource.type) as any} variant="outlined" />
                       </TableCell>
                       <TableCell>{resource.offered_count ?? 1}</TableCell>
                       <TableCell>
                         <Chip label={getListingStatusLabel(resource.listing_status)} size="small" color={getListingStatusColor(resource.listing_status) as any} variant="outlined" />
                       </TableCell>
                       <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                           <IconButton
                             size="small"
                             onClick={(e) => {
                               e.stopPropagation();
                               handleDelete(resource);
                             }}
                             color="error"
                           >
                             <DeleteRoundedIcon fontSize="small" />
                           </IconButton>
                         </Box>
                       </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )
        ) : (
          <Grid container spacing={2} sx={{ mb: 3 }}>
              {visibleResources.map((resource) => (
                <Grid item xs={12} sm={6} lg={4} key={resource.id}>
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
                  onClick={() => navigate(`/resources/${resource.id}`)}
                >
                      {resource.cover_image_url && (
                        <ResponsiveCoverImage
                          src={normalizeAvatarUrl(resource.cover_image_url, resource.id) || ''}
                         alt={fixContent(resource.resourcename || resource.name || resource.title) || 'Resource cover'}
                          widthPercent={80}
                          fixedHeight={180}
                        />
                      )}
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                           <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                              <Typography
                                variant="subtitle2"
                                sx={{ fontWeight: 700, lineHeight: 1.2, fontSize: '1rem' }}
                                noWrap
                              >
                                {fixContent(resource.resourcename || resource.name || resource.title) || t('resources_untitled')}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                                {formatOfferedCount(resource)}
                              </Typography>
                            </Box>
                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                            <IconButton
                              size="small"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(resource);
                              }}
                              sx={{ mt: -0.5, mr: -1 }}
                              color="error"
                            >
                              <DeleteRoundedIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </Box>
                      </CardContent>
                      <CardActions sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', bgcolor: getCardFooterBg(resource.listing_status) }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: '100%', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Tooltip title={resource.type}>
                              <Avatar sx={{ width: 28, height: 28, fontSize: '0.875rem', bgcolor: 'primary.main' }}>
                                {getTypeIcon(resource.type)}
                              </Avatar>
                            </Tooltip>
                          </Box>
                          <Typography variant="caption" color="text.secondary">
                            {resource.created_at ? formatDistanceToNow(new Date(resource.created_at), { addSuffix: true, locale: (i18n.language?.startsWith('fa')) ? faIR : undefined }) : ''}
                          </Typography>
                          {resource.listing_status && (
                            <Typography variant="caption" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                              {getListingStatusLabel(resource.listing_status)}
                            </Typography>
                          )}
                        </Box>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
        )}

        {hasMore && visibleResources.length > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: 2 }}>
            <Button
              variant="outlined"
              onClick={handleLoadMore}
              disabled={isLoading}
              size="small"
            >
              {isLoading ? <CircularProgress size={20} /> : t('resources_load_more')}
            </Button>
          </Box>
        )}

        <AddResourceModal
          open={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          hideModeToggle
          onSuccess={(resource) => {
            if (!resource?.id) return;
            navigate('/posts/create', {
              state: {
                entityId: resource.id,
                entityType: 'resource',
                entityName: resource.title || resource.servicename || '',
                returnTo: '/resources',
              },
            });
          }}
        />

        <ConfirmDeleteDialog
          open={deleteConfirmOpen}
          onClose={() => {
            setDeleteConfirmOpen(false);
            setResourceToDelete(null);
          }}
          onConfirm={handleDeleteConfirm}
          title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
          message={t('confirmDeleteResource') || 'Are you sure you want to delete this resource? This action cannot be undone.'}
          loading={deleteLoading}
          entityName={fixContent(resourceToDelete?.name || resourceToDelete?.title)}
        />
      </Box>
    </Container>
  );
};

export default ResourceList;
