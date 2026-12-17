import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link, useSearchParams, useLocation } from 'react-router-dom';
import { Box, Container, Typography, Card, CardContent, Chip, IconButton, CircularProgress, Alert, Button, Tabs, Tab, TextField, Dialog, DialogTitle, DialogContent, DialogActions, MenuItem, FormControl, InputLabel, Select, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Stack, useMediaQuery, Grid, Accordion, AccordionSummary, AccordionDetails } from '@mui/material';
import { AddRounded as AddRoundedIcon, DeleteRounded as DeleteRoundedIcon, Favorite as LikeIcon, FavoriteBorder as LikeBorderIcon, Comment as CommentIcon, Public as PublicIcon, Lock as LockIcon, Block as RejectedIcon, Check as CheckIcon, CloseRounded as CloseRoundedIcon, Cancel as CancelIcon, DynamicFeedRounded as PostIcon, WorkspacesRounded as WorkspacesRoundedIcon, Storefront as StorefrontIcon, EditRounded as EditRoundedIcon, ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { formatNumber } from '@/utils/number';
import resourceService from '../services/resource.service';
import documentService from '../../../features/documents/services/document.service';
import { messagingService } from '@/features/messaging/services/messaging.service';
import { Resource, ResourceUser, ResourceDocument, ResourceTransaction } from '../types/resource.types';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import EntityComments from '../../../components/common/EntityComments';
import ViewCount from '../../../components/common/ViewCount';
import DocumentsTable, { DocumentRow } from '../../../components/common/DocumentsTable';
import ContentAccessTab, { ContentAssignment } from '../../shared/components/ContentAccessTab';
import UserAvatar from '../../../components/common/UserAvatar';
import { apiFetch, normalizeAvatarUrl } from '../../../utils/api';
import { getStoredUser, getStoredAuthToken } from '../../../features/projects/utils/authStorage';
import { useAuth } from '../../../features/auth/context/AuthContext';
import projectService from '../../../features/projects/services/project.service';
import { getProjectDisplayName } from '../../../features/projects/utils/projectName';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { useRTL } from '../../../contexts/RTLContext';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import { DetailEditActions } from '../../../components/common/detailEditForm';
import { detailEditCoverBoxSx, detailEditFieldSx, detailEditHeadingSx, detailEditSectionSx, detailEditTextareaSx, detailEditTriggerButtonSx } from '../../../components/common/detailEditStyles';
import { toDisplayDate } from '@/utils/date';
import CreatePost from '../../../features/posts/components/CreatePost';
import { isForbiddenRole } from '@a1/role-rules';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div role="tabpanel" hidden={value !== index} id={`resource-tabpanel-${index}`} aria-labelledby={`resource-tab-${index}`} {...other}>
       {value === index && <Box sx={{ py: { xs: 1, sm: 1.5 }, px: { xs: 0.5, sm: 1 } }}>{children}</Box>}
    </div>
  );
}

