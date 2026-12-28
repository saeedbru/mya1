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
  Alert,
  Paper,
  InputAdornment,
  IconButton,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Avatar,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
  CircularProgress,
} from '@mui/material';
import {
  ManageSearchRounded as ManageSearchRoundedIcon,
  CloseRounded as CloseRoundedIcon,
  ViewModule as ViewModuleIcon,
  ViewList as ViewListIcon,
  Chat as ChatIcon,
  InsertDriveFile as FileIcon,
  Inventory as MaterialIcon,
  Construction as EquipmentIcon,
  Engineering as ServiceIcon,
  DeleteRounded as DeleteRoundedIcon,
  ShoppingCart as BuyIcon,
  Public as PublicIcon,
  Person as PersonIcon,
  StarRounded as StarRoundedIcon,
  StarOutlineRounded as StarOutlineRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useTheme } from '@mui/material';
import resourceService from '../services/resource.service';
import { Resource } from '../types/resource.types';
import { messagingService } from '@/features/messaging/services/messaging.service';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { normalizeAvatarUrl } from '../../../utils/api';
import { safeFormatDistanceToNow } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { tokens } from '../../../styles/tokens';
import { apiFetch } from '@/utils/api';
import SponsoredAdCard, { SponsoredAdItem } from '../../../components/common/SponsoredAdCard';