const ResourceDetails: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
   const { isRTL } = useRTL();
   const isMobile = useMediaQuery((theme: any) => theme.breakpoints.down('sm'));
   const [resource, setResource] = useState<Resource | null>(null);
  const [team, setTeam] = useState<ResourceUser[]>([]);
  const [transactions, setTransactions] = useState<ResourceTransaction[]>([]);
  const [tabValue, setTabValue] = useState<number>(() => {
    const stored = sessionStorage.getItem('resource-details-tab');
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed)) return parsed;
    }
    const tab = searchParams.get('tab');
    if (tab === 'team') return 2;
    if (tab === 'marketplace') return 3;
    if (tab === 'media') return 1;
    return 0;
  });
  const [marketplaceTabOpened] = useState(false);
    const [, setContactingProvider] = useState(false);
    const [pendingOpenAddMember, setPendingOpenAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [projectDisplayName, setProjectDisplayName] = useState<string>('');
  const [, setProjectLoading] = useState(false);
  const [activityDisplayName, setActivityDisplayName] = useState<string>('');
  const [, setActivityLoading] = useState(false);

  const currentUserId = (() => {
    try {
      const u = user || getStoredUser();
      const rec = u as unknown as Record<string, unknown> | undefined;
      return String(rec?.id || rec?.userId || rec?.user_id || rec?.uuid || rec?.sub || '');
    } catch {
      return '';
    }
  })();

  const canManageResourceUsers = (() => {
    try {
      const currentUser = user || getStoredUser();
      if (!currentUser || !resource) return false;
      const role = String(currentUser?.role || '').toLowerCase();
      if (role === 'admin' || role === 'superadmin') return true;
      const creatorEmail = String(resource?.creator_email || resource?.creatorEmail || '').trim().toLowerCase();
      const creatorId = String(resource?.creator_id || resource?.created_by || resource?.creatorId || resource?.createdBy || '');
      const userId = String((currentUser as unknown as Record<string, unknown> | undefined)?.id || (currentUser as unknown as Record<string, unknown> | undefined)?.userId || (currentUser as unknown as Record<string, unknown> | undefined)?.user_id || (currentUser as unknown as Record<string, unknown> | undefined)?.uuid || (currentUser as unknown as Record<string, unknown> | undefined)?.sub || '');
      const userEmail = String(currentUser?.email || '').trim().toLowerCase();
      if (creatorEmail && userEmail && creatorEmail === userEmail) return true;
      if (creatorId && userId && creatorId.toLowerCase() === userId.toLowerCase()) return true;
      let resourceUsers = resource?.users;
      if (typeof resourceUsers === 'string') {
        try { resourceUsers = JSON.parse(resourceUsers); } catch { resourceUsers = []; }
      }
      const isProvider = Array.isArray(resourceUsers) && resourceUsers.some((member) => {
        const memberId = String(member?.userId || member?.user_id || member?.id || '').toLowerCase();
        const memberEmail = String(member?.email || '').toLowerCase();
        return String(member?.role || '').toLowerCase() === 'provider' &&
          ((userId && memberId === userId.toLowerCase()) || (userEmail && memberEmail === userEmail));
      });
      if (isProvider) return true;
      const aclEditors = Array.isArray(resource?.acl?.edit) ? resource.acl.edit : [];
      if (aclEditors.some((entry: string) => String(entry) === userId || String(entry).toLowerCase() === userEmail)) return true;
      return false;
    } catch {
      return false;
    }
  })();

  const getProviderId = (listing: Resource): string | undefined => {
    const providerUser = (listing.users || []).find((u: any) => String(u?.role || '').toLowerCase() === 'provider');
    return providerUser?.userId;
  };

  const normalizeAcl = (acl: Record<string, string[]> | undefined): { view: string[]; edit: string[]; delete: string[] } => ({
    view: Array.isArray(acl?.view) ? acl.view : [],
    edit: Array.isArray(acl?.edit) ? acl.edit : [],
    delete: Array.isArray(acl?.delete) ? acl.delete : [],
  });

  const _handleContactProvider = async (listing: Resource) => {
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

  const getLocalizedDescription = (resource: Resource | null): string => {
    if (!resource) return '';
    const lang = i18n.language || 'en';
    if (lang === 'fa') {
      return resource.description_fa || resource.description || '';
    }
    return resource.description || resource.description_fa || '';
  };

  const generateResourceStatement = (resource: Resource | null): string => {
    if (!resource) return '';
    const resourceName = resource.resourcename || resource.name || resource.title || '';
    const resourceType = resource.type || '';
    const isDeliverable = resource.metadata?.isDeliverable === true;
    const hasProject = !!(resource.project_id && projectDisplayName);
    const hasActivity = !!(resource.activity_id && activityDisplayName);

    if (!resourceName && !resourceType) return '';

    const vars = {
      name: resourceName,
      type: resourceType,
      activity: activityDisplayName,
      project: projectDisplayName,
    };

    if (isDeliverable) {
      if (hasProject && hasActivity) {
        return t('resource_statement_deliverable_project_activity', vars);
      }
      if (hasActivity) {
        return t('resource_statement_deliverable_activity', vars);
      }
      if (hasProject) {
        return t('resource_statement_deliverable_project', vars);
      }
      return t('resource_statement_deliverable_only', vars);
    }

    if (hasProject && hasActivity) {
      return t('resource_statement_regular_project_activity', vars);
    }
    if (hasActivity) {
      return t('resource_statement_regular_activity', vars);
    }
    if (hasProject) {
      return t('resource_statement_regular_project', vars);
    }
    return t('resource_statement_regular_only', vars);
  };

  const renderResourceStatement = (resource: Resource | null): React.ReactNode => {
    if (!resource || !generateResourceStatement(resource)) return null;
    const resourceName = resource.resourcename || resource.name || resource.title || '';
    const resourceType = resource.type || '';
    const isDeliverable = resource.metadata?.isDeliverable === true;
    const hasProject = !!(resource.project_id && projectDisplayName);
    const hasActivity = !!(resource.activity_id && activityDisplayName);


    const parts: React.ReactNode[] = [];
    const push = (node: React.ReactNode) => parts.push(node);

    if (isDeliverable) {
      if (hasProject && hasActivity) {
        push(<>{t('resource_statement_deliverable_project_activity_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_deliverable_project_activity_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_deliverable_project_activity_mid2', { default: '" ???? ??? ?? ?????? "' })}<Link to={`/activities/${resource.activity_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{activityDisplayName}</Link>{t('resource_statement_deliverable_project_activity_suffix', { default: '" ???? ??? ?? ????? "' })}<Link to={`/projects/${resource.project_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{projectDisplayName}</Link>{t('resource_statement_deliverable_project_activity_end', { default: '"' })}</>);
      } else if (hasActivity) {
        push(<>{t('resource_statement_deliverable_activity_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_deliverable_activity_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_deliverable_activity_mid2', { default: '" ???? ??? ?? ?????? "' })}<Link to={`/activities/${resource.activity_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{activityDisplayName}</Link>{t('resource_statement_deliverable_activity_end', { default: '"' })}</>);
      } else if (hasProject) {
        push(<>{t('resource_statement_deliverable_project_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_deliverable_project_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_deliverable_project_suffix', { default: '" ???? ??? ?? ????? "' })}<Link to={`/projects/${resource.project_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{projectDisplayName}</Link>{t('resource_statement_deliverable_project_end', { default: '"' })}</>);
      } else {
        push(<>{t('resource_statement_deliverable_only_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_deliverable_only_mid', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_deliverable_only_end', { default: '"' })}</>);
      }
    } else {
      if (hasProject && hasActivity) {
        push(<>{t('resource_statement_regular_project_activity_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_regular_project_activity_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_regular_project_activity_mid2', { default: '" ??????? ??? ?? ?????? "' })}<Link to={`/activities/${resource.activity_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{activityDisplayName}</Link>{t('resource_statement_regular_project_activity_suffix', { default: '" ????? ??? ?? ????? "' })}<Link to={`/projects/${resource.project_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{projectDisplayName}</Link>{t('resource_statement_regular_project_activity_end', { default: '"' })}</>);
      } else if (hasActivity) {
        push(<>{t('resource_statement_regular_activity_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_regular_activity_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_regular_activity_mid2', { default: '" ??????? ??? ?? ?????? "' })}<Link to={`/activities/${resource.activity_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{activityDisplayName}</Link>{t('resource_statement_regular_activity_end', { default: '"' })}</>);
      } else if (hasProject) {
        push(<>{t('resource_statement_regular_project_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_regular_project_mid1', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_regular_project_suffix', { default: '" ????? ??? ?? ????? "' })}<Link to={`/projects/${resource.project_id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{projectDisplayName}</Link>{t('resource_statement_regular_project_end', { default: '"' })}</>);
      } else {
        push(<>{t('resource_statement_regular_only_prefix', { default: '???? "' })}<Link to={`/resources/${resource.id}`} style={{textDecoration:"underline",cursor:"pointer",color:"inherit"}}>{resourceName}</Link>{t('resource_statement_regular_only_mid', { default: '" ?? ??? "' })}<span>{resourceType}</span>{t('resource_statement_regular_only_end', { default: '"' })}</>);
      }
    }
    return parts[0] ?? null;
  };

  // User management state
  const [showAddUserDialog, setShowAddUserDialog] = useState(false);
  const [newUserRole, setNewUserRole] = useState('');
  const [newUserCustomRole, setNewUserCustomRole] = useState('');
  const [selectedUserForAdd, setSelectedUserForAdd] = useState<{ id?: string; username?: string; email?: string; name?: string } | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name: string } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Team member editing states
  const [editingRoleMemberId, setEditingRoleMemberId] = useState<string | null>(null);
  const [editingRoleValue, setEditingRoleValue] = useState('');
  const [, setEditingOtherRoleDraft] = useState('');
  const [editingRoleInput, setEditingRoleInput] = useState('');
  const editingOtherRef = useRef(false);
  const trackedResourceIdRef = useRef<string | null>(null);
  const currentLoadIdRef = useRef<string | null>(null);
  const [availableActionTarget, setAvailableActionTarget] = useState<{ index: number; action: 'sell' | 'reserve' } | null>(null);
  const [availableActionBuyerId, setAvailableActionBuyerId] = useState('');
  const [allUsers, setAllUsers] = useState<{ id: string; name?: string; username?: string; email?: string }[]>([]);
  const userLookup = useMemo(() => {
    const map = new Map<string, { id: string; name?: string; username?: string; email?: string }>();
    (allUsers || []).forEach((u) => {
      if (u?.id) map.set(String(u.id), u);
    });
    return map;
  }, [allUsers]);

  const getMemberDisplayName = (member: ResourceUser): string => {
    if (!member) return t('no_role');
    const uid = String(member.userId || '');
    const user = userLookup.get(uid);
    if (user) return getUserDisplayName(user, uid);
    const byUsername = (allUsers || []).find((u) => u.username && u.username.toLowerCase() === String(member.username || '').toLowerCase());
    if (byUsername) return getUserDisplayName(byUsername, uid);
    const byEmail = (allUsers || []).find((u) => u.email && u.email.toLowerCase() === String(member.email || '').toLowerCase());
    if (byEmail) return getUserDisplayName(byEmail, uid);
    return member.username || member.email || uid || t('no_role');
  };

  const getResourceRoles = (type?: string) => {
    const common = [
      { value: 'provider', label: t('resource_provider') },
      { value: 'producer', label: t('team_role_producer') },
      { value: 'editor', label: t('team_role_contributor') },
      { value: 'viewer', label: t('team_role_viewer') },
    ];
    switch (type) {
      case 'material':
        return [
          ...common,
          { value: 'supplier', label: t('supplier') },
          { value: 'other', label: t('other') },
        ];
      case 'equipment':
        return [
          ...common,
          { value: 'operator', label: t('operator') },
          { value: 'maintainer', label: t('maintainer') },
          { value: 'other', label: t('other') },
        ];
      case 'service':
        return [
          ...common,
          { value: 'coordinator', label: t('activity_coordinator') },
          { value: 'consumer', label: t('consumer') },
          { value: 'other', label: t('other') },
        ];
      default:
        return [
          ...common,
          { value: 'other', label: t('other') },
        ];
    }
  };

  const getResourceRoleLabel = (role: string, type?: string): string => {
    const roles = getResourceRoles(type);
    const found = roles.find((r) => r.value === role);
    return found?.label || role;
  };

  const maskingIconMap: Record<string, React.ElementType> = {
    public: PublicIcon,
    private: LockIcon,
    rejected: RejectedIcon,
  };
  const maskingColorMap: Record<
    string,
    'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'
  > = { public: 'success', private: 'info', rejected: 'error' };
  const roleColorMap: Record<
    string,
    'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'
  > = { provider: 'success' };

  const listingStatusColorMap: Record<string, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
    for_sale: 'success',
    not_for_sale: 'default',
  };

  // File upload state
  const [showUploadDocsDialog, setShowUploadDocsDialog] = useState(false);
  const [showUploadImagesDialog, setShowUploadImagesDialog] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentTitleError, setDocumentTitleError] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [documentVisibility, setDocumentVisibility] = useState('public');
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);

  // Interactions state
  const [showComments, setShowComments] = useState(false);
  const [savingListing, setSavingListing] = useState(false);
  const [editingListing, setEditingListing] = useState(false);
  const [editListingPrice, setEditListingPrice] = useState<number | null>(null);
  const [editListingCurrency, setEditListingCurrency] = useState<string>('USD');
  const [editListingStatus, setEditListingStatus] = useState<string>('for_sale');
  const [editListingNotes, setEditListingNotes] = useState<string>('');
  const [editOfferedCount, setEditOfferedCount] = useState<number>(1);
  const [editAvailableCount, setEditAvailableCount] = useState<number>(1);
  const [editingAvailableCount, setEditingAvailableCount] = useState(false);
  const [availableCountDraft, setAvailableCountDraft] = useState('');
  const [savingAvailableCount, setSavingAvailableCount] = useState(false);
  const [availableActionQuantity, setAvailableActionQuantity] = useState<string>('1');
  const [availableActionAmount, setAvailableActionAmount] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [, setShowDescription] = useState(false);
  const [editType, setEditType] = useState<string>('');
  const showCustomType = !['material', 'equipment', 'service'].includes(editType);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [originalCoverUrl, setOriginalCoverUrl] = useState<string>('');
  const [savingResource, setSavingResource] = useState(false);
  const [editProjectId, setEditProjectId] = useState<string>('');
  const [projectSearch, setProjectSearch] = useState<string>('');
  const [projects, setProjects] = useState<{ id: string; projectname?: string; name?: string }[]>([]);

  // Marketplace edit state
  const [editingSoldItem, setEditingSoldItem] = useState<string | null>(null);
  const [editingSoldCell, setEditingSoldCell] = useState<'sold' | 'reserved' | 'notes' | null>(null);
  const [, setEditingAvailableItem] = useState<number | null>(null);
  const [soldItemEdits, setSoldItemEdits] = useState<Record<string, { price?: number | null; quantity?: number; soldQuantity?: number; reservedQuantity?: number; currency?: string; notes?: string; status?: 'completed' | 'reserved' }>>({});
  const [availableItemEdits, setAvailableItemEdits] = useState<Record<number, { notes?: string }>>({});
  const [savingSoldItem, setSavingSoldItem] = useState<string | null>(null);
  const [savingAvailableItem, setSavingAvailableItem] = useState<number | null>(null);

    // Album state
  const [albumFiles, setAlbumFiles] = useState<File[]>([]);
  const [albumPreviews, setAlbumPreviews] = useState<string[]>([]);
  const [savingAlbum, setSavingAlbum] = useState(false);

  // CreatePost states
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [checkingPosts, setCheckingPosts] = useState(false);

  const isVideoSrc = (src: string) => {
    const ext = src.split('.').pop()?.toLowerCase().split('?')[0];
    return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'mkv', 'm4v'].includes(ext || '');
  };
  const toMediaSrc = (url: string) => {
    if (!url) return url;
    if (/^https?:\/\//i.test(url)) return url;
    try {
      const parsed = new URL(url, window.location.origin);
      return parsed.pathname + parsed.search;
    } catch {
      return url;
    }
  };

  const loadResource = useCallback(async (resourceId: string) => {
    setIsLoading(true);
    try {
      const data = await resourceService.getResource(resourceId);
      setResource(data?.resource || data);
      setTeam(data?.users || data?.team || []);
      setEditTitle(data?.resource?.resourcename || data?.resource?.name || data?.resource?.title || data?.resourcename || data?.name || data?.title || '');
      setEditDescription(getLocalizedDescription(data?.resource || data) || '');
      setEditType(data?.resource?.type || data?.type || '');
      
      if (trackedResourceIdRef.current !== resourceId) {
        trackedResourceIdRef.current = resourceId;
        try {
          const viewResp = await apiFetch(`/api/v1/resources/${resourceId}/view`, { method: 'POST' });
          if (viewResp.ok) {
            const viewData = await viewResp.json().catch(() => ({}));
            if (typeof viewData.views === 'number') {
              setResource((prev) => prev ? { ...prev, views: viewData.views } : prev);
            }
          }
        } catch { /* View tracking is optional and should not block the resource page. */ }
      }
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setError(t('resourceNotFound'));
      } else {
        setError(err instanceof Error ? err.message : t('resources_failed_load_resource'));
      }
    } finally {
      setIsLoading(false);
    }
  }, [t]);

   useEffect(() => {
     if (id) {
       loadResource(id);
     }
   }, [id, loadResource]);

    useEffect(() => {
      const tab = searchParams.get('tab');
      if (tab === 'team') {
        setTabValue(2);
      } else if (tab === 'marketplace' && (canManageResourceUsers || resource?.listing_status === 'for_sale' || marketplaceTabOpened)) {
        setTabValue(3);
      } else if (tab === 'media') {
        setTabValue(1);
      }
      const openAddMember = searchParams.get('openAddMember');
      if (openAddMember === 'true') {
        setPendingOpenAddMember(true);
      }
    }, [searchParams, canManageResourceUsers, resource?.listing_status, marketplaceTabOpened]);
    useEffect(() => {
      sessionStorage.setItem('resource-details-tab', String(tabValue));
    }, [tabValue]);
    useEffect(() => {
      if (pendingOpenAddMember && !isLoading && tabValue === 2) {
       setShowAddUserDialog(true);
       setPendingOpenAddMember(false);
     }
   }, [pendingOpenAddMember, isLoading, tabValue]);

useEffect(() => {
       const showMarketplaceTab = canManageResourceUsers || resource?.listing_status === 'for_sale' || marketplaceTabOpened;
       const maxTab = showMarketplaceTab
         ? canManageResourceUsers
           ? 4
           : 3
         : canManageResourceUsers
           ? 3
           : 2;
       if (tabValue > maxTab) {
         setTabValue(maxTab);
       }
     }, [resource?.listing_status, canManageResourceUsers, marketplaceTabOpened, tabValue]);

  useEffect(() => {
    const fetchProjectName = async () => {
      if (!resource?.project_id) {
        setProjectDisplayName('');
        return;
      }
      setProjectLoading(true);
      try {
        const project = await projectService.getProject(resource.project_id);
        setProjectDisplayName(getProjectDisplayName(project) || '');
      } catch {
        setProjectDisplayName('');
      } finally {
        setProjectLoading(false);
      }
    };
    fetchProjectName();
  }, [resource?.project_id]);

  useEffect(() => {
    const fetchActivityName = async () => {
      if (!resource?.activity_id) {
        setActivityDisplayName('');
        return;
      }
      setActivityLoading(true);
      try {
        const response = await fetch(`/api/v1/activities/${resource.activity_id}`);
        if (response.ok) {
          const data = await response.json();
          setActivityDisplayName(data?.title || data?.activity?.title || '');
        }
      } catch {
        setActivityDisplayName('');
      } finally {
        setActivityLoading(false);
      }
    };
    fetchActivityName();
  }, [resource?.activity_id]);

   useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch('/users/public');
        if (response.ok) {
          const payload = await response.json();
          const users = Array.isArray(payload)
            ? payload
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
          setAllUsers(users);
        }
      } catch (error) {
        console.error('Failed to fetch users:', error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  const loadTransactions = useCallback(async () => {
    if (!id) return;
    currentLoadIdRef.current = id;
    const loadId = id;
    try {
      const data = await resourceService.getTransactions(id, { limit: 1000 });
      if (currentLoadIdRef.current !== loadId) return;
      const loadedTransactions = Array.isArray(data) ? data : [];
      setTransactions(loadedTransactions);
    } catch (err) {
      if (currentLoadIdRef.current !== loadId) return;
      console.error('Failed to load transactions:', err);
    }
  }, [id]);

  useEffect(() => {
    setTransactions([]);
  }, [id]);

  useEffect(() => {
    if (tabValue === 3) {
      loadTransactions();
    }
  }, [tabValue, loadTransactions, id]);

  const _handleAlbumFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    setAlbumFiles(fileArray);
    setAlbumPreviews(fileArray.map((file) => URL.createObjectURL(file)));
  };

  const handleAddAlbumImage = async () => {
    if (!albumFiles.length || !id) return;
    setSavingAlbum(true);
    setError('');
    try {
      const uploadedUrls = await Promise.all(
        albumFiles.map((file) => {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('resource_id', id);
          return apiFetch(`/api/v1/resources/${id}/media`, { method: 'POST', body: fd }).then(
            async (upRes) => {
              if (!upRes.ok) throw new Error(`Upload failed for ${file.name}: ${upRes.statusText}`);
              const upData = await upRes.json();
              const uploadedUrl = upData.file_url;
              if (!uploadedUrl) throw new Error(`Failed to upload ${file.name}`);
              return uploadedUrl;
            }
          );
        })
      );
      for (const url of uploadedUrls) {
        await resourceService.addAlbumImage(id, url);
      }
      const updated = await resourceService.getResource(id);
      if (updated?.image_album && updated.image_album.length) {
        setResource(updated);
      } else if (resource) {
        setResource((prev) =>
          prev ? { ...prev, image_album: [...(prev.image_album || []), ...uploadedUrls] } : prev
        );
      }
      setAlbumFiles([]);
      setAlbumPreviews([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add images to album');
    } finally {
      setSavingAlbum(false);
    }
  };

  const handleRemoveAlbumImage = async (src: string) => {
    if (!id) return;
    setError('');
    const currentAlbum = resource?.image_album || [];
    const newAlbum = currentAlbum.filter((url: string) => url !== src);
    const prevAlbum = currentAlbum;
    setResource((prev) => {
      if (!prev) return prev;
      return { ...prev, image_album: newAlbum };
    });
    try {
      await resourceService.removeAlbumImage(id, src);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove image from album');
      setResource((prev) => {
        if (!prev) return prev;
        return { ...prev, image_album: prevAlbum };
      });
    }
  };

  const canEditResource = (() => {
    try {
      const token = getStoredAuthToken();
      if (!token || !resource) return false;
      const userRaw = getStoredUser();
      if (!userRaw) return false;
      const user = userRaw;
      const role = String(user?.role || '').toLowerCase();
      if (role === 'admin') return true;
      const creatorEmail = String(resource?.creator_email || '').toLowerCase();
      const creatorId = String(resource?.creator_id || resource?.created_by || '');
      const userId = String(user?.id || user?.userId || '');
      const userEmail = String(user?.email || '').toLowerCase();
      if (creatorEmail && userEmail && creatorEmail === userEmail) return true;
      if (creatorId && userId && creatorId === userId) return true;
      if (Array.isArray(resource?.users)) {
        const isProvider = resource.users.some((u) => {
          const uId = String(u.userId || '').toLowerCase();
          const uEmail = String(u.email || '').toLowerCase();
          const uRole = String(u.role || '').toLowerCase();
          return uRole === 'provider' && (uId === userId || uEmail === userEmail);
        });
        if (isProvider) return true;
      }
      return false;
    } catch {
      return false;
    }
   })();

  const autoEditRef = useRef(false);
  useEffect(() => {
    if (autoEditRef.current) return;
    const isEditRoute = location.pathname.endsWith('/edit');
    if (isEditRoute && resource && canEditResource && !isEditing) {
      autoEditRef.current = true;
      setEditTitle(resource?.resourcename || resource?.name || resource?.title || '');
      setEditDescription(getLocalizedDescription(resource) || '');
      setEditType(resource.type || '');
      setEditProjectId(resource.project_id || '');
      projectService.getEditableProjects({ limit: 100 }).then((data) => {
        const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        setProjects(list);
        const current = list.find((p: any) => p.id === resource?.project_id);
        setProjectSearch(current?.projectname || current?.name || '');
      }).catch(() => setProjects([]));
      setIsEditing(true);
      setShowDescription(true);
    }
  }, [location.pathname, resource, canEditResource, isEditing]);

  const handleStartEdit = () => {
    if (!canEditResource || !resource) return;
    setEditTitle(resource?.resourcename || resource?.name || resource?.title || '');
    setEditDescription(getLocalizedDescription(resource) || '');
    setEditType(resource.type || '');
    setEditProjectId(resource.project_id || '');
    setOriginalCoverUrl(resource.cover_image_url || '');
    setCoverRemoved(false);
    projectService.getProjects({ limit: 100 }).then((data) => {
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      setProjects(list);
      const current = list.find((p: any) => p.id === resource?.project_id);
      setProjectSearch(current?.projectname || current?.name || '');
    }).catch(() => setProjects([]));
    setIsEditing(true);
    setShowDescription(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditTitle('');
    setEditDescription('');
    setEditType('');
    setEditProjectId('');
    setProjectSearch('');
    setProjects([]);
    setCoverRemoved(false);
    setCoverFile(null);
    setCoverPreview(originalCoverUrl || '');
    setResource((prev: Resource | null) =>
      prev ? { ...prev, cover_image_url: originalCoverUrl } : prev
    );
  };

  const handleSaveResource = async () => {
    if (!resource || !id) return;
    setSavingResource(true);
    try {
      const updateBody: Record<string, unknown> = {};
      const normalizedTitle = editTitle.trim();
      if (normalizedTitle && normalizedTitle !== resource.title) {
        updateBody.title = normalizedTitle;
      }
      if (editDescription !== (resource.description || '')) {
        updateBody.description = editDescription;
      }
      if (editType !== (resource.type || '')) {
        updateBody.type = editType;
      }
      if (editProjectId !== (resource.project_id || '')) {
        updateBody.project_id = editProjectId || null;
      }
      if (coverFile) {
        const fd = new FormData();
        fd.append('file', coverFile);
        fd.append('resource_id', id);
        const upRes = await apiFetch(`/api/v1/resources/${id}/cover`, { method: 'POST', body: fd });
        if (!upRes.ok) throw new Error(`Upload failed: ${upRes.statusText}`);
        const upData = await upRes.json();
        if (!upData.file_url) throw new Error('Failed to upload cover image');
        updateBody.cover_image_url = upData.file_url;
      } else if (coverRemoved) {
        await resourceService.removeCoverImage(id);
        updateBody.cover_image_url = null;
      }
      const _response = await resourceService.updateResource(id, updateBody);
      await loadResource(id);
      setIsEditing(false);
      setCoverRemoved(false);
      setCoverFile(null);
      setCoverPreview('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save resource');
    } finally {
      setSavingResource(false);
    }
  };

  const handleCoverFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveCover = () => {
    if (!resource || !id) return;
    setError('');
    setCoverRemoved(true);
    setResource((prev: Resource | null) => (prev ? { ...prev, cover_image_url: '' } : prev));
    setCoverPreview('');
    setCoverFile(null);
  };

  const normalizedDocuments = useMemo(() => {
    const docs = resource?.documents;
    let list: ResourceDocument[] = [];
    if (Array.isArray(docs)) {
      list = docs;
    } else if (typeof docs === 'string') {
      try {
        const parsed = JSON.parse(docs);
        list = Array.isArray(parsed) ? parsed : [];
      } catch {
        list = [];
      }
    }
    const resolveUploadedBy = (raw: unknown): string => {
      if (!raw) return '';
      const str = String(raw);
      const byId = userLookup.get(str);
      if (byId) return getUserDisplayName(byId, str);
      const match = (allUsers || []).find((u) => u.username === str || u.email === str);
      if (match) return getUserDisplayName(match, str);
      return str;
    };
    const mapped: DocumentRow[] = list.map((d: ResourceDocument) => ({
      id: d.id || d.file || Math.random().toString(),
      name: d.title || d.name || d.originalName || d.file?.split('/').pop() || 'Document',
      description: d.title,
      size: d.fileSize || 0,
      url: d.file,
      uploadedBy: resolveUploadedBy((d as any).uploaded_by || d.uploadedBy),
      uploadedAt: d.uploadedAt,
      visibility: d.visibility || 'private',
    }));
    return mapped;
  }, [resource?.documents, userLookup, allUsers]);

  const handleEditDocument = (doc: DocumentRow) => {
    if (!canManageResourceUsers || !doc?.id) return;
    setEditingDocumentId(doc.id);
    setDocumentTitle(doc.name || '');
    setDocumentDescription(doc.description || '');
    setDocumentVisibility(doc.visibility || 'private');
    setSelectedFiles([]);
    setShowUploadDocsDialog(true);
  };

  const handleDeleteDocument = async (doc: DocumentRow) => {
    if (!id || !canManageResourceUsers) return;
    try {
      const token = getStoredAuthToken();
      const resp = await fetch(`/api/v1/resources/${id}/documents/${encodeURIComponent(doc.id)}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text) as Record<string, unknown>;
        } catch {
          // ignore
        }
        const backendMessage = typeof err.message === 'string' ? err.message : text;
        setError(
          (t('saveFailed')) +
            (backendMessage ? ': ' + backendMessage : '')
        );
        console.error('delete resource document failed:', resp.status, text || err);
        return;
      }
      await loadResource(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    }
  };

  const handleViewDocument = (doc: DocumentRow) => {
    if (doc.url) window.open(doc.url, '_blank');
  };

  const handleDownloadDocument = (doc: DocumentRow) => {
    if (doc.url) {
      const a = document.createElement('a');
      a.href = doc.url;
      a.download = doc.name || 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDocumentVisibilityChange = async (doc: DocumentRow, newVisibility: string) => {
    if (!id || !canManageResourceUsers || !doc?.id) return;
    try {
      await documentService.updateDocument(doc.id, { visibility: newVisibility });
      await loadResource(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update document visibility');
    }
  };

  // Like handler
  const handleLike = async () => {
    if (!id || !resource) return;
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const userEmail = String(user.email || '').toLowerCase();
      const likedBy = resource.likedBy || [];
      const isLiked = likedBy.some(
        (email: string) => String(email || '').toLowerCase() === userEmail
      );
      const method = isLiked ? 'DELETE' : 'POST';
      const resp = await apiFetch(`/api/v1/resources/${id}/like`, {
        method,
      });
      if (resp.ok) {
        const data = await resp.json();
        setResource((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            likes:
              data.likes ??
              (isLiked ? (prev.likes || 0) - 1 : (prev.likes || 0) + 1),
            likedBy:
              data.likedBy ??
              (isLiked
                ? [...(prev.likedBy || [])].filter(
                    (email: string) =>
                      String(email || '').toLowerCase() !== userEmail
                  )
                : [...(prev.likedBy || []), user.email]),
          };
        });
      }
    } catch (_) {
      /* ignore like error */
    }
  };

  const handlePostIconClick = async () => {
    if (!id || !canEditResource) {
      navigate(`/feed?entityType=resource&entityId=${id}`);
      return;
    }

    setCheckingPosts(true);
    try {
      const response = await apiFetch(`/api/v1/posts?entityType=resource&entityId=${id}&limit=1`);
      const data = await response.json();
      const posts = Array.isArray(data?.data) ? data.data : Array.isArray(data?.posts) ? data.posts : Array.isArray(data) ? data : [];
      
      if (posts.length === 0) {
        setCreatePostOpen(true);
      } else {
        navigate(`/feed?entityType=resource&entityId=${id}`);
      }
    } catch {
      navigate(`/feed?entityType=resource&entityId=${id}`);
    } finally {
      setCheckingPosts(false);
    }
  };

  // Marketplace listing toggle handler
  const handleMarketplaceToggle = async () => {
    if (!id || !resource || savingListing) return;
    setError('');

    const currentStatus = resource.listing_status || 'not_for_sale';

    if (currentStatus === 'for_sale') {
      setSavingListing(true);
      try {
        const updated = await resourceService.unlistResource(id);
        const status = updated?.listing_status || 'not_for_sale';
        setResource((prev) => (prev ? { ...prev, ...updated, listing_status: status } : { ...updated, listing_status: status }));
      } catch (err) {
        console.error('Failed to unlist resource:', err);
        const apiError = err as any;
        const message = apiError?.response?.data?.message || (err instanceof Error ? err.message : 'Failed to unlist resource');
        const requestId = apiError?.response?.data?.requestId;
        setError(requestId ? `${message} (Request ID: ${requestId})` : message);
      } finally {
        setSavingListing(false);
      }
    } else if (currentStatus === 'not_for_sale') {
      setSavingListing(true);
      try {
        const soldCount = Math.max(0, Number(resource.sold_count ?? 0));
        const reservedCount = Math.max(0, Number(resource.reserved_count ?? 0));
        const availableCount = Math.max(1, Number(resource.available_count ?? 1));
        const offeredCount = Math.max(
          Number(resource.offered_count ?? 0),
          soldCount + reservedCount + availableCount,
        );
        const payload: any = {
          listing_status: 'for_sale',
          currency: resource.listing_currency || 'USD',
          offered_count: offeredCount,
          sold_count: soldCount,
          reserved_count: reservedCount,
          available_count: availableCount,
        };
        if (resource.listing_price !== null && resource.listing_price !== undefined && resource.listing_price > 0) {
          payload.price = resource.listing_price;
        } else {
          payload.price = 0;
        }
        const updated = await resourceService.updateListing(id, payload);
        const status = updated?.listing_status || 'for_sale';
        setResource((prev) => (prev ? { ...prev, ...updated, listing_status: status } : { ...updated, listing_status: status }));
      } catch (err) {
        console.error('Failed to list resource for sale:', err);
        const apiError = err as any;
        const message = apiError?.response?.data?.message || (err instanceof Error ? err.message : 'Failed to list resource for sale');
        const requestId = apiError?.response?.data?.requestId;
        setError(requestId ? `${message} (Request ID: ${requestId})` : message);
      } finally {
        setSavingListing(false);
      }
    }
  };

  const handleStartEditListing = () => {
    if (!resource) return;
    setEditListingPrice(resource.listing_price ?? null);
    setEditListingCurrency(resource.listing_currency || 'USD');
    setEditListingStatus(resource.listing_status || 'for_sale');
    setEditListingNotes(resource.listing_notes || '');
    setEditOfferedCount(resource.offered_count ?? 1);
    setEditAvailableCount(Math.max(0, resource.available_count ?? 1));
    setEditingListing(true);
  };

  const handleSaveListing = async () => {
    if (!id || !resource) return;
    setSavingListing(true);
    try {
      const updated = await resourceService.updateListing(id, {
        listing_status: editListingStatus as 'not_for_sale' | 'for_sale',
        price: editListingPrice ?? undefined,
        currency: editListingCurrency || 'USD',
        notes: editListingNotes || '',
        offered_count: editOfferedCount,
        sold_count: resource.sold_count ?? 0,
        reserved_count: resource.reserved_count ?? 0,
        available_count: Math.max(0, editAvailableCount),
      });

      if (updated?.listing_status) {
        setResource((prev) => (prev ? { ...prev, ...updated } : updated));
      } else {
        const refreshed = await resourceService.getResource(id);
        if (refreshed) setResource(refreshed);
      }
      setEditingListing(false);
    } catch (err: any) {
      console.error('Failed to update marketplace listing:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to update marketplace listing');
    } finally {
      setSavingListing(false);
    }
  };

  const handleCancelEditListing = () => {
    setEditingListing(false);
    setEditListingPrice(null);
    setEditListingCurrency('USD');
    setEditListingStatus('for_sale');
    setEditListingNotes('');
    setEditOfferedCount(1);
    setEditAvailableCount(1);
  };

  const handleAddToAvailable = async () => {
    if (!id || !resource) return;

    setSavingListing(true);
    try {
      const newAvailableCount = (resource.available_count ?? 0) + 1;
      const soldCount = resource.sold_count ?? 0;
      const reservedCount = resource.reserved_count ?? 0;
      const offeredCount = newAvailableCount + soldCount + reservedCount;
      
      const updated = await resourceService.updateListing(id, {
        listing_status: resource.listing_status,
        offered_count: offeredCount,
        sold_count: soldCount,
        reserved_count: reservedCount,
        available_count: newAvailableCount,
      });

      if (updated?.listing_status) {
        setResource((prev) => (prev ? { ...prev, ...updated } : updated));
      } else {
        const refreshed = await resourceService.getResource(id);
        if (refreshed) setResource(refreshed);
      }
    } catch (err: any) {
      console.error('Failed to add to available:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to add to available');
    } finally {
      setSavingListing(false);
    }
  };

  const handleSaveAvailableCount = async () => {
    if (!id || !resource) return;
    const nextAvailableCount = Number(availableCountDraft);
    if (!Number.isInteger(nextAvailableCount) || nextAvailableCount < 0) {
      alert(t('marketplace_invalid_available_count'));
      return;
    }
    setSavingAvailableCount(true);
    try {
      const soldCount = Math.max(0, Number(resource.sold_count ?? 0));
      const reservedCount = Math.max(0, Number(resource.reserved_count ?? 0));
      const updated = await resourceService.updateListing(id, {
        listing_status: resource.listing_status,
        offered_count: nextAvailableCount + soldCount + reservedCount,
        sold_count: soldCount,
        reserved_count: reservedCount,
        available_count: nextAvailableCount,
      });
      if (updated) setResource((prev) => prev ? { ...prev, ...updated } : updated);
      setEditingAvailableCount(false);
    } catch (err: any) {
      console.error('Failed to update available amount:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to update available amount');
    } finally {
      setSavingAvailableCount(false);
    }
  };

  const handleEditSoldCell = (transactionId: string, cell: 'sold' | 'reserved' | 'notes', value: number | string) => {
    setEditingSoldItem(transactionId);
    setEditingSoldCell(cell);
    setSoldItemEdits((prev) => ({ ...prev, [transactionId]: { ...prev[transactionId], [cell === 'sold' ? 'soldQuantity' : cell === 'reserved' ? 'reservedQuantity' : 'notes']: value } }));
  };

  const handleCancelEditSoldItem = (transactionId: string) => {
    setEditingSoldItem(null);
    setEditingSoldCell(null);
    setSoldItemEdits((prev) => {
      const next = { ...prev };
      delete next[transactionId];
      return next;
    });
  };

  const handleUpdateSoldItem = async (transactionId: string) => {
    if (!id) return;
    const currentId = id;
    const edits = soldItemEdits[transactionId];
    if (!edits) return;

    setSavingSoldItem(transactionId);
    try {
      const fieldUpdate = editingSoldCell === 'sold'
        ? { soldQuantity: Math.max(0, Number(edits.soldQuantity ?? 0)) }
        : editingSoldCell === 'reserved'
          ? { reservedQuantity: Math.max(0, Number(edits.reservedQuantity ?? 0)) }
          : { notes: String(edits.notes ?? '') };
      const updated = await resourceService.updateTransactionGroupAmounts(transactionId, fieldUpdate);
      if (id !== currentId) return;
      const updatedById = new Map<string, ResourceTransaction>();
      (updated?.transactions || []).forEach((tx: ResourceTransaction) => updatedById.set(tx.id, tx));
      setTransactions((prev) => prev.map((tx) => (updatedById.has(tx.id) ? updatedById.get(tx.id)! : tx)));
      if (updated?.resource) {
        setResource((prev) => prev ? { ...prev, ...updated.resource } : (updated.resource as Resource | null));
      }
      handleCancelEditSoldItem(transactionId);
    } catch (err: any) {
      if (id !== currentId) return;
      console.error('Failed to update sold item:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to update sold item');
    } finally {
      if (id === currentId) setSavingSoldItem(null);
    }
  };

  const handleUpdateBuyerGroupMasking = async (buyerTransactions: ResourceTransaction[], masking: 'public' | 'private' | 'rejected') => {
    const currentId = id;
    if (!currentId) return;
    try {
      const results = await Promise.all(buyerTransactions.map((tx) =>
        resourceService.updateTransactionBuyerMasking(tx.id, masking)
      ));
      if (id !== currentId) return;
      const updatedById = new Map(results.map((result: any) => [result?.transaction?.id, result?.transaction]));
      setTransactions((prev) => prev.map((tx) => updatedById.get(tx.id) || tx));
    } catch (err: any) {
      if (id !== currentId) return;
      console.error('Failed to update buyer name masking:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to update buyer name masking');
    }
  };

  const handleDeleteTransaction = async (transactionId: string) => {
    if (!id) return;
    const currentId = id;
    if (!window.confirm(t('marketplace_delete_transaction_confirm'))) return;
    setSavingSoldItem(transactionId);
    try {
      const result = await resourceService.deleteTransaction(transactionId);
      if (id !== currentId) return;
      setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
      if ((result as unknown as { resource?: Resource })?.resource) setResource((prev) => prev ? { ...prev, ...(result as unknown as { resource?: Resource }).resource } : ((result as unknown as { resource?: Resource }).resource ?? null));
    } catch (err: any) {
      if (id !== currentId) return;
      console.error('Failed to delete transaction history:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to delete transaction history');
      await loadResource(id);
      const refreshedTransactions = await resourceService.getTransactions(id, { limit: 1000 });
      setTransactions(Array.isArray(refreshedTransactions) ? refreshedTransactions : []);
    } finally {
      if (id === currentId) setSavingSoldItem(null);
    }
  };

  const _handleDeleteTransactionGroup = async (buyerTransactions: ResourceTransaction[]) => {
    if (!id || buyerTransactions.length === 0) return;
    const currentId = id;
    if (!window.confirm(t('marketplace_delete_buyer_transactions_confirm', { count: buyerTransactions.length }))) return;
    setSavingSoldItem(buyerTransactions[0].id);
    try {
      let updatedResource: any = null;
      for (const transaction of buyerTransactions) {
        const result = await resourceService.deleteTransaction(transaction.id);
        updatedResource = (result as unknown as { resource?: Resource })?.resource || updatedResource;
      }
      if (id !== currentId) return;
      const deletedIds = new Set(buyerTransactions.map((transaction) => transaction.id));
      setTransactions((prev) => prev.filter((transaction) => !deletedIds.has(transaction.id)));
      if (updatedResource) setResource((prev) => prev ? { ...prev, ...updatedResource } : updatedResource);
    } catch (err: any) {
      if (id !== currentId) return;
      console.error('Failed to delete buyer transactions:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to delete buyer transactions');
      await loadResource(id);
      const refreshedTransactions = await resourceService.getTransactions(id, { limit: 1000 });
      setTransactions(Array.isArray(refreshedTransactions) ? refreshedTransactions : []);
    } finally {
      if (id === currentId) setSavingSoldItem(null);
    }
  };

  const getTransactionNote = (notes?: string | null) => {
    if (!notes) return '';
    const generatedItemLabel = notes.match(/^Item #\d+(?::\s*(.*))?$/);
    return generatedItemLabel ? generatedItemLabel[1] || '' : notes;
  };

  const _handleEditAvailableItem = (index: number) => {
    setEditingAvailableItem(index);
    setAvailableItemEdits((prev) => ({
      ...prev,
      [index]: {
        notes: resource?.metadata?.marketplaceAvailableItemNotes?.[index] || '',
      },
    }));
  };

  const handleCancelEditAvailableItem = (index: number) => {
    setEditingAvailableItem(null);
    setAvailableItemEdits((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const _handleUpdateAvailableItem = async (index: number) => {
    if (!id) return;
    const edits = availableItemEdits[index];
    if (!edits) return;

    setSavingAvailableItem(index);
    try {
      const notes = {
        ...(resource?.metadata?.marketplaceAvailableItemNotes || {}),
        [index]: edits.notes || '',
      };
      const updated = await resourceService.updateResource(id, {
        metadata: { marketplaceAvailableItemNotes: notes },
      });
      setResource((prev) => prev ? {
        ...prev,
        ...updated,
        metadata: { ...(prev.metadata || {}), ...(updated?.metadata || {}), marketplaceAvailableItemNotes: notes },
      } : prev);
      handleCancelEditAvailableItem(index);
    } catch (err: any) {
      console.error('Failed to update available item:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to update available item');
    } finally {
      setSavingAvailableItem(null);
    }
  };

  const handleAvailableItemAction = async (index: number, action: 'sell' | 'reserve', buyerId: string, quantity = 1, saleAmount?: number) => {
    if (!id || !resource || savingAvailableItem !== null) return;

    const availableCount = Math.max(0, resource.available_count ?? 0);
    if (index >= availableCount) return;

    setSavingAvailableItem(index);
    try {
      const result = await resourceService.actOnAvailableItem(
        id,
        index,
        action,
        buyerId,
        quantity,
        saleAmount,
      );
      setResource((prev) => prev ? { ...prev, ...result.resource } : result.resource);
      if (result.transaction) {
        setTransactions((prev) => [result.transaction!, ...prev.filter((tx) => tx.id !== result.transaction!.id)]);
      }
      setAvailableActionTarget(null);
      setAvailableActionBuyerId('');
      setAvailableActionQuantity('1');
    } catch (err: any) {
      console.error(`Failed to ${action} available item:`, err);
      alert(err?.response?.data?.message || err?.message || `Failed to ${action} item`);
    } finally {
      setSavingAvailableItem(null);
    }
  };

  const _handleOffer = async () => {
    if (!id || !resource) return;

    setSavingListing(true);
    try {
      const updated = await resourceService.updateListing(id, {
        listing_status: 'for_sale',
        offered_count: resource.offered_count ?? ((resource.available_count ?? 1) + (resource.sold_count ?? 0) + (resource.reserved_count ?? 0)),
        sold_count: resource.sold_count ?? 0,
        reserved_count: resource.reserved_count ?? 0,
        available_count: Math.max(0, resource.available_count ?? ((resource.offered_count ?? 1) - (resource.sold_count ?? 0) - (resource.reserved_count ?? 0))),
      });

      if (updated?.listing_status) {
        setResource((prev) => (prev ? { ...prev, ...updated } : updated));
      } else {
        const refreshed = await resourceService.getResource(id);
        if (refreshed) setResource(refreshed);
      }
    } catch (err: any) {
      console.error('Failed to revert listing:', err);
      alert(err?.response?.data?.message || err?.message || 'Failed to revert listing');
    } finally {
      setSavingListing(false);
    }
  };

  // User management handlers
  const newUserCustomRoleForbidden = newUserRole === 'other' && isForbiddenRole(newUserCustomRole, 'resource');
  const handleAddUser = async () => {
    if (!id || !canManageResourceUsers) return;
    const roleSel = newUserRole.trim();
    const finalRole = roleSel === 'other' ? newUserCustomRole.trim() : roleSel;
    if (!selectedUserForAdd) {
      setError(t('enterNameAndRole'));
      return;
    }
    if (!roleSel) {
      setError(t('enterNameAndRole'));
      return;
    }
    if (roleSel === 'other' && !finalRole) {
      setError(t('enterCustomRole'));
      return;
    }
    if (isForbiddenRole(finalRole, 'resource')) {
      setError(t('roleNotAllowed'));
      return;
    }
    const nameForApi = selectedUserForAdd.username || selectedUserForAdd.email || selectedUserForAdd.name || '';
    await addUserToResource(nameForApi, finalRole, selectedUserForAdd.id);
  };

  const addUserToResource = async (nameForApi: string, finalRole: string, userId?: string) => {
    try {
      setSavingUser(true);
      const token = getStoredAuthToken();
      if (!token) {
        setError(t('loginRequired'));
        return;
      }
      const body: Record<string, unknown> = {
        name: nameForApi,
        role: finalRole,
        category: 'team',
        displayRole: finalRole,
      };
      if (userId) {
        body.userId = userId;
      }
      const resp = await fetch(`/api/v1/resources/${id}/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text) as Record<string, unknown>;
        } catch {
          /* ignore non-JSON error body */
        }
        const code = typeof err.error === 'string' ? err.error : undefined;
        if (code === 'NAME_AND_ROLE_REQUIRED')
          setError(t('enterNameAndRole'));
        else if (code === 'RESOURCE_NOT_FOUND')
          setError(t('resourceNotFound'));
        else if (code === 'FORBIDDEN')
          setError(t('forbiddenEditResource'));
        else if (resp.status === 401)
          setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditResource'));
        else if (resp.status === 404)
          setError(t('resourceNotFound'));
        else
          setError(
            t('saveFailed')
          );
        console.error('add user to resource failed:', { status: resp.status, body: text || err });
        return;
      }
      await loadResource(id as string);
      setShowAddUserDialog(false);
      setNewUserRole('');
      setNewUserCustomRole('');
      setSelectedUserForAdd(null);
      if (id) {
        navigate(`/resources/${id}?tab=team`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add user');
    } finally {
      setSavingUser(false);
    }
  };

  const handleTransferOwnership = async () => {
    console.log('[handleTransferOwnership] called with id:', id, 'transferTargetUserId:', transferTargetUserId);
    if (!transferTargetUserId || !String(transferTargetUserId).trim() || !id) {
      console.error('[handleTransferOwnership] validation failed:', { transferTargetUserId, id });
      setError(t('enterNameAndRole'));
      return;
    }
    const targetId = String(transferTargetUserId).trim();
    setIsTransferring(true);
    try {
      console.log('[handleTransferOwnership] calling transferProvider...');
      await resourceService.transferProvider(id, targetId);
      setShowTransferDialog(false);
      setTransferTargetUserId('');
      await loadResource(id);
    } catch (err) {
      console.error('[handleTransferOwnership] error:', err);
      setError(err instanceof Error ? err.message : 'Failed to transfer provider');
    } finally {
      setIsTransferring(false);
    }
  };

  const handleDeleteTeamMember = async (member: ResourceUser) => {
    if (!id || !canManageResourceUsers) return;
    const rowId = member.id || member.userId;
    if (!rowId) return;
    setDeleteTarget({ type: 'teamMember', id: rowId, name: member.username || member.email || rowId });
    setDeleteConfirmOpen(true);
  };

  const handleDeleteTeamMemberConfirm = async () => {
    if (!deleteTarget || deleteTarget.type !== 'teamMember' || !id) return;
    setDeleteLoading(true);
    try {
      await resourceService.removeUser(id, deleteTarget.id);
      await loadResource(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove team member');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  const handleStartEditRole = (member: ResourceUser) => {
    if (!canManageResourceUsers || !member?.userId) return;
    setEditingRoleMemberId(member.userId);
    const currentRole = member.role || 'viewer';
    const availableRoles = getResourceRoles(resource?.type || 'material');
    const roleValues = availableRoles.map((r) => r.value);
    if (roleValues.includes(currentRole)) {
      setEditingRoleValue(currentRole);
      setEditingOtherRoleDraft('');
      editingOtherRef.current = false;
    } else {
      setEditingRoleValue('other');
      setEditingOtherRoleDraft(currentRole);
      editingOtherRef.current = true;
    }
  };

  const handleSaveRole = async (member: ResourceUser, newRole?: string) => {
    if (!id || !member?.userId || !editingRoleMemberId) return;
    const role = newRole ?? editingRoleValue;
    const finalRole = role === 'other' ? (editingRoleInput.trim() || '') : role;
    if (isForbiddenRole(finalRole, 'resource')) {
      setError(t('roleNotAllowed'));
      return;
    }
    try {
      await resourceService.updateTeamMember(id, member.userId, { role });
      await loadResource(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setEditingRoleMemberId(null);
      setEditingRoleValue('');
      editingOtherRef.current = false;
    }
  };

  const handleCancelRoleEdit = () => {
    setEditingRoleMemberId(null);
    setEditingRoleValue('');
    setEditingOtherRoleDraft('');
    setEditingRoleInput('');
    editingOtherRef.current = false;
  };

  const _handleRoleChange = (member: ResourceUser, newRole: string) => {
    setEditingRoleValue(newRole);
    if (newRole === 'other') {
      setEditingRoleInput(member.role || '');
    } else {
      setEditingRoleInput('');
    }
  };

  const handleRoleBlur = (member: ResourceUser) => {
    if (editingRoleValue === 'other' && editingRoleInput.trim()) {
      handleSaveRole(member, editingRoleInput.trim());
    } else if (editingRoleValue !== 'other') {
      handleSaveRole(member, editingRoleValue);
    } else {
      handleCancelRoleEdit();
    }
  };

  const handleMaskingChange = (memberId: string, newMasking: string) => {
    const member = team.find((m) => m.userId === memberId);
    if (member) {
      handleUpdateMemberMasking(member, newMasking);
    }
  };

  const handleUpdateMemberMasking = async (member: ResourceUser, newMasking: string) => {
    if (!id || !member?.userId) return;
    try {
      await resourceService.updateTeamMemberMasking(id, member.userId, newMasking);
      await loadResource(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update masking status');
    }
  };

  const handleVisibilityChange = async (newVisibility: string) => {
    if (!resource?.id) return;
    try {
      await resourceService.updateVisibility(resource.id, newVisibility);
      const updated = await resourceService.getResource(resource.id);
      if (updated) setResource(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility');
      throw err;
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!resource?.id) return;
    try {
      await resourceService.updateStatus(resource.id, newStatus);
      const updated = await resourceService.getResource(resource.id);
      if (updated) setResource(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
      throw err;
    }
  };

   const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setSelectedFiles(files);
  };

  const handleUploadDocuments = async () => {
    if (!id || selectedFiles.length === 0) return;
    if (!documentTitle.trim()) {
      setDocumentTitleError(t('enterDocumentTitle'));
      return;
    }
    setDocumentTitleError('');
    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('title', documentTitle.trim() || file.name);
        if (documentDescription.trim()) {
          formData.append('description', documentDescription.trim());
        }
        formData.append('visibility', documentVisibility);
        await resourceService.addDocument(id, formData);
      }
      await loadResource(id);
      setShowUploadDocsDialog(false);
      setSelectedFiles([]);
      setDocumentTitle('');
      setDocumentDescription('');
      setDocumentVisibility('public');
      setEditingDocumentId(null);
      setDocumentTitleError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload documents');
    }
  };

  const handleUploadImages = async () => {
    if (!id || selectedFiles.length === 0) return;
    
    try {
      const processedFiles = selectedFiles.map(file => ({
        file,
        originalName: file.name,
        mimeType: file.type
      }));
      
      await resourceService.uploadImages(id, processedFiles);
      await loadResource(id);
      setShowUploadImagesDialog(false);
      setSelectedFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload images');
    }
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 4, sm: 6, md: 8 } }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Alert severity="error" sx={{ mt: { xs: 2, sm: 3, md: 4 } }}>
          {error}
        </Alert>
      </Container>
    );
  }

  if (!resource) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Alert severity="error" sx={{ mt: { xs: 2, sm: 3, md: 4 } }}>
          {t('resource_details_not_found')}
        </Alert>
      </Container>
    );
  }

  const transactionSoldCount = transactions.reduce((sum, tx: any) =>
    ['accepted', 'completed'].includes(tx.status) ? sum + Math.max(0, Number(tx.quantity ?? 1)) : sum, 0);
  const transactionReservedCount = transactions.reduce((sum, tx: any) =>
    tx.status === 'reserved' ? sum + Math.max(0, Number(tx.quantity ?? 1)) : sum, 0);
  const marketplaceAvailableCount = Math.max(0, Number(resource.available_count ?? 0));
  const marketplaceOfferedCount = marketplaceAvailableCount + transactionSoldCount + transactionReservedCount;
  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, pt: { xs: 7, sm: 9 } }}>
      <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Resource Name Section */}
        <Box sx={{ position: 'fixed', top: { xs: 56, sm: 64 }, left: isRTL ? { xs: 0, sm: 0 } : { xs: 0, sm: 240 }, right: isRTL ? { xs: 0, sm: 240 } : { xs: 0, sm: 0 }, zIndex: 1200, backgroundColor: 'background.paper', py: 2.5, borderBottom: '1px solid', borderColor: 'divider', boxShadow: 0, maxWidth: { xs: '100%', sm: 1200 }, marginLeft: isRTL ? 'auto' : { sm: 'auto' }, marginRight: isRTL ? { sm: 'auto' } : 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', px: { xs: 1.5, sm: 2, md: 3 } }}>
            <IconButton size="small" aria-label={t('posts')} onClick={handlePostIconClick} sx={{ mr: 1 }} disabled={checkingPosts}>
              <PostIcon fontSize="small" />
            </IconButton>
            <Typography variant="h3" sx={{ fontWeight: 800, fontSize: { xs: '2rem', sm: '2.75rem' }, mb: 0, textAlign: 'center', color: 'text.primary' }}>
              {resource?.resourcename || resource?.name || resource?.title || '-'}
            </Typography>
          </Box>
        </Box>
        {/* Header */}
        <Box sx={{ pt: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Card sx={{ mb: 0, borderBottom: 'none', pt: 4, pb: 2, pl: 2, pr: 2 }}>
              {(resource?.cover_image_url || coverPreview) && (
                <ResponsiveCoverImage
                  src={coverPreview || normalizeAvatarUrl(resource?.cover_image_url, id) || ''}
                  alt={resource?.title || 'Resource cover'}
                  widthPercent={75}
                >
                  {canEditResource && isEditing && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', p: { xs: 1, sm: 1.5 } }}>
                      <Button
                        size="small"
                        variant="contained"
                        component="label"
                        sx={{ minHeight: { xs: 40, sm: 32 }, flex: { xs: '1 1 140px', sm: '0 0 auto' } }}
                      >
                        {t('project_detail_change_cover')}
                        <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        onClick={handleRemoveCover}
                        sx={{ minHeight: { xs: 40, sm: 32 }, flex: { xs: '1 1 140px', sm: '0 0 auto' } }}
                      >
                        {t('project_detail_delete_cover')}
                      </Button>
                    </Box>
                  )}
                </ResponsiveCoverImage>
              )}
              {canEditResource && isEditing && !resource?.cover_image_url && !coverPreview && (
                <Box sx={detailEditCoverBoxSx}>
                  <Button size="small" variant="outlined" component="label" sx={detailEditTriggerButtonSx}>
                    {t('project_detail_upload_cover_image')}
                    <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                  </Button>
                </Box>
              )}
           <CardContent>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: { xs: 2, md: 1 },
                }}
              >
                <Box sx={{ flexGrow: 1, minWidth: 0, width: '100%' }}>
                     {isEditing ? (
                       <Box sx={detailEditSectionSx}>
                        <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                          <Grid item xs={12} sm={12} md={5} sx={{ minWidth: 0 }}>
                            <FormControl size="small" fullWidth>
                              <TextField
                                label={t('resourceTitle')}
                                size="small"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                disabled={savingResource}
                                sx={detailEditFieldSx}
                              />
                            </FormControl>
                          </Grid>
                          <Grid item xs={12} sm={6} md={showCustomType ? 4 : 7} sx={{ minWidth: 0 }}>
                            <FormControl size="small" fullWidth sx={detailEditFieldSx}>
                              <InputLabel>{t('resourceType')}</InputLabel>
                              <Select
                                value={['material', 'equipment', 'service'].includes(editType) ? editType : 'OTHER'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === 'OTHER') {
                                    setEditType('');
                                  } else {
                                    setEditType(val);
                                  }
                                }}
                                label={t('resourceType')}
                                disabled={savingResource}
                              >
                                <MenuItem value="material">{t('resource_type_material')}</MenuItem>
                                <MenuItem value="equipment">{t('resource_type_equipment')}</MenuItem>
                                <MenuItem value="service">{t('resource_type_service')}</MenuItem>
                                <MenuItem value="OTHER">{t('resources_other')}</MenuItem>
                              </Select>
                            </FormControl>
                          </Grid>
                          {showCustomType && (
                            <Grid item xs={12} sm={6} md={3} sx={{ minWidth: 0 }}>
                              <FormControl size="small" fullWidth>
                                  <TextField
                                    value={editType}
                                    onChange={(e) => {
                                      const next = e.target.value;
                                      setEditType(next);
                                    }}
                                    placeholder={t('resource_type_placeholder')}
                                    label={t('resourceType')}
                                    size="small"
                                    InputLabelProps={{ shrink: true }}
                                    inputProps={{ maxLength: 50 }}
                                    disabled={savingResource}
                                    sx={detailEditFieldSx}
                                  />
                              </FormControl>
                            </Grid>
                          )}
                          <Grid item xs={12} sm={12} md={12} sx={{ minWidth: 0 }}>
                            <FormControl size="small" fullWidth>
                              <TextField
                                label={t('project')}
                                size="small"
                                value={projectSearch}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setProjectSearch(val);
                                  const found = projects.find(
                                    (p) => (p.projectname || p.name || '').toLowerCase() === val.toLowerCase()
                                  );
                                  if (found) {
                                    setEditProjectId(found.id);
                                  }
                                }}
                                inputProps={{ list: 'edit-resource-projects', autoComplete: 'off' }}
                                placeholder={t('create_resource_search_project')}
                                InputLabelProps={{ shrink: true }}
                                disabled={savingResource}
                                sx={detailEditFieldSx}
                              />
                              <datalist id="edit-resource-projects">
                                {projects.map((p) => (
                                  <option key={p.id} value={p.projectname || p.name} />
                                ))}
                              </datalist>
                            </FormControl>
                          </Grid>
                        </Grid>
                       </Box>
                          ) : (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                            {canEditResource && (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<EditRoundedIcon />}
                                onClick={handleStartEdit}
                                sx={[detailEditTriggerButtonSx, { ms: 'auto' }]}
                              >
                                {t('edit')}
                              </Button>
                            )}
                          </Box>
                        )}
                  </Box>
{/* Statement row */}
                  {!isEditing && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'nowrap', mt: { xs: 1, sm: 1.5 }, width: '100%' }}>
                      <IconButton
                        size="small"
                        onClick={handlePostIconClick}
                        aria-label={t('posts')}
                        title={t('posts')}
                        disabled={checkingPosts}
                      >
                        <PostIcon fontSize="small" />
                      </IconButton>
                <Box sx={{ flexGrow: 1, minWidth: 0, width: '100%' }}>
                        {renderResourceStatement(resource)}
                      </Box>
                    </Box>
                     )}

                    {/* Description accordion */}
                    <Accordion
                      disableGutters
                      elevation={0}
                      sx={{
                        mt: { xs: 1.5, sm: 2 },
                        width: '100%',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                        minWidth: 0,
                        '&:before': { display: 'none' },
                      }}
                    >
                      <AccordionSummary
                        expandIcon={<ExpandMoreIcon />}
                        aria-controls="resource-description-content"
                        id="resource-description-header"
                      >
                        <Typography variant="h6" sx={[detailEditHeadingSx, { mb: 0 }]}>
                          {t('resources_description')}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails id="resource-description-content">
                        {isEditing ? (
                          <TextField
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            multiline
                            rows={4}
                            fullWidth
                            variant="outlined"
                            size="small"
                            disabled={savingResource}
                            InputLabelProps={{ shrink: true }}
                            aria-label={t('resources_description')}
                            sx={detailEditTextareaSx}
                          />
                        ) : getLocalizedDescription(resource) ? (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ whiteSpace: 'pre-wrap', fontSize: { xs: '0.8125rem', sm: '0.875rem' } }}
                          >
                            {getLocalizedDescription(resource)}
                          </Typography>
                        ) : null}
                      </AccordionDetails>
                    </Accordion>
                {isEditing && (
                  <DetailEditActions
                    saving={savingResource}
                    cancelLabel={t('cancel')}
                    saveLabel={t('save')}
                    savingLabel={t('savingEllipsis')}
                    onSave={handleSaveResource}
                    onCancel={handleCancelEdit}
                  />
                )}

                     {/* Likes & Comments Row */}
                <Box sx={{ mt: { xs: 1.5, sm: 2 }, display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
                  <ViewCount count={resource?.views || 0} />
                  <Box
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                    onClick={handleLike}
                  >
                    <IconButton
                      size="small"
                      color={
                        (resource?.likedBy || []).some((email: string) => {
                          try {
                            const user = JSON.parse(localStorage.getItem('user') || '{}');
                            return (
                              String(user.email || '').toLowerCase() ===
                              String(email || '').toLowerCase()
                            );
                          } catch (_) {
                            return false;
                          }
                        })
                          ? 'error'
                          : 'default'
                      }
                    >
                      {(resource?.likedBy || []).some((email: string) => {
                        try {
                          const user = JSON.parse(localStorage.getItem('user') || '{}');
                          return (
                            String(user.email || '').toLowerCase() ===
                            String(email || '').toLowerCase()
                          );
                        } catch (_) {
                          return false;
                        }
                      })
                         ? <LikeIcon sx={{ color: 'error.main' }} />
                         : <LikeBorderIcon />}
                    </IconButton>
                   <Typography variant="body2" color="text.secondary">
                     {resource?.likes || 0}
                   </Typography>
                  </Box>
                  <Box
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                    onClick={() => setShowComments((v) => !v)}
                  >
                    <IconButton size="small" title={t('comments')} aria-label={t('comments')}>
                      <CommentIcon />
                    </IconButton>
                   <Typography variant="body2" color="text.secondary">
                     {typeof resource?.commentsCount === 'number' ? resource.commentsCount : typeof resource?.comments === 'number' ? resource.comments : 0}
                   </Typography>
                  </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <IconButton
                    size="small"
                    title={resource?.listing_status === 'for_sale'
                      ? t('marketplace_status_for_sale')
                      : t('marketplace_status_not_for_sale')}
                    aria-label={resource?.listing_status === 'for_sale'
                      ? t('marketplace_status_for_sale')
                      : t('marketplace_status_not_for_sale')}
                    color={resource?.listing_status === 'for_sale' ? 'success' : 'primary'}
                    onClick={handleMarketplaceToggle}
                    disabled={savingListing}
                  >
                    {savingListing ? <CircularProgress size={20} /> : <StorefrontIcon />}
                  </IconButton>
                </Box>
                </Box>
              </Box>
             </CardContent>
         </Card>
        </Box>

          {showComments && (
            <Box sx={{ mb: { xs: 2, sm: 3 } }}>
               <EntityComments
                 entityType="resource"
                 entityId={id!}
                 currentUser={user}
                 onCommentAdded={() => setResource(r => r ? { ...r, comments: (r.comments || r.commentsCount || 0) + 1, commentsCount: (r.commentsCount || r.comments || 0) + 1 } : r)}
                 onCommentDeleted={() => setResource(r => r ? { ...r, comments: Math.max(0, (r.comments || r.commentsCount || 0) - 1), commentsCount: Math.max(0, (r.commentsCount || r.comments || 0) - 1) } : r)}
               />
            </Box>
          )}

         {/* Tabs */}
          <Card>
              <Box sx={{ borderBottom: 1, borderColor: 'divider', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <Tabs
                  value={tabValue}
                  onChange={(e, newValue) => setTabValue(newValue)}
                  variant={isMobile ? 'scrollable' : 'standard'}
                  scrollButtons={isMobile ? 'auto' : false}
                  allowScrollButtonsMobile
                  sx={{ minWidth: { xs: 'max-content', sm: '100%' } }}
                >
                   <Tab label={t('resource_details_documents')} />
                   <Tab label={t('project_detail_media_tab')} />
                    <Tab label={t('resource_details_team')} />
                    {(canManageResourceUsers || resource?.listing_status === 'for_sale' || marketplaceTabOpened) && (
                      <Tab label={t('marketplace_tab')} />
                    )}
                    {canManageResourceUsers && (
                      <Tab label={t('content_access_tab')} />
                    )}
                  </Tabs>
               </Box>

               <TabPanel value={tabValue} index={0}>
                 {resource && (
                   <Box sx={{ mt: 2 }}>
                     <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                       <Typography variant="subtitle1" fontWeight={600}>
                         {t('documents')}
                       </Typography>
                       {canManageResourceUsers && (
                         <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => { setShowUploadDocsDialog(true); setEditingDocumentId(null); }} size="small">
                           {t('project_detail_add_document')}
                         </Button>
                       )}
                     </Box>
                     <DocumentsTable
                       documents={normalizedDocuments}
                       showActions={!!canManageResourceUsers}
                       canEdit={!!canManageResourceUsers}
                       onVisibilityChange={handleDocumentVisibilityChange}
                       onEdit={handleEditDocument}
                       onDelete={handleDeleteDocument}
                       onView={handleViewDocument}
                       onDownload={handleDownloadDocument}
                       emptyMessage={t('resource_details_no_documents')}
                     />
                   </Box>
                 )}
               </TabPanel>

                <TabPanel value={tabValue} index={1}>
                  <Box sx={{ mb: 3 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: { xs: 'stretch', md: 'center' },
                        flexDirection: { xs: 'column', md: 'row' },
                        mb: { xs: 2, md: 3 },
                        gap: { xs: 1.5, md: 0 },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', md: '1.25rem' } }}>
                        {t('project_detail_media', {
                          count: (() => {
                            const album = resource?.image_album || [];
                            const unique = album.filter((src: any) => src).filter((src: string, idx: number, arr: string[]) => arr.indexOf(src) === idx);
                            return unique.length;
                          })() || 0,
                        })}
                      </Typography>
                      {canManageResourceUsers && (
                        <Button
                          size="small"
                          variant="outlined"
                          component="label"
                          disabled={savingAlbum}
                        >
                          {t('project_detail_add_media')}
                          <input
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            hidden
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);
                              setAlbumFiles(files);
                              setAlbumPreviews(files.map(file => URL.createObjectURL(file)));
                            }}
                          />
                        </Button>
                      )}
                    </Box>
                    {albumPreviews.length > 0 && (
                      <Box
                        sx={{
                          mb: { xs: 1.5, sm: 2 },
                          p: { xs: 1, sm: 1.5 },
                          border: '1px dashed',
                          borderColor: 'divider',
                          borderRadius: 1,
                        }}
                      >
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                          {albumPreviews.map((src, idx) => {
                            const file = albumFiles[idx];
                            const video = file?.type?.startsWith('video/');
                            if (video) {
                              return (
                                <Box
                                  key={idx}
                                  sx={{ height: { xs: 60, sm: 80 }, borderRadius: 1, overflow: 'hidden' }}
                                >
                                  <video
                                    src={src}
                                    controls
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                </Box>
                              );
                            }
                            return (
                              <Box
                                key={idx}
                                component="img"
                                src={src}
                                alt={`Preview ${idx + 1}`}
                                sx={{ height: { xs: 60, sm: 80 }, width: 'auto', borderRadius: 1, objectFit: 'cover' }}
                              />
                            );
                          })}
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, flexDirection: { xs: 'column', md: 'row' } }}>
                          <Button
                            size="small"
                            variant="contained"
                            onClick={handleAddAlbumImage}
                            disabled={savingAlbum}
                            sx={{ justifyContent: 'center' }}
                          >
                            {savingAlbum ? t('saving') : t('save')}
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => {
                              setAlbumFiles([]);
                              setAlbumPreviews([]);
                            }}
                            sx={{ justifyContent: 'center' }}
                          >
                            {t('common_cancel')}
                          </Button>
                        </Box>
                      </Box>
                    )}
                    {resource?.image_album && resource.image_album.length > 0 ? (
                      <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 1 }}>
                        {resource.image_album.filter((src: any) => src).map((src: string, idx: number) => {
                          const mediaSrc = toMediaSrc(src);
                          return (
                          <Box key={idx} sx={{ position: 'relative', display: 'inline-block' }}>
                            {isVideoSrc(mediaSrc) ? (
                              <video
                                src={mediaSrc}
                                controls
                                preload="metadata"
                                style={{ height: 180, width: 320, borderRadius: 8, objectFit: 'cover', background: '#000' }}
                                onError={(e) => {
                                  const target = e.target as HTMLVideoElement;
                                  target.style.display = 'none';
                                }}
                              />
                            ) : (
                              <Box
                                component="img"
                                src={mediaSrc}
                                alt={`Album ${idx + 1}`}
                                sx={{
                                  height: { xs: 150, sm: 180 },
                                  width: 'auto',
                                  borderRadius: 1,
                                  objectFit: 'cover',
                                  cursor: 'pointer',
                                }}
                                onClick={() => window.open(mediaSrc, '_blank')}
                              />
                            )}
                            {canManageResourceUsers && (
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemoveAlbumImage(src)}
                                aria-label={t('delete')}
                                sx={{
                                  position: 'absolute',
                                  top: 4,
                                  right: 4,
                                  bgcolor: 'background.paper',
                                  '&:hover': { bgcolor: 'background.paper' },
                                }}
                              >
                                <DeleteRoundedIcon fontSize="inherit" />
                              </IconButton>
                            )}
                          </Box>
                          );
                        })}
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {t('project_detail_no_media')}
                      </Typography>
                    )}
                  </Box>
                </TabPanel>

                <TabPanel value={tabValue} index={2}>
                  <Box sx={{ mb: 3 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: { xs: 'stretch', md: 'center' },
                        flexDirection: { xs: 'column', md: 'row' },
                        mb: { xs: 2, md: 3 },
                        gap: { xs: 1.5, md: 0 },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', md: '1.25rem' } }}>
                        {t('resource_details_team')}
                      </Typography>
                      {canManageResourceUsers && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<AddRoundedIcon />}
                          onClick={() => setShowAddUserDialog(true)}
                          sx={{ alignSelf: { xs: 'flex-end', sm: 'auto' } }}
                        >
                          {t('project_detail_add_member')}
                        </Button>
                      )}
                    </Box>
                    {Array.isArray(team) && team.length > 0 ? (
                      isMobile ? (
                        <Stack spacing={1.5}>
                           {team.filter((member: ResourceUser) => String(member.role || '').toLowerCase() !== 'creator').map((member: ResourceUser, idx: number) => {
                            const canChangeMasking =
                              String(member.role || '').toLowerCase() === 'provider'
                                ? ((getStoredUser()?.role || '').toString().trim().toLowerCase() === 'admin' ||
                                   canManageResourceUsers ||
                                   String(member.userId || '') === currentUserId)
                                : (canManageResourceUsers || String(member.userId || '') === currentUserId);
                            return (
                              <Card key={member.userId || idx} variant="outlined" sx={{ p: 2 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0 }}>
                                      <Box
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (member.userId) navigate(`/users/${member.userId}`);
                                        }}
                                        sx={{ display: 'inline-flex', cursor: 'pointer' }}
                                      >
                                        <UserAvatar
                                          user={{
                                            id: member.userId,
                                            ...(userLookup.get(String(member.userId)) || {}),
                                            username: member.username,
                                            email: member.email,
                                            name: getMemberDisplayName(member),
                                          }}
                                          size={36}
                                        />
                                      </Box>
<Box sx={{ minWidth: 0 }}>
                                        <Typography
                                          variant="subtitle2"
                                          sx={{ fontWeight: 600, lineHeight: 1.2, textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (member.userId) navigate(`/users/${member.userId}`);
                                          }}
                                        >
                                          {getMemberDisplayName(member)}
                                        </Typography>
                                      </Box>
                                  </Box>
                                  <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                                    {canManageResourceUsers && (
                                      <>
                                        {String(member.role || '').toLowerCase() === 'provider' && (
                                          <IconButton
                                            size="small"
                                            color="warning"
                                            onClick={() => { setShowTransferDialog(true); }}
                                            aria-label={t('transfer_ownership')}
                                            title={t('transfer_ownership')}
                                          >
                                            <WorkspacesRoundedIcon fontSize="small" />
                                          </IconButton>
                                        )}
                                        <IconButton
                                          size="small"
                                          color="error"
                                          onClick={() => handleDeleteTeamMember(member)}
                                          title={t('delete')}
                                          aria-label={t('delete')}
                                        >
                                          <DeleteRoundedIcon fontSize="small" />
                                        </IconButton>
                                      </>
                                    )}
                                  </Box>
                                </Box>
                                <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                                      {t('role')}
                                    </Typography>
                                    <Box sx={{ flexGrow: 1 }}>
                                      {editingRoleMemberId === member.userId ? (
                                        editingRoleValue === 'other' ? (
                                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                            <TextField
                                              size="small"
                                              value={editingRoleInput}
                                              onChange={(e) => setEditingRoleInput(e.target.value)}
                                              onBlur={() => handleRoleBlur(member)}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleRoleBlur(member);
                                                if (e.key === 'Escape') {
                                                  setEditingRoleMemberId(null);
                                                  setEditingRoleInput('');
                                                }
                                              }}
                                              autoFocus
                                              sx={{ width: 140 }}
                                            />
                                          </Box>
                                        ) : (
                                          <FormControl size="small" sx={{ minWidth: 120 }}>
                                            <InputLabel>{t('role')}</InputLabel>
                                            <Select
                                              size="small"
                                              value={editingRoleValue === member.userId ? editingRoleInput : (member.role || 'viewer')}
                                              label={t('role')}
                                              onChange={(e) => { const val = e.target.value; setEditingRoleValue(val); if (val === 'other') { setEditingRoleInput(member.role || ''); editingOtherRef.current = true; } else { setEditingRoleInput(''); handleSaveRole(member, val); } }}
                                            >
                                              {getResourceRoles(resource?.type || 'material')
                                                .filter((role) => !isForbiddenRole(role.value, 'resource'))
                                                .map((role) => (
                                                  <MenuItem key={role.value} value={role.value}>
                                                    {role.label}
                                                  </MenuItem>
                                                ))}
                                            </Select>
                                          </FormControl>
                                        )
                                      ) : (
                                        <Chip
                                          label={getResourceRoleLabel(member.role || 'viewer', resource?.type || 'material')}
                                          size="small"
                                          color={roleColorMap[String(member.role || '').toLowerCase()] || 'default'}
                                          variant="outlined"
                                          onClick={() => handleStartEditRole(member)}
                                          sx={{ cursor: 'pointer' }}
                                        />
                                      )}
                                    </Box>
                                  </Box>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                                      {t('masking')}
                                    </Typography>
                                    <Box sx={{ flexGrow: 1 }}>
                                        <FormControl size="small" sx={{ minWidth: 120 }} disabled={!canChangeMasking}>
                                          <InputLabel>{t('masking')}</InputLabel>
                                          <Select
                                            size="small"
                                            value={member.assignment?.masking || 'private'}
                                            label={t('masking')}
                                            onChange={(e) => handleMaskingChange(member.userId, e.target.value)}
                                          >
                                            <MenuItem value="public">
                                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <PublicIcon fontSize="small" color="success" />
                                                {t('public')}
                                              </Box>
                                            </MenuItem>
                                            <MenuItem value="private">
                                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <LockIcon fontSize="small" color="error" />
                                                {t('private')}
                                              </Box>
                                            </MenuItem>
                                            <MenuItem value="rejected">
                                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <CancelIcon fontSize="small" color="error" />
                                                {t('rejected')}
                                              </Box>
                                            </MenuItem>
                                          </Select>
                                        </FormControl>
                                    </Box>
                                  </Box>
                                </Box>
                              </Card>
                            );
                          })}
                        </Stack>
                      ) : (
                        <TableContainer>
                          <Table size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell align={isRTL ? 'right' : 'left'}>{t('team_member')}</TableCell>
                                <TableCell>{t('role')}</TableCell>
                                <TableCell>{t('masking')}</TableCell>
                                {canManageResourceUsers && <TableCell align="right">{t('actions')}</TableCell>}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                               {team.filter((member: ResourceUser) => String(member.role || '').toLowerCase() !== 'creator').map((member: ResourceUser, idx: number) => {
                                 const masking = String(member.assignment?.masking || 'private').toLowerCase() as 'public' | 'private' | 'rejected';
                                const MaskingIcon = maskingIconMap[masking] || LockIcon;
                                const canChangeMasking =
                                  String(member.role || '').toLowerCase() === 'provider'
                                    ? ((getStoredUser()?.role || '').toString().trim().toLowerCase() === 'admin' ||
                                       canManageResourceUsers ||
                                       String(member.userId || '') === currentUserId)
                                    : (canManageResourceUsers || String(member.userId || '') === currentUserId);
                                return (
                                  <TableRow key={member.userId || idx} hover>
                                    <TableCell>
                                        <Box
                                          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                                        >
                                          <Box
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (member.userId) navigate(`/users/${member.userId}`);
                                            }}
                                            sx={{ display: 'inline-flex', cursor: 'pointer' }}
                                          >
                                            <UserAvatar
                                              user={{
                                              id: member.userId,
                                              ...(userLookup.get(String(member.userId)) || {}),
                                              username: member.username,
                                              email: member.email,
                                              name: getMemberDisplayName(member),
                                              }}
                                              size={32}
                                            />
                                          </Box>
                                        <Box>
                                          <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                                            {getMemberDisplayName(member)}
                                          </Typography>
                                        </Box>
                                      </Box>
                                    </TableCell>
                                    <TableCell>
                                      {editingRoleMemberId === member.userId ? (
                                        editingRoleValue === 'other' ? (
                                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                            <TextField
                                              size="small"
                                              value={editingRoleInput}
                                              onChange={(e) => setEditingRoleInput(e.target.value)}
                                              onBlur={() => handleRoleBlur(member)}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleRoleBlur(member);
                                                if (e.key === 'Escape') {
                                                  setEditingRoleMemberId(null);
                                                  setEditingRoleInput('');
                                                }
                                              }}
                                              autoFocus
                                              sx={{ width: 140 }}
                                            />
                                          </Box>
                                        ) : (
                                          <FormControl size="small" sx={{ minWidth: 120 }}>
                                            <InputLabel>{t('role')}</InputLabel>
                                            <Select
                                              size="small"
                                              value={editingRoleValue === member.userId ? editingRoleInput : (member.role || 'viewer')}
                                              label={t('role')}
                                              onChange={(e) => { const val = e.target.value; setEditingRoleValue(val); if (val === 'other') { setEditingRoleInput(member.role || ''); editingOtherRef.current = true; } else { setEditingRoleInput(''); handleSaveRole(member, val); } }}
                                            >
{getResourceRoles(resource?.type || 'material')
                                                  .filter((role) => !isForbiddenRole(role.value, 'resource'))
                                                  .map((role) => (
                                                    <MenuItem key={role.value} value={role.value}>
                                                      {role.label}
                                                    </MenuItem>
                                                  ))}
                                              </Select>
                                          </FormControl>
                                        )
                                      ) : (
                                        <Chip
                                          label={getResourceRoleLabel(member.role || 'viewer', resource?.type || 'material')}
                                          size="small"
                                          color={roleColorMap[String(member.role || '').toLowerCase()] || 'default'}
                                          variant="outlined"
                                          onClick={() => handleStartEditRole(member)}
                                          sx={{ cursor: 'pointer' }}
                                        />
                                      )}
                                    </TableCell>
                                    <TableCell>
                                      {canChangeMasking ? (
                                        <FormControl size="small" variant="standard">
                                          <Select
                                            value={masking}
                                            onChange={(e) =>
                                              handleUpdateMemberMasking(member, e.target.value)
                                            }
                                            displayEmpty
                                            inputProps={{ 'aria-label': 'Without label' }}
                                          >
                                            <MenuItem value="public">{t('masking_public')}</MenuItem>
                                            <MenuItem value="private">{t('masking_private')}</MenuItem>
                                            <MenuItem value="rejected">{t('masking_rejected')}</MenuItem>
                                          </Select>
                                        </FormControl>
                                      ) : (
                                        <Chip
                                          label={t(masking) || masking}
                                          size="small"
                                          color={maskingColorMap[member.assignment?.masking || 'private'] || 'default'}
                                          variant="outlined"
                                          icon={maskingIconMap[member.assignment?.masking || 'private'] ? <MaskingIcon fontSize="small" /> : undefined}
                                        />
                                      )}
                                     </TableCell>
                                     {canManageResourceUsers && (
                                       <TableCell align="right">
                                         {String(member.role || '').toLowerCase() === 'provider' && (
                                           <IconButton
                                             size="small"
                                             color="warning"
                                             onClick={() => { setShowTransferDialog(true); }}
                                             title={t('transfer_ownership')}
                                             aria-label={t('transfer_ownership')}
                                             disabled={!canManageResourceUsers}
                                           >
                                             <WorkspacesRoundedIcon fontSize="small" />
                                           </IconButton>
                                         )}
                                         <IconButton
                                           size="small"
                                           color="error"
                                           onClick={() => handleDeleteTeamMember(member)}
                                           title={t('delete')}
                                           aria-label={t('delete')}
                                           disabled={!canManageResourceUsers}
                                         >
                                           <DeleteRoundedIcon fontSize="small" />
                                         </IconButton>
                                       </TableCell>
                                     )}
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )
                    ) : (
                      <Box sx={{ textAlign: 'center', py: 4, border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('project_detail_no_team_members')}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </TabPanel>

                {(canManageResourceUsers || resource?.listing_status === 'for_sale' || marketplaceTabOpened) && (
                  <TabPanel value={tabValue} index={3}>
                    {resource ? (
                      <Box sx={{ width: '100%' }}>
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: { xs: 'stretch', md: 'center' },
                            flexDirection: { xs: 'column', md: 'row' },
                            mb: { xs: 2, md: 3 },
                            gap: { xs: 1.5, md: 0 },
                          }}
                        >
                          <Typography variant="h6" sx={detailEditHeadingSx}>
                            {t('marketplace_tab')}
                           </Typography>

                           <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
                             {!editingListing && canManageResourceUsers && (
                               <Button
                                 size="small"
                                 variant="outlined"
                                 startIcon={<EditRoundedIcon />}
                                 onClick={handleStartEditListing}
                                 sx={detailEditTriggerButtonSx}
                               >
                                 {t('edit')}
                               </Button>
                             )}
                           </Box>
                         </Box>

                       {editingListing ? (
                        <Card variant="outlined" sx={{ width: '100%', maxWidth: { xs: '100%', md: 700 }, borderColor: 'divider' }}>
                          <CardContent>
                            <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                              <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
                                <FormControl size="small" fullWidth sx={detailEditFieldSx}>
                                  <InputLabel>{t('marketplace_status_label')}</InputLabel>
                                  <Select
                                    value={editListingStatus}
                                    label={t('marketplace_status_label')}
                                    onChange={(e) => setEditListingStatus(e.target.value)}
                                    disabled={savingListing}
                                  >
                                    <MenuItem value="for_sale">{t('marketplace_status_for_sale')}</MenuItem>
                                    <MenuItem value="not_for_sale">{t('marketplace_status_not_for_sale')}</MenuItem>
                                  </Select>
                                </FormControl>
                              </Grid>
                              <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
                                <TextField
                                  label={t('marketplace_price')}
                                  type="number"
                                  size="small"
                                  fullWidth
                                  value={editListingPrice ?? ''}
                                  onChange={(e) => setEditListingPrice(e.target.value ? Number(e.target.value) : null)}
                                  inputProps={{ min: 0, step: 'any' }}
                                  disabled={savingListing}
                                  sx={detailEditFieldSx}
                                />
                              </Grid>
                              <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
                                <FormControl size="small" fullWidth sx={detailEditFieldSx}>
                                  <InputLabel>{t('marketplace_currency')}</InputLabel>
                                  <Select
                                    value={editListingCurrency}
                                    label={t('marketplace_currency')}
                                    onChange={(e) => setEditListingCurrency(e.target.value)}
                                    disabled={savingListing}
                                  >
                                    <MenuItem value="USD">USD</MenuItem>
                                    <MenuItem value="EUR">EUR</MenuItem>
                                    <MenuItem value="GBP">GBP</MenuItem>
                                    <MenuItem value="IRR">IRR</MenuItem>
                                    <MenuItem value="USDT">USDT</MenuItem>
                                  </Select>
                                </FormControl>
                              </Grid>
                              <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
                                <TextField
                                  label={t('marketplace_offered_count_label')}
                                  type="number"
                                  size="small"
                                  fullWidth
                                  value={editOfferedCount}
                                  onChange={(e) => {
                                    const offered = e.target.value ? Number(e.target.value) : 0;
                                    setEditOfferedCount(offered);
                                    setEditAvailableCount(Math.max(0, offered - (resource.sold_count ?? 0) - (resource.reserved_count ?? 0)));
                                  }}
                                  inputProps={{ min: 0, step: 1 }}
                                  disabled={savingListing}
                                  sx={detailEditFieldSx}
                                />
                              </Grid>
                              <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
                                <TextField
                                  label={t('marketplace_available_count_label')}
                                  type="number"
                                  size="small"
                                  fullWidth
                                  value={editAvailableCount}
                                  onChange={(e) => {
                                    const available = e.target.value ? Number(e.target.value) : 0;
                                    setEditAvailableCount(available);
                                    setEditOfferedCount(available + (resource.sold_count ?? 0) + (resource.reserved_count ?? 0));
                                  }}
                                  inputProps={{ min: 0, step: 1 }}
                                  disabled={savingListing}
                                  sx={detailEditFieldSx}
                                />
                              </Grid>
                              <Grid item xs={12} sx={{ minWidth: 0 }}>
                                <TextField
                                  label={t('marketplace_listing_notes_label')}
                                  size="small"
                                  fullWidth
                                  value={editListingNotes}
                                  onChange={(e) => setEditListingNotes(e.target.value)}
                                  multiline
                                  minRows={3}
                                  disabled={savingListing}
                                  sx={detailEditTextareaSx}
                                />
                              </Grid>
                            </Grid>
                            <DetailEditActions
                              saving={savingListing}
                              cancelLabel={t('cancel')}
                              saveLabel={t('save')}
                              savingLabel={t('savingEllipsis')}
                              onSave={handleSaveListing}
                              onCancel={handleCancelEditListing}
                            />
                          </CardContent>
                        </Card>
                      ) : (
                        <Box>
                          <Card variant="outlined" sx={{ mb: 2 }}>
                            <CardContent>
                              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
                                <Chip
                                  label={t(`marketplace_status_${resource.listing_status}`) || resource.listing_status}
                                  color={listingStatusColorMap[resource.listing_status || 'not_for_sale'] || 'default'}
                                  size="small"
                                  variant="outlined"
                                />
                                {resource.listing_price != null && Number(resource.listing_price) > 0 && (
                                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    {formatNumber(Number(resource.listing_price))} {resource.listing_currency || 'USD'}
                                  </Typography>
                                )}
                              </Box>
                              {resource.listing_notes && (
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                  {resource.listing_notes}
                                </Typography>
                              )}
                              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`${t('marketplace_offered_label')}: ${marketplaceOfferedCount}`}
                                />
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`${t('marketplace_available_label')}: ${marketplaceAvailableCount}`}
                                />
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`${t('marketplace_sold_label')}: ${transactionSoldCount}`}
                                />
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`${t('marketplace_reserved_label')}: ${transactionReservedCount}`}
                                />
                              </Box>
                              {/* Transaction History Section */}
                              <Card variant="outlined" sx={{ mb: 2 }}>
                                <CardContent>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
<Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                        {t('marketplace_transaction_history')} ({formatNumber(transactions.length)})
                                      </Typography>
</Box>
{transactions.length > 0 ? (
                                    <TableContainer sx={{ overflowX: 'auto' }}>
                                      <Table size="small">
                                        <TableHead>
                                           <TableRow>
                                             <TableCell>
                                               {t('marketplace_buyer')}
                                             </TableCell>
                                             <TableCell>{t('masking', { defaultValue: 'Name masking' })}</TableCell>
                                             <TableCell>{t('marketplace_status')}</TableCell>
                                             <TableCell>{t('marketplace_quantity')}</TableCell>
                                             <TableCell>{t('marketplace_price')}</TableCell>
                                             <TableCell>{t('marketplace_notes')}</TableCell>
                                             <TableCell>{t('marketplace_created_at')}</TableCell>
                                             {canManageResourceUsers ? <TableCell>{t('actions')}</TableCell> : null}
                                           </TableRow>
                                         </TableHead>
                                         <TableBody>
                                           {transactions.filter((tx) => {
                                             const isCurrentBuyer = Boolean(tx.buyer_id && String(tx.buyer_id) === String(currentUserId));
                                             const viewerIsAdmin = ['admin', 'superadmin'].includes(String(user?.role || '').toLowerCase());
                                             return viewerIsAdmin || canManageResourceUsers || isCurrentBuyer;
                                           }).map((tx) => {
                                             const buyerUser = tx.buyer_id ? userLookup.get(String(tx.buyer_id)) : undefined;
                                             const isCurrentBuyer = Boolean(tx.buyer_id && String(tx.buyer_id) === String(currentUserId));
                                             const txMasking = tx.buyer_masking || 'private';
                                             const viewerIsAdmin = ['admin', 'superadmin'].includes(String(user?.role || '').toLowerCase());
                                              const canViewBuyerName = txMasking === 'public' || isCurrentBuyer || viewerIsAdmin ||
                                                (['private'].includes(txMasking) && canManageResourceUsers);
                                              const buyerMaskPlaceholder = txMasking === 'private'
                                               ? t('pending')
                                               : txMasking === 'rejected'
                                                 ? t('rejected')
                                                 : t('marketplace_buyer');
                                             const buyerName = tx.buyer_id
                                               ? canViewBuyerName
                                                  ? getUserDisplayName(buyerUser, tx.buyer_id)
                                                 : buyerMaskPlaceholder
                                               : tx.status === 'reserved'
                                                 ? t('marketplace_reserved_item')
                                                 : t('marketplace_direct_sale');
                                             const isEditing = editingSoldItem === tx.id;
                                             const edits = soldItemEdits[tx.id] || {};
                                             return (
                                               <TableRow
                                                 key={tx.id}
                                                 hover={canManageResourceUsers}
                                               >
                                                 <TableCell>{buyerName}</TableCell>
                                                 <TableCell>
                                                   {isCurrentBuyer || canManageResourceUsers ? (
                                                     <FormControl size="small" variant="standard" sx={{ minWidth: 110 }}>
                                                       <Select
                                                         value={txMasking}
                                                         onChange={(event) => handleUpdateBuyerGroupMasking(
                                                           [tx],
                                                            event.target.value as 'public' | 'private' | 'rejected'
                                                         )}
                                                         inputProps={{ 'aria-label': t('masking', { defaultValue: 'Name visibility' }) }}
                                                       >
                                                          <MenuItem value="public">{t('public')}</MenuItem>
                                                          <MenuItem value="private">{t('private')}</MenuItem>
                                                          <MenuItem value="rejected">{t('rejected')}</MenuItem>
                                                       </Select>
                                                     </FormControl>
                                                   ) : <Typography variant="body2" color="text.secondary">{t(txMasking) || txMasking}</Typography>}
                                                 </TableCell>
<TableCell>
                                                    <Chip
                                                      label={t(`marketplace_status_${tx.status}`) || tx.status}
                                                      size="small"
                                                      variant="outlined"
                                                    />
</TableCell>
{tx.status === 'reserved' ? (
                                                    <TableCell onDoubleClick={() => canManageResourceUsers && handleEditSoldCell(tx.id, 'reserved', Number(tx.quantity ?? 1))} sx={{ cursor: canManageResourceUsers ? 'pointer' : undefined }}>
                                                      {isEditing && editingSoldCell === 'reserved' ? (
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                                                          <TextField autoFocus size="small" type="number" value={edits.reservedQuantity ?? Number(tx.quantity ?? 1)}
                                                            onChange={(event) => setSoldItemEdits((prev) => ({ ...prev, [tx.id]: { ...prev[tx.id], reservedQuantity: event.target.value ? Number(event.target.value) : 0 } }))}
                                                            inputProps={{ min: 1, step: 1 }} sx={{ width: 100 }} />
                                                          <IconButton size="small" color="primary" aria-label={t('save')} onClick={() => handleUpdateSoldItem(tx.id)} disabled={savingSoldItem === tx.id}>
                                                            {savingSoldItem === tx.id ? <CircularProgress size={16} /> : <CheckIcon fontSize="small" />}
                                                          </IconButton>
                                                          <IconButton size="small" aria-label={t('cancel')} onClick={() => handleCancelEditSoldItem(tx.id)} disabled={savingSoldItem === tx.id}><CloseRoundedIcon fontSize="small" /></IconButton>
                                                        </Box>
                                                      ) : formatNumber(Number(tx.quantity ?? 1)) }
                                                    </TableCell>
                                                  ) : (
                                                    <TableCell>{formatNumber(Number(tx.quantity ?? 1))}</TableCell>
                                                  )}
<TableCell>
                                                    {tx.price != null ? `${formatNumber(Number(tx.price))} ${tx.currency || 'USD'}` : '-'}
                                                  </TableCell>
                                                  <TableCell onDoubleClick={() => canManageResourceUsers && handleEditSoldCell(tx.id, 'notes', getTransactionNote(tx.notes))} sx={{ cursor: canManageResourceUsers ? 'pointer' : undefined }}>
                                                   {isEditing && editingSoldCell === 'notes' ? (
                                                     <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                                                       <TextField autoFocus size="small" fullWidth value={edits.notes ?? getTransactionNote(tx.notes)}
                                                         onChange={(event) => setSoldItemEdits((prev) => ({ ...prev, [tx.id]: { ...prev[tx.id], notes: event.target.value } }))} />
                                                       <IconButton size="small" color="primary" aria-label={t('save')} onClick={() => handleUpdateSoldItem(tx.id)} disabled={savingSoldItem === tx.id}>
                                                         {savingSoldItem === tx.id ? <CircularProgress size={16} /> : <CheckIcon fontSize="small" />}
                                                       </IconButton>
                                                       <IconButton size="small" aria-label={t('cancel')} onClick={() => handleCancelEditSoldItem(tx.id)} disabled={savingSoldItem === tx.id}><CloseRoundedIcon fontSize="small" /></IconButton>
                                                     </Box>
                                                   ) : getTransactionNote(tx.notes) || '-' }
                                                 </TableCell>
<TableCell>
                                                    {tx.created_at ? toDisplayDate(tx.created_at) : '-'}
                                                  </TableCell>
                                                  {canManageResourceUsers ? (
                                    <TableCell align={isRTL ? 'right' : 'left'}>
                                                      <IconButton size="small" color="error" aria-label={t('delete')} onClick={() => handleDeleteTransaction(tx.id)} disabled={savingSoldItem === tx.id}>
                                                        {savingSoldItem === tx.id ? <CircularProgress size={16} /> : <DeleteRoundedIcon fontSize="small" />}
                                                      </IconButton>
                                                    </TableCell>
                                                  ) : null}
                                               </TableRow>
                                             );
                                           })}
                                         </TableBody>
                                       </Table>
                                     </TableContainer>
                                   ) : (
                                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                                      {t('no_items')}
                                    </Typography>
                                  )}
                                </CardContent>
                              </Card>

                              {resource.listing_status === 'for_sale' && (
                              <>
                              {/* Available Section */}
                              <Card variant="outlined">
                                <CardContent>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                      {t('marketplace_available')}
                                    </Typography>
                                  </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    {editingAvailableCount ? (
                                      <>
                                        <TextField
                                          autoFocus
                                          size="small"
                                          type="number"
                                          value={availableCountDraft}
                                          onChange={(event) => setAvailableCountDraft(event.target.value)}
                                          onKeyDown={(event) => {
                                            if (event.key === 'Enter') handleSaveAvailableCount();
                                            if (event.key === 'Escape') setEditingAvailableCount(false);
                                          }}
                                          inputProps={{ min: 0, step: 1 }}
                                          disabled={savingAvailableCount}
                                          sx={{ width: 110 }}
                                        />
                                        <IconButton size="small" color="primary" aria-label={t('save')} onClick={handleSaveAvailableCount} disabled={savingAvailableCount}>
                                          {savingAvailableCount ? <CircularProgress size={16} /> : <CheckIcon fontSize="small" />}
                                        </IconButton>
                                        <IconButton size="small" aria-label={t('cancel')} onClick={() => setEditingAvailableCount(false)} disabled={savingAvailableCount}>
                                          <CloseRoundedIcon fontSize="small" />
                                        </IconButton>
                                      </>
                                    ) : (
                                      <Typography
                                        variant="body1"
                                        sx={{ fontWeight: 600, cursor: canManageResourceUsers ? 'text' : 'default' }}
                                        onDoubleClick={() => {
                                          if (!canManageResourceUsers) return;
                                          setAvailableCountDraft(String(Math.max(0, Number(resource.available_count ?? 0))));
                                          setEditingAvailableCount(true);
                                        }}
                                        title={canManageResourceUsers ? t('double_click_to_edit') : undefined}
                                      >
                                        {t('amount')}: {Math.max(0, Number(resource.available_count ?? 0))}
                                      </Typography>
                                    )}
                                    {canManageResourceUsers && !editingAvailableCount && (
                                      <IconButton size="small" aria-label={t('add')} title={t('add')} onClick={handleAddToAvailable} disabled={savingListing}>
                                        <AddRoundedIcon fontSize="small" />
                                      </IconButton>
                                    )}
                                  </Box>
                                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                    {resource.listing_status === 'for_sale' && Number(resource.available_count ?? 0) > 0 && (
                                      <Button
                                        size="small"
                                        variant="outlined"
                                        disabled={savingAvailableItem !== null || savingListing}
                                        onClick={() => {
                                          setAvailableActionTarget({ index: 0, action: 'reserve' });
                                          setAvailableActionBuyerId(canManageResourceUsers ? '' : currentUserId);
                                          setAvailableActionQuantity('1');
                                        }}
                                      >
                                        {t('marketplace_reserve')}
                                      </Button>
                                    )}
                                    {resource.listing_status === 'for_sale' && Number(resource.available_count ?? 0) > 0 && canManageResourceUsers && (
                                      <>
                                        <Button
                                          size="small"
                                          variant="outlined"
                                          disabled={savingAvailableItem !== null || Number(resource.available_count ?? 0) < 1}
                                          onClick={() => {
                                            setAvailableActionTarget({ index: 0, action: 'sell' });
                                            setAvailableActionBuyerId('');
                                            setAvailableActionQuantity('1');
                                            setAvailableActionAmount('1');
                                          }}
                                        >
                                          {t('marketplace_buy')}
                                        </Button>
                                      </>
                                    )}
                                  </Box>
                                </Box>
                            </CardContent>
                          </Card>
                              </>
                              )}

                        </CardContent>
                      </Card>

                        </Box>
                      )}
                    </Box>
                  ) : null
                }
              </TabPanel>
            )}

            {canManageResourceUsers && (
                      <TabPanel value={tabValue} index={canManageResourceUsers || resource?.listing_status === 'for_sale' ? 4 : 3}>
                    <ContentAccessTab
                    contentType="resource"
                    contentId={resource.id}
                    contentName={resource.title || ''}
                    heading={t('content_access_tab')}
                    showMembersTab={false}
                    visibility={resource.visibility}
                    onVisibilityChanged={handleVisibilityChange}
                    status={resource.status}
                    onStatusChanged={handleStatusChange}
                    assignments={team.map((u) => ({
                      id: u.id || u.userId,
                      userId: u.userId,
                      targetUserId: u.userId,
                      targetEmail: u.email || '',
                      role: u.role,
                      masking: (u.assignment?.masking || 'private') as ContentAssignment['masking'],
                      displayName: getUserDisplayName(u, 'Unknown'),
                      isCreator: String(u.role || '').toLowerCase() === 'provider',
                      status: u.assignment?.status || 'pending',
                    }))}
                     acl={normalizeAcl(resource.acl)}
                     canEdit={canManageResourceUsers}
                    onAssignmentAdded={async () => {
                      const updated = await resourceService.getResource(resource.id);
                      if (updated?.users) setTeam(updated.users);
                    }}
                    onAssignmentRemoved={async () => {
                      const updated = await resourceService.getResource(resource.id);
                      if (updated?.users) setTeam(updated.users);
                    }}
                    onAssignmentMaskingChanged={async () => {
                      const updated = await resourceService.getResource(resource.id);
                      if (updated?.users) setTeam(updated.users);
                    }}
                    onAclChanged={async () => {
                      const updated = await resourceService.getResource(resource.id);
                      if (updated?.acl) setResource({ ...resource, acl: updated.acl });
                    }}
                  />
                </TabPanel>
              )}
           </Card>

          {showAddUserDialog && (
            <Dialog
              open={showAddUserDialog}
              onClose={() => setShowAddUserDialog(false)}
              maxWidth="sm"
              fullWidth
              PaperProps={{ sx: { m: { xs: 0.5, sm: 1 } } }}
            >
               <DialogTitle sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>{t('project_detail_add_member')}</DialogTitle>
             <DialogContent>
               <Box sx={{ pt: 2 }}>
                 <Box sx={{ mb: 2 }}>
                    <EntityAutocomplete
                      entityType="user"
                      onSelect={(user) => {
                        setSelectedUserForAdd(user);
                      }}
                      onValueChange={() => {
                        setSelectedUserForAdd(null);
                      }}
                       inputName="no-autofill-resource-member"
                       placeholder={t('searchUserPlaceholder')}
                       showAllOnFocus={true}
                       allowCreate={true}
                       roleLabel={t('role')}
                      allUsers={allUsers}
                      createEndpoint="/users/create-placeholder"
                      createPayload={{ role: 'user', entityType: t('resource'), entityName: resource.title || resource.resourcename || '', roleLabel: newUserRole === 'other' ? newUserCustomRole : getResourceRoleLabel(newUserRole, resource?.type || 'material') }}
                       label={t('name')}
                      variant="outlined"
                    />
                  </Box>
                    <Box sx={{ mb: 2 }}>
                      <FormControl fullWidth size="small">
                         <InputLabel shrink>{t('role')}</InputLabel>
                        <Select
                          value={newUserRole}
                           label={t('role')}
                          onChange={(e) => {
                            setNewUserRole(e.target.value);
                            if (e.target.value !== 'other') {
                              setNewUserCustomRole('');
                            }
                          }}
                        >
                          {getResourceRoles(resource?.type || 'material')
                          .filter((role) => !isForbiddenRole(role.value, 'resource'))
                          .map((role) => (
                            <MenuItem key={role.value} value={role.value}>{role.label}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      {newUserRole === 'other' && (
                      <TextField
                        margin="dense"
                        label={t('customRole')}
                        fullWidth
                        size="small"
                        value={newUserCustomRole}
                        onChange={(e) => setNewUserCustomRole(e.target.value)}
                         placeholder={t('customRolePlaceholder')}
                        InputLabelProps={{ shrink: true }}
                      />
                    )}
                    {newUserRole === 'other' && newUserCustomRoleForbidden && (
                      <Typography color="error" variant="caption" display="block" sx={{ mt: 0.5 }}>
                        {t('roleNotAllowed')}
                      </Typography>
                    )}
                  </Box>
               </Box>
             </DialogContent>
             <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
               <Button onClick={() => setShowAddUserDialog(false)} disabled={savingUser}>
                  {t('cancel')}
               </Button>
               <Button
                 onClick={handleAddUser}
                 variant="contained"
disabled={
                  savingUser ||
                  !selectedUserForAdd ||
                  !newUserRole.trim() ||
                  (newUserRole.trim() === 'other' && !newUserCustomRole.trim()) ||
                  newUserCustomRoleForbidden
                }
               >
                  {savingUser ? t('addingEllipsis') : t('add')}
               </Button>
             </DialogActions>
           </Dialog>
         )}

           {showUploadDocsDialog && (
              <Dialog open={showUploadDocsDialog} onClose={() => { setShowUploadDocsDialog(false); setDocumentTitle(''); setDocumentDescription(''); setDocumentVisibility('public'); setDocumentTitleError(''); }} maxWidth="sm" fullWidth PaperProps={{ sx: { m: { xs: 0.5, sm: 1 } } }}>
              <DialogTitle sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>
                {editingDocumentId
                  ? t('project_detail_edit_document')
                  : t('add_document')}
              </DialogTitle>
             <DialogContent>
               <Box sx={{ pt: 2 }}>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      label={t('document_title')}
                      size="small"
                      fullWidth
                      value={documentTitle}
                      onChange={(e) => {
                        setDocumentTitle(e.target.value);
                        if (documentTitleError) setDocumentTitleError('');
                      }}
                       placeholder={t('document_title_placeholder')}
                      error={!!documentTitleError}
                      helperText={documentTitleError || ' '}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                       label={t('document_description')}
                      size="small"
                      fullWidth
                      multiline
                      rows={2}
                      value={documentDescription}
                      onChange={(e) => setDocumentDescription(e.target.value)}
                       placeholder={t('document_description_placeholder')}
                      InputLabelProps={{ shrink: true }}
                    />
                   </Box>
                    <Box sx={{ mb: 2 }}>
                      <FormControl fullWidth size="small">
                        <InputLabel shrink>{t('visibility')}</InputLabel>
                        <Select
                          value={documentVisibility}
                          label={t('visibility')}
                          onChange={(e) => setDocumentVisibility(e.target.value)}
                        >
                          <MenuItem value="public">{t('public')}</MenuItem>
                          <MenuItem value="private">{t('private')}</MenuItem>
                          <MenuItem value="restricted">{t('restricted')}</MenuItem>
                          <MenuItem value="hidden">{t('hidden')}</MenuItem>
                       </Select>
                     </FormControl>
                   </Box>
                  <Box sx={{ mb: 2 }}>
                    <input
                      accept="*/*"
                      id="resource-document-file-input"
                      type="file"
                      style={{ display: 'none' }}
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        setSelectedFiles(files);
                      }}
                    />
                    <label htmlFor="resource-document-file-input">
                      <Button
                        variant="outlined"
                        component="span"
                        fullWidth
                        startIcon={<AddRoundedIcon />}
                      >
                        {selectedFiles.length > 0 ? `${formatNumber(selectedFiles.length)} file(s) selected` : t('select_file')}
                      </Button>
                    </label>
                  </Box>
               </Box>
             </DialogContent>
             <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
                <Button
                  onClick={() => {
                    setShowUploadDocsDialog(false);
                    setSelectedFiles([]);
                    setDocumentTitle('');
                    setDocumentDescription('');
                    setDocumentVisibility('public');
                    setEditingDocumentId(null);
                    setDocumentTitleError('');
                  }}
                >
                  {t('cancel')}
               </Button>
               <Button onClick={handleUploadDocuments} variant="contained" disabled={selectedFiles.length === 0 || !documentTitle.trim()}>
                  {t('save')}
               </Button>
             </DialogActions>
           </Dialog>
         )}

           {showUploadImagesDialog && (
             <Dialog open={showUploadImagesDialog} onClose={() => setShowUploadImagesDialog(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { m: { xs: 0.5, sm: 1 } } }}>
               <DialogTitle sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>{t('upload_images')}</DialogTitle>
              <DialogContent>
                <Box sx={{ pt: 2 }}>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileSelect}
                    accept="image/*"
                  />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {formatNumber(selectedFiles.length)} file(s) selected
                  </Typography>
                </Box>
              </DialogContent>
             <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
               <Button onClick={() => setShowUploadImagesDialog(false)}>{t("cancel")}</Button>
               <Button onClick={handleUploadImages} variant="contained">{t("upload")}</Button>
             </DialogActions>
           </Dialog>
         )}

          <Dialog open={showTransferDialog} onClose={() => setShowTransferDialog(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { m: { xs: 0.5, sm: 1 } } }}>
            <DialogTitle sx={{ pb: 1, fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>{t('transfer_resource_provider')}</DialogTitle>
           <DialogContent sx={{ pt: 2 }}>
             <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
              <Typography variant="body2" color="text.secondary">
                 {t('transfer_ownership_warning')}
              </Typography>
               <EntityAutocomplete
                 entityType="user"
                 onSelect={(entity) => {
                   console.log('[EntityAutocomplete] selected entity:', entity);
                   let targetId = '';
                   if (entity?.id && String(entity.id).trim()) {
                     targetId = String(entity.id).trim();
                   } else if (entity?.email && String(entity.email).trim()) {
                     targetId = String(entity.email).trim();
                   } else if (entity?.username && String(entity.username).trim()) {
                     targetId = String(entity.username).trim();
                   }
                   setTransferTargetUserId(targetId);
                 }}
                inputName="no-autofill-transfer-resource"
                 placeholder={t('searchUserPlaceholder')}
                showAllOnFocus={true}
                allowCreate={true}
                allUsers={allUsers}
                fetchEndpoint="/users/public"
                createEndpoint="/users/create-placeholder"
                createPayload={{ role: 'user', entityType: t('resource'), entityName: resource.title || resource.resourcename || '', roleLabel: t('owner') }}
              />
            </Box>
          </DialogContent>
          <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
             <Button onClick={() => { setShowTransferDialog(false); setTransferTargetUserId(''); }}>{t('cancel')}</Button>
            <Button variant="contained" onClick={handleTransferOwnership} disabled={isTransferring || !transferTargetUserId}>
              {isTransferring ? <CircularProgress size={20} /> : t('transfer')}
            </Button>
          </DialogActions>
         </Dialog>
          <Dialog open={deleteConfirmOpen} onClose={() => { setDeleteConfirmOpen(false); setDeleteTarget(null); }} maxWidth="xs" fullWidth PaperProps={{ sx: { m: { xs: 0.5, sm: 1 } } }}>
             <DialogTitle sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' } }}>{t('confirmDeleteTitle')}</DialogTitle>
            <DialogContent sx={{ pt: 2 }}>
              <Typography variant="body2" color="text.secondary">
                 {t('confirmDelete')}
                {deleteTarget?.name ? ` ${deleteTarget.name}` : ''}
               </Typography>
            </DialogContent>
           <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
             <Button onClick={() => { setDeleteConfirmOpen(false); setDeleteTarget(null); }} disabled={deleteLoading}>
                {t('common_cancel')}
             </Button>
             <Button onClick={handleDeleteTeamMemberConfirm} color="error" variant="contained" disabled={deleteLoading}>
                {deleteLoading ? <CircularProgress size={20} /> : t('delete')}
             </Button>
           </DialogActions>
</Dialog>

          <Dialog
            open={!!availableActionTarget}
            onClose={() => {
              if (savingAvailableItem === null) {
                setAvailableActionTarget(null);
                setAvailableActionBuyerId('');
                setAvailableActionQuantity('1');
              }
            }}
            maxWidth="xs"
            fullWidth
          >
            <DialogTitle>
              {availableActionTarget?.action === 'reserve'
                ? t('marketplace_reserve')
                : t('marketplace_sell')}
            </DialogTitle>
            <DialogContent>
              {availableActionTarget && (
                <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                  <InputLabel id="available-item-buyer-label">{t('marketplace_buyer')}</InputLabel>
                  <Select
                    labelId="available-item-buyer-label"
                    value={availableActionBuyerId}
                    label={t('marketplace_buyer')}
                    disabled={availableActionTarget.action === 'reserve' && !canManageResourceUsers}
                    onChange={(event) => setAvailableActionBuyerId(event.target.value)}
                  >
                    {availableActionTarget.action === 'reserve' && !canManageResourceUsers ? (
                      <MenuItem value={currentUserId}>
                        {getUserDisplayName(userLookup.get(currentUserId) || user, currentUserId)}
                      </MenuItem>
                    ) : allUsers
                        .filter((candidate) =>
                          String(candidate.id) !== String(resource?.creator_id || '') &&
                          String(candidate.id) !== String(getProviderId(resource as Resource) || '')
                        )
                        .map((candidate) => (
                          <MenuItem key={candidate.id} value={candidate.id}>
                            {getUserDisplayName(candidate, candidate.id)}
                          </MenuItem>
                        ))}
                  </Select>
                </FormControl>
              )}
              {availableActionTarget?.action === 'reserve' && (
                <TextField
                  fullWidth
                  type="number"
                  size="small"
                  label={t('amount')}
                  value={availableActionQuantity}
                  onChange={(event) => setAvailableActionQuantity(event.target.value)}
                  required
                  inputProps={{ min: 1, max: Number(resource?.available_count ?? 0), step: 1 }}
                  sx={{ mt: 1 }}
                />
              )}
              {availableActionTarget?.action === 'sell' && (
                <TextField
                  fullWidth
                  type="number"
                  size="small"
                  label={t('amount')}
                  value={availableActionAmount}
                  onChange={(event) => setAvailableActionAmount(event.target.value)}
                  required
                  inputProps={{ min: 0, step: 'any' }}
                  sx={{ mt: 2 }}
                />
              )}
              {(availableActionTarget?.action === 'sell' || (availableActionTarget?.action === 'reserve' && canManageResourceUsers)) && allUsers.filter((candidate) =>
                String(candidate.id) !== String(resource?.creator_id || '') &&
                String(candidate.id) !== String(getProviderId(resource as Resource) || '')
              ).length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {t('marketplace_no_buyers')}
                </Typography>
              )}
            </DialogContent>
            <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
              <Button
                onClick={() => {
                  setAvailableActionTarget(null);
                  setAvailableActionBuyerId('');
                  setAvailableActionQuantity('1');
                  setAvailableActionAmount('');
                }}
                disabled={savingAvailableItem !== null}
              >
                {t('cancel')}
              </Button>
              <Button
                variant="contained"
                disabled={
                  savingAvailableItem !== null ||
                  !availableActionTarget ||
                  (availableActionTarget?.action === 'sell' && (
                    !availableActionBuyerId ||
                    availableActionAmount.trim() === '' ||
                    !Number.isFinite(Number(availableActionAmount)) ||
                    Number(availableActionAmount) < 0
                  )) ||
                  (availableActionTarget?.action === 'reserve' && (
                    (canManageResourceUsers && !availableActionBuyerId) ||
                    !Number.isInteger(Number(availableActionQuantity)) ||
                    Number(availableActionQuantity) < 1 ||
                    Number(availableActionQuantity) > Number(resource?.available_count ?? 0)
                  ))
                }
                onClick={() => availableActionTarget && handleAvailableItemAction(
                  availableActionTarget.index,
                  availableActionTarget.action,
                  availableActionBuyerId,
                  availableActionTarget.action === 'reserve' ? Number(availableActionQuantity) : Number(availableActionAmount),
                  availableActionTarget.action === 'sell' ? Number(resource?.listing_price ?? 0) : undefined,
                )}
              >
                {savingAvailableItem !== null
                  ? <CircularProgress size={18} />
                  : availableActionTarget?.action === 'reserve'
                    ? t('marketplace_reserve')
                    : t('marketplace_sell')}
              </Button>
            </DialogActions>
          </Dialog>

          <CreatePost
            open={createPostOpen}
            onClose={() => setCreatePostOpen(false)}
            entityId={id}
            entityType="resource"
            entityCoverImage={resource?.cover_image_url || coverPreview}
            entityMediaUrls={resource?.image_album || []}
            defaultContent={resource?.resourcename || resource?.name || resource?.title}
          />
        </Box>
      </Container>
    );
  };

  export default ResourceDetails;