const ADS_API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const Marketplace: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isAdmin = String((user as any)?.role || '').toLowerCase() === 'admin';

  const [listings, setListings] = useState<Resource[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [contentScope, setContentScope] = useState<'all' | 'mine'>('all');
  const [filterType, setFilterType] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [contactingProvider, setContactingProvider] = useState(false);
  const [buyingListingId, setBuyingListingId] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [resourceToDelete, setResourceToDelete] = useState<Resource | null>(null);
  const [activeAds, setActiveAds] = useState<SponsoredAdItem[]>([]);
  const [, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const didInitialLoad = React.useRef(false);

  const loadListings = useCallback(async (reset = true, pageOverride?: number) => {
    const currentPage = pageOverride ?? 1;
    setIsLoading(true);
    setError('');
    if (reset) {
      setPage(1);
      setHasMore(true);
    }

    try {
      const filters: any = { page: currentPage, limit: 24 };
      if (contentScope === 'mine') filters.mine = true;
      if (filterType) filters.type = filterType;
      if (searchQuery) filters.search = searchQuery;

      const response = await resourceService.getMarketplaceListings(filters);
      const items = Array.isArray(response) ? response : [];

      setListings((prev) => {
        if (reset) return items;
        const existingIds = new Set(prev.map((item: any) => String(item.id)));
        const deduped = items.filter((item: any) => !existingIds.has(String(item.id)));
        return [...prev, ...deduped];
      });
      setHasMore(items.length >= 24);
    } catch (err: any) {
      setError(err.message || t('marketplace_failed_load'));
    } finally {
      setIsLoading(false);
    }
  }, [contentScope, filterType, searchQuery, t]);

  const loadListingsRef = React.useRef(loadListings);
  loadListingsRef.current = loadListings;

  const handleLoadMore = useCallback(() => {
    if (isLoading || !hasMore) return;
    setPage((prevPage) => {
      const nextPage = prevPage + 1;
      void loadListingsRef.current(false, nextPage);
      return nextPage;
    });
  }, [isLoading, hasMore]);

  useEffect(() => {
    if (!didInitialLoad.current) {
      didInitialLoad.current = true;
      void loadListingsRef.current(true);
    }
  }, []);

  const didMountSearch = React.useRef(false);
  useEffect(() => {
    if (!didMountSearch.current) {
      didMountSearch.current = true;
      return;
    }
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      void loadListingsRef.current(true);
    }, 3000);

    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery]);

  const didMountType = React.useRef(false);
  useEffect(() => {
    if (!didMountType.current) {
      didMountType.current = true;
      return;
    }
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    typeDebounceRef.current = setTimeout(() => {
      void loadListingsRef.current(true);
    }, 1000);

    return () => {
      if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    };
  }, [filterType]);

  const didMountScope = React.useRef(false);
  useEffect(() => {
    if (!didMountScope.current) {
      didMountScope.current = true;
      return;
    }
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    void loadListingsRef.current(true);
  }, [contentScope]);

  const userPlanType = (user as any)?.planType || (user as any)?.plan_type;

  useEffect(() => {
    let mounted = true;
    const loadAds = async () => {
      try {
        const params = new URLSearchParams({ t: String(Date.now()), placement: 'marketplace' });
        if (i18n.language) params.set('locale', i18n.language);
        if (userPlanType) params.set('plan', String(userPlanType));
        let ctxResolved = false;
        try {
          const ctxRes = await apiFetch(`${ADS_API_BASE}/api/v1/ads/targeting-context`);
          if (ctxRes.ok) {
            const ctx = await ctxRes.json();
            if (Array.isArray(ctx?.domains)) params.set('domain', ctx.domains.join(','));
            if (Array.isArray(ctx?.roles)) params.set('role', ctx.roles.join(','));
            if (!userPlanType && ctx?.planType) params.set('plan', String(ctx.planType));
            ctxResolved = true;
          }
        } catch {
          // targeting context is optional
        }
        if (!ctxResolved) {
          params.set('domain', '');
          params.set('role', '');
        }
        const res = await apiFetch(`${ADS_API_BASE}/ads/active?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        const now = new Date();
        const list = Array.isArray(data)
          ? (data as SponsoredAdItem[]).filter((ad) => {
              const start = (ad as any)?.start_date;
              const end = (ad as any)?.end_date;
              if (start && new Date(start) > now) return false;
              if (end && new Date(end) <= now) return false;
              return true;
            })
          : [];
        if (mounted) setActiveAds(list);
      } catch {
        // ads are optional
      }
    };
    void loadAds();
    return () => { mounted = false; };
  }, [i18n.language, userPlanType]);

  const handleSearch = () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (typeDebounceRef.current) clearTimeout(typeDebounceRef.current);
    loadListings(true);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterType('');
  };

  const handleDelete = (resource: Resource) => {
    setResourceToDelete(resource);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!resourceToDelete) return;
    setDeleteLoading(true);
    try {
      await resourceService.deleteResource(resourceToDelete.id);
      setListings((prev) => prev.filter((item) => item.id !== resourceToDelete.id));
      setDeleteConfirmOpen(false);
      setResourceToDelete(null);
    } catch (err: any) {
      setError(err.message || t('resources_failed_delete_resource'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleFeatured = async (listing: Resource, event?: React.MouseEvent) => {
    event?.stopPropagation();
    try {
      const next = !(listing as any).is_featured;
      const updated = await resourceService.setMarketplaceFeatured(listing.id, next);
      setListings((prev) => prev.map((item) => (item.id === listing.id ? { ...item, ...(updated as any), is_featured: next } : item)));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || t('marketplace_featured_update_failed'));
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'material':
        return 'primary';
      case 'equipment':
        return 'warning';
      case 'service':
        return 'success';
      default:
        return 'default';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'material': return <MaterialIcon />;
      case 'equipment': return <EquipmentIcon />;
      case 'service': return <ServiceIcon />;
      default: return <FileIcon />;
    }
  };

  const getListingStatusColor = (status?: string) => {
    switch (status) {
      case 'for_sale': return 'success';
      case 'not_for_sale':
      default: return 'default';
    }
  };

  const getListingStatusLabel = (status?: string) => {
    if (!status) return '';
    return t(`marketplace_status_${status}`) || status;
  };

  const getProviderId = (listing: Resource): string | undefined => {
    const providerUser = (listing.users || []).find((u: any) => String(u?.role || '').toLowerCase() === 'provider');
    return providerUser?.userId;
  };

  const getCurrentUserId = () => String((user as any)?.id || (user as any)?.userId || (user as any)?.user_id || '');
  const canBuyListing = (listing: Resource) => Boolean(
    getCurrentUserId() &&
    String(listing.creator_id) !== getCurrentUserId() &&
    Number(listing.available_count ?? 0) > 0
  );

  const handleBuyAvailableItem = async (listing: Resource, event?: React.MouseEvent) => {
    event?.stopPropagation();
    const buyerId = getCurrentUserId();
    if (!buyerId) {
      setError(t('marketplace_sign_in_to_buy', { defaultValue: 'Sign in to buy this item.' }));
      return;
    }
    if (!canBuyListing(listing) || buyingListingId) return;

    const price = Number(listing.listing_price ?? 0);
    const currency = listing.listing_currency || 'USD';
    const confirmed = window.confirm(t('marketplace_confirm_purchase', {
      defaultValue: 'Buy one item for {{price}} {{currency}}?',
      price: formatNumber(price),
      currency,
    }));
    if (!confirmed) return;

    setBuyingListingId(listing.id);
    setError('');
    try {
      await resourceService.actOnAvailableItem(listing.id, 0, 'sell', buyerId, 1, price);
      await loadListings(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || t('marketplace_purchase_failed', { defaultValue: 'Could not buy this item.' }));
    } finally {
      setBuyingListingId(null);
    }
  };

  const handleContactProvider = async (listing: Resource) => {
    const providerId = getProviderId(listing);
    if (!providerId) {
      alert('No provider found for this listing.');
      return;
    }

    if (user?.id && String(user.id) === String(providerId)) {
      alert('You cannot message yourself.');
      return;
    }

    setContactingProvider(true);
    try {
      const resourceTitle = (listing as any)?.title || (listing as any)?.name || 'this resource';
      const conversation = await messagingService.createProductInquiryConversation(providerId, listing.id, resourceTitle);
      navigate(`/messages/conversations/${conversation.id}`);
    } catch (err: any) {
      const serverMessage = err?.response?.data?.message;
      alert(serverMessage || err?.message || 'Failed to contact provider');
    } finally {
      setContactingProvider(false);
    }
  };

  const featuredListings = listings.filter((l: any) => Boolean((l as any).is_featured)).slice(0, 3);
  const inFeedAds = activeAds;

  const renderListingCard = (listing: Resource) => (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        cursor: 'pointer',
        transition: tokens.transitions.base,
        '&:hover': {
          boxShadow: tokens.shadows.md,
          transform: { xs: 'none', sm: 'translateY(-2px)' },
        },
      }}
      onClick={() => navigate(`/resources/${listing.id}`)}
    >
      {listing.cover_image_url && (
        <ResponsiveCoverImage
          src={normalizeAvatarUrl(listing.cover_image_url, listing.id) || ''}
          alt={listing.title || 'Listing cover'}
          widthPercent={80}
          fixedHeight={180}
        />
      )}
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
              {listing.title || t('resources_untitled')}
            </Typography>
          </Box>
        </Box>
      </CardContent>
      <CardActions sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1, sm: 1.5 }, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover', justifyContent: 'space-between' }}>
        <Tooltip title={listing.type}>
          <Avatar sx={{ width: 28, height: 28, fontSize: '0.875rem', bgcolor: 'primary.main' }}>
            {getTypeIcon(listing.type)}
          </Avatar>
        </Tooltip>
        {listing.listing_price != null && Number(listing.listing_price) > 0 && (
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            {`${formatNumber(Number(listing.listing_price))} ${listing.listing_currency || 'USD'}`}
          </Typography>
        )}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {isAdmin && (
            <Tooltip title={(listing as any).is_featured ? (t('marketplace_featured_remove') || 'Remove featured') : (t('marketplace_featured_add') || 'Mark as featured')}>
              <IconButton
                size="small"
                color={(listing as any).is_featured ? 'warning' : 'default'}
                onClick={(e) => handleToggleFeatured(listing, e)}
                aria-label={(listing as any).is_featured ? (t('marketplace_featured_remove') || 'Remove featured') : (t('marketplace_featured_add') || 'Mark as featured')}
              >
                {(listing as any).is_featured ? <StarRoundedIcon fontSize="small" /> : <StarOutlineRoundedIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
          {canBuyListing(listing) && (
            <Button
              size="small"
              variant="contained"
              startIcon={<BuyIcon />}
              onClick={(event) => handleBuyAvailableItem(listing, event)}
              disabled={buyingListingId !== null}
            >
              {buyingListingId === listing.id ? t('loading') || 'Buying…' : t('marketplace_buy') || 'Buy'}
            </Button>
          )}
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleContactProvider(listing);
            }}
            disabled={contactingProvider}
            aria-label={t('marketplace_contact_provider') || 'Contact Provider'}
          >
            <ChatIcon fontSize="small" />
          </IconButton>
        </Box>
      </CardActions>
    </Card>
  );

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: { xs: 2, sm: 3 }, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 } }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {t('marketplace_title') || 'Marketplace'}
          </Typography>
          <ToggleButtonGroup
            value={contentScope}
            exclusive
            onChange={(_e, newScope) => setContentScope(newScope as 'all' | 'mine')}
            size="small"
            aria-label={t('content_scope') || 'Content scope'}
          >
            <ToggleButton value="all" aria-label={t('content_scope_all') || 'All contents'}>
              <PublicIcon sx={{ fontSize: 18, mr: 0.5 }} />
              {t('content_scope_all') || 'All'}
            </ToggleButton>
            <ToggleButton value="mine" aria-label={t('content_scope_mine') || 'My contents'}>
              <PersonIcon sx={{ fontSize: 18, mr: 0.5 }} />
              {t('content_scope_mine') || 'My contents'}
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
      </Box>

      <Paper sx={{ p: { xs: 1.5, sm: 2 }, mb: { xs: 2, sm: 3 } }} elevation={0} variant="outlined">
        <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            size="small"
            label={t('marketplace_search_placeholder') || 'ManageSearchRounded marketplace...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            InputLabelProps={{ shrink: true }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ManageSearchRoundedIcon sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 200 } }}
          />
          <FormControl sx={{ minWidth: { xs: '100%', sm: 150 } }} size="small">
            <InputLabel>{t('resources_type')}</InputLabel>
            <Select value={filterType} label={t('resources_type')} onChange={(e) => setFilterType(e.target.value)}>
              <MenuItem value="">{t('resources_all_types')}</MenuItem>
              <MenuItem value="material">{t('resources_material') || 'Material'}</MenuItem>
              <MenuItem value="equipment">{t('resources_equipment') || 'Equipment'}</MenuItem>
              <MenuItem value="service">{t('resources_service') || 'Service'}</MenuItem>
            </Select>
          </FormControl>
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <IconButton
              size="small"
              onClick={() => setViewMode('list')}
              color={viewMode === 'list' ? 'primary' : 'default'}
              aria-label={t('list_view') || 'List view'}
            >
              <ViewListIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              onClick={() => setViewMode('grid')}
              color={viewMode === 'grid' ? 'primary' : 'default'}
              aria-label={t('grid_view') || 'Grid view'}
            >
              <ViewModuleIcon fontSize="small" />
            </IconButton>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, width: { xs: '100%', sm: 'auto' } }}>
            {(searchQuery || filterType) && (
              <Button variant="text" startIcon={<CloseRoundedIcon />} onClick={handleClearFilters} size="small" sx={{ color: 'text.secondary', flexGrow: { xs: 1, sm: 0 } }}>
                {t('common_clear') || 'CloseRounded'}
              </Button>
            )}
          </Box>
        </Box>
      </Paper>

      {featuredListings.length > 0 && contentScope === 'all' && (
        <Box sx={{ mb: { xs: 2, sm: 3 } }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            {t('ad_featured_section')}
          </Typography>
          <Grid container spacing={3}>
            {featuredListings.map((listing) => (
              <Grid item xs={12} sm={6} md={4} key={`featured-${listing.id}`}>
                {renderListingCard(listing)}
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {isLoading && listings.length === 0 ? (
        <Box sx={{ py: { xs: 4, sm: 6 } }}>
          <Grid container spacing={3}>
            {Array.from(new Array(6)).map((_, idx) => (
              <Grid item xs={12} sm={6} md={4} key={idx}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ height: 140, bgcolor: 'action.hover' }} />
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                      <Box sx={{ flexGrow: 1 }}>
                        <Box sx={{ width: '70%', height: 20, borderRadius: 1, bgcolor: 'action.hover', mb: 1 }} />
                        <Box sx={{ width: '50%', height: 16, borderRadius: 1, bgcolor: 'action.hover' }} />
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                      <Box sx={{ width: 64, height: 24, borderRadius: 1, bgcolor: 'action.hover' }} />
                      <Box sx={{ width: 80, height: 24, borderRadius: 1, bgcolor: 'action.hover' }} />
                    </Box>
                  </CardContent>
                  <Box sx={{ height: 48, bgcolor: 'action.hover' }} />
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      ) : listings.length === 0 ? (
        <Paper sx={{ p: { xs: 3, sm: 4, md: 6 }, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
          <ManageSearchRoundedIcon sx={{ fontSize: { xs: 48, sm: 64 }, mb: 2, opacity: 0.3, color: 'text.disabled' }} />
          <Typography variant="h6" sx={{ mb: 1, fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
            {t('marketplace_no_listings') || 'No marketplace listings found'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3, px: { xs: 2, sm: 0 } }}>
            {searchQuery || filterType
              ? t('marketplace_no_filtered_listings') || 'Try adjusting your filters to find what you are looking for.'
              : t('marketplace_no_listings_description') || 'There are no resources for sale available right now.'}
          </Typography>
        </Paper>
      ) : viewMode === 'list' ? (
        isMobile ? (
          <Box sx={{ mb: { xs: 2, sm: 3 } }}>
            {listings.flatMap((listing, index) => {
              const card = (
              <Card
                key={listing.id}
                sx={{
                  mb: 1.5,
                  cursor: 'pointer',
                  transition: tokens.transitions.base,
                  '&:hover': { boxShadow: tokens.shadows.sm },
                }}
                onClick={() => navigate(`/resources/${listing.id}`)}
              >
                <CardContent sx={{ pb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1 }}>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
                        {listing.title || t('resources_untitled')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {listing.description || ''}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleContactProvider(listing);
                        }}
                        disabled={contactingProvider}
                        aria-label={t('marketplace_contact_provider') || 'Contact Provider'}
                      >
                        <ChatIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1, alignItems: 'center' }}>
                    <Chip label={listing.type} size="small" color={getTypeColor(listing.type) as any} variant="outlined" />
                    <Chip label={getListingStatusLabel(listing.listing_status)} size="small" color={getListingStatusColor(listing.listing_status) as any} variant="outlined" />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {listing.created_at ? safeFormatDistanceToNow(listing.created_at, { addSuffix: true } as any) : '-'}
                  </Typography>
                </CardContent>
                {canBuyListing(listing) && (
                  <CardActions sx={{ pt: 0 }}>
                    <Button
                      fullWidth
                      size="small"
                      variant="contained"
                      startIcon={<BuyIcon />}
                      onClick={(event) => handleBuyAvailableItem(listing, event)}
                      disabled={buyingListingId !== null}
                    >
                      {buyingListingId === listing.id ? t('loading') || 'Buying…' : t('marketplace_buy') || 'Buy'}
                    </Button>
                  </CardActions>
                )}
              </Card>
              );
              const items = [card];
              const shouldInsertAd = inFeedAds.length > 0 && (index === 2 || (index > 2 && (index - 2) % 6 === 0));
              if (shouldInsertAd) {
                const ad = inFeedAds[Math.floor((index + 1) / 3) % inFeedAds.length];
                items.push(
                  <Box key={`infeed-ad-mobile-${String(ad.id ?? index)}-${index}`} sx={{ mb: 1.5 }}>
                    <SponsoredAdCard ad={ad} placement="marketplace_infeed_mobile" variant="infeed" />
                  </Box>
                );
              }
              return items;
            })}
          </Box>
        ) : (
          <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ mb: { xs: 2, sm: 3 }, overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell sx={{ fontWeight: 700 }}>{t('resources_title')}</TableCell>
                  <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('resources_type')}</TableCell>
                  <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('marketplace_field_status') || 'Status'}</TableCell>
                  <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('marketplace_price_label') || 'Price'}</TableCell>
                  <TableCell sx={{ fontWeight: 700, minWidth: 80 }}>{t('actions')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {listings.map((listing) => (
                  <TableRow
                    key={listing.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/resources/${listing.id}`)}
                  >
                    <TableCell>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }} noWrap>
                          {listing.title || t('resources_untitled')}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {listing.description || ''}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={t(`resource_type_${listing.type}`) || listing.type} size="small" color={getTypeColor(listing.type) as any} variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip label={getListingStatusLabel(listing.listing_status)} size="small" color={getListingStatusColor(listing.listing_status) as any} variant="outlined" />
                    </TableCell>
                    <TableCell>
                    {listing.listing_price != null && Number(listing.listing_price) > 0 && (
                      <Typography variant="body2">
                        {`${formatNumber(Number(listing.listing_price))} ${listing.listing_currency || 'USD'}`}
                      </Typography>
                    )}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {isAdmin && (
                          <Tooltip title={(listing as any).is_featured ? (t('marketplace_featured_remove') || 'Remove featured') : (t('marketplace_featured_add') || 'Mark as featured')}>
                            <IconButton
                              size="small"
                              color={(listing as any).is_featured ? 'warning' : 'default'}
                              onClick={(e) => handleToggleFeatured(listing, e)}
                              aria-label={(listing as any).is_featured ? (t('marketplace_featured_remove') || 'Remove featured') : (t('marketplace_featured_add') || 'Mark as featured')}
                            >
                              {(listing as any).is_featured ? <StarRoundedIcon fontSize="small" /> : <StarOutlineRoundedIcon fontSize="small" />}
                            </IconButton>
                          </Tooltip>
                        )}
                        {canBuyListing(listing) && (
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<BuyIcon />}
                            onClick={(event) => handleBuyAvailableItem(listing, event)}
                            disabled={buyingListingId !== null}
                          >
                            {buyingListingId === listing.id ? t('loading') || 'Buying…' : t('marketplace_buy') || 'Buy'}
                          </Button>
                        )}
                        <IconButton
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleContactProvider(listing);
                          }}
                          disabled={contactingProvider}
                          aria-label={t('marketplace_contact_provider') || 'Contact Provider'}
                        >
                          <ChatIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(listing);
                          }}
                          aria-label={t('common_delete') || 'DeleteRounded'}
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
        <Grid container spacing={3} sx={{ mb: { xs: 2, sm: 3 } }}>
          {listings.flatMap((listing, index) => {
            const items = [
              <Grid item xs={12} sm={6} md={4} key={listing.id}>
                {renderListingCard(listing)}
              </Grid>,
            ];
            const shouldInsertAd = inFeedAds.length > 0 && (index === 2 || (index > 2 && (index - 2) % 6 === 0));
            if (shouldInsertAd) {
              const ad = inFeedAds[Math.floor((index + 1) / 3) % inFeedAds.length];
              items.push(
                <Grid item xs={12} sm={6} md={4} key={`infeed-ad-${String(ad.id ?? index)}-${index}`}>
                  <SponsoredAdCard ad={ad} placement="marketplace_infeed" variant="infeed" />
                </Grid>
              );
            }
            return items;
          })}
        </Grid>
      )}
      {hasMore && listings.length > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 2, sm: 3 }, mb: 2 }}>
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
        entityName={resourceToDelete?.name || resourceToDelete?.title}
      />
    </Container>
  );
};

export default Marketplace;
