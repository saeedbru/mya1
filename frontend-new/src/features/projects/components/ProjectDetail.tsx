import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Divider,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Collapse,
  Grid,
} from '@mui/material';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  AddRounded as AddRoundedIcon,
  Public as PublicIcon,
  Lock as LockIcon,
  Block as RejectedIcon,
  Schedule as PendingIcon,
  Link as LinkIcon,
  Favorite as LikeIcon,
  FavoriteBorder as LikeBorderIcon,
  Comment as CommentIcon,
  DynamicFeedRounded as PostIcon,
  LocalOffer as MarketplaceIcon,
  WorkspacesRounded as WorkspacesRoundedIcon,
} from '@mui/icons-material';
import { useParams, Link, useSearchParams, useNavigate } from 'react-router-dom';
import projectService from '../services/project.service';
import activityService from '../../activities/services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { useProjectStore } from '../store/project.store';
import { Project, ProjectTeamMember } from '../types/project.types';
import { Activity } from '../../activities/types/activity.types';
import { UserProfile } from '../../../features/users/types/user.types';
import { Resource } from '../../resources/types/resource.types';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import AddResourceModal from '../../resources/components/AddResourceModal';
import { useTranslation } from 'react-i18next';
import ErrorBoundary from '../../home/components/ErrorBoundary';
import {
  getTranslatedDomainLabel,
  getCurrentLanguage,
  tUI,
} from '../../../constants/projectDomainTranslations';
import { projectDomains } from '../../../constants/projectDomains';
import { getDomainRoles, getRoleLabelForDisplay } from '../../../constants/projectDomainRoles';
import MapAddressPicker from '../../../components/common/MapAddressPicker';
import { getStoredAuthToken, getStoredUser } from '../utils/authStorage';
import EntityComments from '../../../components/common/EntityComments';
import Timeline from './Timeline';
import ProjectWBS from './ProjectWBS';
import DocumentsTable from '../../../components/common/DocumentsTable';
import ViewCount from '../../../components/common/ViewCount';
import { getProjectDisplayName } from '../utils/projectName';
import ContentAccessTab from '../../shared/components/ContentAccessTab';
import { toDisplayDate } from '../../../utils/date';
import { apiFetch } from '../../../utils/api';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import { useUserStore } from '../../../features/users/store/user.store';
import AddActivityDialog from '../../../components/common/AddActivityDialog';
import ScheduleEditor from './ScheduleEditor';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import { useRTL } from '../../../contexts/RTLContext';
interface ProjectDocument {
  id: string;
  name?: string;
  title?: string;
  url?: string;
  description?: string;
  fileName?: string;
  file?: string;
  file_url?: string;
  fileSize?: number;
  file_size?: number;
  file_name?: string;
  size?: number;
  uploadedBy?: string;
  uploaded_by?: string;
  uploadedAt?: string;
  uploaded_at?: string;
  created_at?: string;
  status?: string;
  visibility?: string;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}
function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`project-tabpanel-${index}`}
      aria-labelledby={`project-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ px: { xs: 1, sm: 2 }, py: 1.5 }}>{children}</Box>}
    </div>
  );
}
const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isRTL } = useRTL();
  const { currentProject, setCurrentProject, addTeamMember } = useProjectStore();
  const [tabValue, setTabValue] = useState<number>(() => {
    const stored = sessionStorage.getItem('project-detail-tab');
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed)) return parsed;
    }
    const tab = searchParams.get('tab');
    if (tab === 'team') return 2;
    if (tab === 'media') return 4;
    return 0;
  });
  const [pendingOpenAddMember, setPendingOpenAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState<Record<string, string>>({});
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityMilestoneMap, setActivityMilestoneMap] = useState<Record<string, string | number>>({});
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [savingActivity, setSavingActivity] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationDraft, setLocationDraft] = useState<{
    address: string;
    location: { lat: number | null; lng: number | null };
  } | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [showWbs, setShowWbs] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDomain, setNewProjectDomain] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [originalCoverUrl, setOriginalCoverUrl] = useState<string>('');
  const [savingProject, setSavingProject] = useState(false);
  const [isAddResourceModalOpen, setIsAddResourceModalOpen] = useState(false);
  const [addResourceSource, setAddResourceSource] = useState<string>('deliverables');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name?: string } | null>(null);
  const normalizeAcl = (acl: Record<string, string[]>) => ({
    view: Array.isArray(acl?.view) ? acl.view : [],
    edit: Array.isArray(acl?.edit) ? acl.edit : [],
    delete: Array.isArray(acl?.delete) ? acl.delete : [],
  });

  const getImplementationMilestoneId = (): string => {
    const milestones = Array.isArray(currentProject?.schedule?.milestones)
      ? currentProject.schedule.milestones
      : [];
    const implementationNames = ['Implementation', 'اجرا'];
    const milestone = milestones.find((m: Record<string, unknown>) =>
      implementationNames.includes(String(m?.name || m?.title || ''))
    );
    return milestone?.id || '';
  };

  const updateActivityMilestoneMap = async (activityId: string, milestoneId: string | number | null | undefined) => {
    console.log('updateActivityMilestoneMap start', { activityId, milestoneId, hasCurrentProject: !!currentProject, schedule: currentProject?.schedule });
    if (!id || !currentProject) return;
    const currentSchedule = currentProject.schedule || {};
    const currentMap = currentSchedule.activityMilestoneMap || {};
    const updatedMap = milestoneId !== undefined && milestoneId !== null ? { ...currentMap, [activityId]: milestoneId } : (({ [activityId]: _, ...rest }) => rest)(currentMap);
    const schedulePayload = { ...currentSchedule, activityMilestoneMap: updatedMap };
    console.log('updateActivityMilestoneMap payload', { schedulePayload, activityId, milestoneId });
    const scheduleResp = await apiFetch(`/api/v1/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ schedule: schedulePayload }),
    });
    if (!scheduleResp.ok) {
      const text = await scheduleResp.text().catch(() => '');
      console.error('updateActivityMilestoneMap failed', scheduleResp.status, text);
      throw new Error(text || 'Failed to update milestone mapping');
    }
    setActivityMilestoneMap((prev) => {
      if (milestoneId === undefined || milestoneId === null) {
        const { [activityId]: _ignored, ...rest } = prev as Record<string, string | number>;
        void _ignored;
        return rest;
      }
      return { ...prev, [activityId]: milestoneId };
    });
    console.log('updateActivityMilestoneMap success', { activityId, milestoneId });
    if (id) loadProject(id);
  };

  const [albumFiles, setAlbumFiles] = useState<File[]>([]);
  const [albumPreviews, setAlbumPreviews] = useState<string[]>([]);
  const [savingAlbum, setSavingAlbum] = useState(false);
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
  // Team member addition states
  const [showAddTeamMember, setShowAddTeamMember] = useState(false);
  const [newTeamRole, setNewTeamRole] = useState('');
  const [newTeamSelectedUser, setNewTeamSelectedUser] = useState<UserProfile | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const currentUser = getStoredUser();
  const currentUserId = currentUser?.id || '';
  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';
  const userLookup = useMemo(() => {
    const map = new Map<string, UserProfile>();
    (allUsers || []).forEach((user: UserProfile) => {
      if (user?.id) {
        map.set(String(user.id), user);
      }
    });
    if (currentUser && currentUser.id && !map.has(String(currentUser.id))) {
      map.set(String(currentUser.id), currentUser as unknown as UserProfile);
    }
    return map;
  }, [allUsers, currentUserId]);
  const getMemberDisplayName = (member: ProjectTeamMember & { user?: UserProfile }): string => {
    if (!member) return '';
    if (member.user) {
      return [member.user.firstName, member.user.lastName].filter(Boolean).join(' ') || member.user.name || member.user.username || member.user.email || '';
    }
    if (member.name) return member.name;
    const userId = String(member.userId || '');
    if (userId) {
      const user = userLookup.get(userId);
      if (user) {
        return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || user.username || user.email || userId;
      }
    }
    return member.userId || '';
  };
  const getCoordinatorDisplayName = (activity: Activity | Record<string, unknown>): string => {
    if (!activity) return '';
    if (activity.coordinator_id) {
      const user = userLookup.get(String(activity.coordinator_id));
      if (user) {
        return user.name || user.username || user.email || '';
      }
    }
    if (activity.coordinator) {
      const str = String(activity.coordinator);
      const match = (allUsers || []).find((u: UserProfile) => u.username === str || u.email === str);
      if (match) return match.name || match.username || match.email || str;
    }
    return '';
  };
  const [showEditTeamMember, setShowEditTeamMember] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<ProjectTeamMember | null>(null);
  const [editTeamName, setEditTeamName] = useState('');
  const [editTeamRole, setEditTeamRole] = useState('');
  const [editTeamCustomRole, setEditTeamCustomRole] = useState('');
  const [editTeamSelectedUser, setEditTeamSelectedUser] = useState<UserProfile | null>(null);
  const [savingEditTeam, setSavingEditTeam] = useState(false);
  const [newTeamCustomRole, setNewTeamCustomRole] = useState('');
  const [editingRoleMemberId, setEditingRoleMemberId] = useState<string | null>(null);
  const [editingRoleValue, setEditingRoleValue] = useState('');
  const [editingRoleCustomValue, setEditingRoleCustomValue] = useState('');
  const editingOtherRef = useRef(false);
  const [projectResources, _setProjectResources] = useState<Resource[]>([]);
  const [loadingProjectResources, setLoadingProjectResources] = useState(false);
  const [projectResourcesError, setProjectResourcesError] = useState('');
  const [projectDeliverables, setProjectDeliverables] = useState<Resource[]>([]);
  const [_loadingProjectDeliverables, setLoadingProjectDeliverables] = useState(false);
  const [projectInputResources, setProjectInputResources] = useState<Resource[]>([]);
  const [loadingProjectInputResources, setLoadingProjectInputResources] = useState(false);
  const [showMarketplaceDialog, setShowMarketplaceDialog] = useState(false);
  const [marketplacePrice, setMarketplacePrice] = useState('');
  const [marketplaceCurrency, setMarketplaceCurrency] = useState('USD');
  const [marketplaceNotes, setMarketplaceNotes] = useState('');
  const [marketplaceLoading, setMarketplaceLoading] = useState(false);
  const [marketplaceResourceId, setMarketplaceResourceId] = useState<string | null>(null);
  const [showListingConfirmDialog, setShowListingConfirmDialog] = useState(false);
  const [pendingListingData, setPendingListingData] = useState<{ resourceId: string; price: number; currency: string; notes?: string } | null>(null);
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  // Document states
  const [showAddDocument, setShowAddDocument] = useState(false);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentFileName, setDocumentFileName] = useState('');
  const [documentFileUrl, setDocumentFileUrl] = useState('');
  const [documentVisibility, setDocumentVisibility] = useState('public');
  const [savingDocument, setSavingDocument] = useState(false);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const { t } = useTranslation();
  // Load users for team member selection
   useEffect(() => {
      const fetchUsers = async () => {
        try {
          const response = await apiFetch('/users/public');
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
    useEffect(() => {
       const tab = searchParams.get('tab');
       if (tab === 'team') {
         setTabValue(2);
       } else if (tab === 'media') {
         setTabValue(4);
       }
      const openAddMember = searchParams.get('openAddMember');
      if (openAddMember === 'true') {
        setPendingOpenAddMember(true);
      }
    }, [searchParams]);
    useEffect(() => {
      sessionStorage.setItem('project-detail-tab', String(tabValue));
    }, [tabValue]);
    useEffect(() => {
      if (pendingOpenAddMember && !isLoading && tabValue === 2) {
        setShowAddTeamMember(true);
        setPendingOpenAddMember(false);
      }
    }, [pendingOpenAddMember, isLoading, tabValue]);
   const loadProject = useCallback(async (projectId: string) => {
     setIsLoading(true);
     try {
       const data = await projectService.getProject(projectId);
       if (data) {
         setCurrentProject(data);
         setActivityMilestoneMap(data?.schedule?.activityMilestoneMap || {});
       }
       try {
         const viewResp = await apiFetch(`/api/v1/projects/${projectId}/views`, { method: 'POST' });
         if (viewResp.ok) {
           const viewData = await viewResp.json().catch(() => ({}));
           if (typeof viewData.views === 'number') {
             setCurrentProject((prev) => prev ? { ...prev, views: viewData.views } : prev);
           }
         }
       } catch {}
     } catch (err) {
       console.error('loadProject error', err);
       setError(err instanceof Error ? err.message : 'Failed to load project');
     } finally {
       setIsLoading(false);
     }
   }, [setCurrentProject]);
  const loadActivities = useCallback(async (projectId: string) => {
    try {
      const data = await projectService.getActivities(projectId);
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
    const normalized: Activity[] = (list || []).map((a: unknown, idx: number) => {
      const record = a as Record<string, unknown>;
      const name = String(record?.title || record?.name || '');
      const id = String(record?.id || record?.activity_id || record?.activityId || `activity-${idx}`);
      const schedule = record?.schedule && typeof record.schedule === 'object' ? record.schedule as Record<string, unknown> : {};
      return {
        ...record,
        id,
        title: name,
        schedule,
      } as unknown as Activity;
    });
      setActivities(normalized);

      // Sync project's activityMilestoneMap from activities' current milestones
      try {
        const projectData = await projectService.getProject(projectId);
        const existingMap = projectData?.schedule?.activityMilestoneMap || {};
        const newMap: Record<string, string> = {};
        normalized.forEach((activity) => {
          const rawMilestones = activity.schedule?.milestones;
          const milestones = Array.isArray(rawMilestones) ? rawMilestones : [];
          const currentMilestone = milestones.find((m) => (m as Record<string, unknown>).current) || milestones[0];
          if (currentMilestone && currentMilestone.id) {
            newMap[activity.id] = currentMilestone.id;
          }
        });

        if (Object.keys(newMap).length > 0 && JSON.stringify(existingMap) !== JSON.stringify(newMap)) {
          const updatedSchedule = {
            ...(projectData?.schedule || {}),
            activityMilestoneMap: newMap,
          };
          await projectService.updateSchedule(projectId, updatedSchedule);
          setCurrentProject((prev) => prev ? { ...prev, schedule: updatedSchedule } : prev);
        }
      } catch (err) {
        console.error('Failed to sync activity milestone map:', err);
      }
    } catch (err) {
      console.error('Failed to load activities:', err);
      setActivities([]);
    }
  }, [setCurrentProject]);
  const loadProjectResources = useCallback(async (projectId: string) => {
    if (!projectId) return;
    setLoadingProjectResources(true);
    setLoadingProjectDeliverables(true);
    setLoadingProjectInputResources(true);
    setProjectResourcesError('');
    try {
      const [deliverables, inputResources] = await Promise.all([
        projectService.getResources(projectId, { isDeliverable: true }),
        projectService.getResources(projectId, { isDeliverable: false }),
      ]);
      const normalizeList = (data: any) => Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.resources)
          ? data.resources
          : Array.isArray(data)
            ? data
            : [];
      setProjectDeliverables(normalizeList(deliverables));
      setProjectInputResources(normalizeList(inputResources));
    } catch (err) {
      console.error('Failed to load project resources:', err);
      setProjectResourcesError(err instanceof Error ? err.message : 'Failed to load project resources');
      setProjectDeliverables([]);
      setProjectInputResources([]);
    } finally {
      setLoadingProjectResources(false);
      setLoadingProjectDeliverables(false);
      setLoadingProjectInputResources(false);
    }
  }, []);
  useEffect(() => {
    if (id) {
      loadProject(id);
      loadActivities(id);
    }
  }, [id, loadProject, loadActivities]);
useEffect(() => {
      if (id && tabValue === 5) {
        loadProjectResources(id);
      }
    }, [id, tabValue, loadProjectResources]);
  const handleDeleteResource = async (resourceId: string) => {
    if (!id || !canEditProject) return;
    const resource = projectResources.find((r: Resource) => r.id === resourceId);
    setDeleteTarget({ type: 'resource', id: resourceId, name: resource?.name || resource?.title });
    setDeleteConfirmOpen(true);
  };

  const handleDeleteResourceConfirm = async () => {
    if (!deleteTarget || deleteTarget.type !== 'resource' || !id) return;
    setDeleteLoading(true);
    try {
      await resourceService.deleteResource(deleteTarget.id);
      if (id) loadProjectResources(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setProjectResourcesError((error?.message as string | undefined) || 'Failed to delete resource');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  const handleOpenMarketplaceDialog = (resource: Resource) => {
    setMarketplaceResourceId(resource.id);
    setMarketplacePrice('');
    setMarketplaceCurrency('USD');
    setMarketplaceNotes('');
    setShowMarketplaceDialog(true);
  };

  const handleCloseMarketplaceDialog = () => {
    setShowMarketplaceDialog(false);
    setMarketplacePrice('');
    setMarketplaceCurrency('USD');
    setMarketplaceNotes('');
    setMarketplaceResourceId(null);
  };

  const handleListForSale = async () => {
    if (!marketplaceResourceId) return;
    setMarketplaceLoading(true);
    try {
      const price = Number(marketplacePrice);
      if (!Number.isFinite(price) || price <= 0) {
        setProjectResourcesError(t('marketplace_invalid_price') || 'Please enter a valid price');
        setMarketplaceLoading(false);
        return;
      }
      setPendingListingData({ resourceId: marketplaceResourceId, price, currency: marketplaceCurrency, notes: marketplaceNotes || undefined });
      setShowListingConfirmDialog(true);
      setMarketplaceLoading(false);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      const response = error?.response as Record<string, unknown> | undefined;
      const data = response?.data as Record<string, unknown> | undefined;
      const message = (typeof data?.message === 'string' ? data.message : undefined) || (error?.message as string | undefined) || t('marketplace_list_failed') || 'Failed to list resource for sale';
      setProjectResourcesError(message);
      setMarketplaceLoading(false);
    }
  };

  const handleConfirmListing = async () => {
    if (!pendingListingData) return;
    setShowListingConfirmDialog(false);
    setMarketplaceLoading(true);
    try {
      await resourceService.listResource(pendingListingData.resourceId, {
        price: pendingListingData.price,
        currency: pendingListingData.currency,
        notes: pendingListingData.notes,
      });
      handleCloseMarketplaceDialog();
      if (id) loadProjectResources(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      const response = error?.response as Record<string, unknown> | undefined;
      const data = response?.data as Record<string, unknown> | undefined;
      const message = (typeof data?.message === 'string' ? data.message : undefined) || (error?.message as string | undefined) || t('marketplace_list_failed') || 'Failed to list resource for sale';
      setProjectResourcesError(message);
    } finally {
      setMarketplaceLoading(false);
      setPendingListingData(null);
    }
  };

  const handleResourceStatusChange = async (resourceId: string, newStatus: string) => {
    setProjectResourcesError('');
    try {
      const response = await resourceService.updateStatus(resourceId, newStatus);
      console.log('Resource status update response:', response);
      if (id) await loadProjectResources(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      const response = error?.response as Record<string, unknown> | undefined;
      const data = response?.data as Record<string, unknown> | undefined;
      const message = (typeof data?.message === 'string' ? data.message : undefined) || (error?.message as string | undefined) || 'Failed to update resource status';
      console.error('Resource status update error:', err);
      setProjectResourcesError(message);
    }
  };

  const handleResourceVisibilityChange = async (resourceId: string, newVisibility: string) => {
    try {
      await resourceService.updateVisibility(resourceId, newVisibility);
      if (id) loadProjectResources(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setProjectResourcesError((error?.message as string | undefined) || 'Failed to update resource visibility');
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    if (!id || !canEditProject) return;
    const activity = activities.find((a: Activity) => a.id === activityId);
    setDeleteTarget({ type: 'activity', id: activityId, name: activity?.title });
    setDeleteConfirmOpen(true);
  };

  const handleDeleteActivityConfirm = async () => {
    if (!deleteTarget || deleteTarget.type !== 'activity' || !id) return;
    setDeleteLoading(true);
    try {
      await activityService.deleteActivity(deleteTarget.id);
      if (id) loadActivities(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError(
        (error?.message as string | undefined) || t('activities_failed_delete_activity') || 'Failed to delete activity'
      );
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  const handleDeleteDocument = async (doc: ProjectDocument) => {
    if (!id) return;
    setDeleteTarget({ type: 'document', id: doc.id, name: doc.name });
    setDeleteConfirmOpen(true);
  };

  const handleDeleteDocumentConfirm = async () => {
    if (!deleteTarget || deleteTarget.type !== 'document' || !id) return;
    setDeleteLoading(true);
    try {
      const resp = await apiFetch(
        `/api/v1/projects/${id}/documents/${encodeURIComponent(deleteTarget.id)}`,
        {
          method: 'DELETE',
        }
      );
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text);
        } catch {
          /* ignore non-JSON error body */
        }
        const backendMessage = (err.message as string | undefined) || text;
        if (resp.status === 401)
          setError(t('unauthorized') || 'Unauthorized. Please login again.');
        else if (resp.status === 403)
          setError(
            t('forbiddenEditProject') ||
              "You don't have permission to edit this project."
          );
        else if (resp.status === 404)
          setError(
            (t('projectNotFound') || 'Project not found.') +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else
          setError(
            (t('saveFailed') || 'Failed to save.') +
              (backendMessage ? ': ' + backendMessage : '')
          );
        console.error('delete document failed:', {
          status: resp.status,
          body: text || err,
        });
        setDeleteLoading(false);
        setDeleteConfirmOpen(false);
        setDeleteTarget(null);
        return;
      }
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to delete document');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };
  const handleAddActivity = async (data: {
    title: string;
    projectId?: string;
    coordinatorId?: string;
    coordinatorName?: string;
    startDate?: string;
    endDate?: string;
    milestoneId?: string;
    milestoneIndex?: number;
    milestone?: Record<string, unknown>;
  }) => {
    if (!id || !canEditProject || !data.title.trim()) return;
    setSavingActivity(true);
    try {
      const coordinatorEmail = (data.coordinatorName || '').trim();
      const body: Record<string, unknown> = {
        project_id: id,
        title: data.title.trim(),
        visibility: 'private',
        status: 'active',
        planned_start_date: data.startDate || null,
        planned_finish_date: data.endDate || null,
        start_date: data.startDate || null,
        finish_date: data.endDate || null,
        schedule: {
          plannedStartDate: data.startDate || null,
          plannedFinishDate: data.endDate || null,
        },
        metadata: {},
        acl: {},
        assignments: [],
        ...(coordinatorEmail
          ? {
              coordinator: coordinatorEmail,
              coordinator_id: data.coordinatorId,
            }
          : {}),
      };
      const resp = await apiFetch(`/api/v1/activities`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(text || 'Failed to add activity');
      }
      const created = await resp.json();
      const createdId = created.id || created.activity_id || created.activityId || `new-${Date.now()}`;
      const selectedMilestoneId = data.milestone?.id || data.milestoneId || data.milestoneIndex || currentProject?.schedule?.milestones?.[0]?.id || '';
      console.log('handleAddActivity created', { createdId, selectedMilestoneId, data });
      if (selectedMilestoneId) {
        await updateActivityMilestoneMap(createdId, String(selectedMilestoneId));
      }
      setShowAddActivity(false);
      if (id) loadActivities(id);
      navigate('/posts/create', {
        state: {
          entityId: createdId,
          entityType: 'activity',
          entityName: created.title || data.title.trim(),
          returnTo: id ? `/projects/${id}` : '/activities',
        },
      });
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to add activity');
    } finally {
      setSavingActivity(false);
    }
  };
  const handleSaveScheduleProject = async () => {
    if (!currentProject || !id) return;
    setSavingProject(true);
    try {
      const updateBody: Record<string, unknown> = {};
      const normalizedName = newProjectName.trim();
      if (normalizedName && normalizedName !== getProjectDisplayName(currentProject)) {
        updateBody.projectname = normalizedName;
      }
      const currentDomain = currentProject.projectDomain || currentProject.project_domain || '';
      if (newProjectDomain !== currentDomain) {
        updateBody.projectDomain = newProjectDomain;
      }
      if (coverFile) {
        const fd = new FormData();
        fd.append('file', coverFile);
        fd.append('project_id', id);
        const upRes = await apiFetch(`/projects/${id}/cover`, { method: 'POST', body: fd });
        if (!upRes.ok) throw new Error(`Upload failed: ${upRes.statusText}`);
        const upData = await upRes.json();
        if (!upData.file_url) {
          throw new Error('Failed to upload cover image');
        }
      } else if (coverRemoved) {
        await projectService.removeCoverImage(id);
      }
      const currentDesc: Record<string, any> = (currentProject.description as Record<string, any>) || {};
      const descChanged = Object.keys(descriptionDraft).some(
        (key) => descriptionDraft[key] !== currentDesc[key]
      );
      if (descChanged) {
        updateBody.description = descriptionDraft;
      }
      const data = await projectService.updateProject(id, updateBody);
      setCurrentProject((prev: Project | null) =>
        prev ? ({ ...prev, ...data } as Project) : prev
      );
      setCoverRemoved(false);
      setCoverFile(null);
      setCoverPreview('');
      setNewProjectName('');
      setNewProjectDomain('');
      setIsEditing(false);
      setShowDescription(false);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to save project');
    } finally {
      setSavingProject(false);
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
    if (!currentProject || !id) return;
    setError('');
    setCoverRemoved(true);
    setCurrentProject((prev: Project | null) => (prev ? { ...prev, coverimage: '' } : prev));
    setCoverPreview('');
    setCoverFile(null);
  };
  const handleScheduleSave = async ({ schedule }: { schedule: any }) => {
    if (!id) return;
    try {
      await projectService.updateSchedule(id, schedule);
      setEditingSchedule(false);
      loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to save schedule');
    }
  };
  const handleScheduleCancel = () => {
    setEditingSchedule(false);
  };
  const handleAlbumFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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
          fd.append('project_id', id);
          return apiFetch(`/api/v1/projects/${id}/media`, { method: 'POST', body: fd }).then(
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
      setCurrentProject((prev) =>
        prev
          ? {
              ...prev,
              imageAlbum: Array.isArray(prev.imageAlbum)
                ? [...prev.imageAlbum, ...uploadedUrls]
                : uploadedUrls,
            }
          : prev
      );
      setAlbumFiles([]);
      setAlbumPreviews([]);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to add images to album');
    } finally {
      setSavingAlbum(false);
    }
  };
  const handleRemoveAlbumImage = async (src: string) => {
    if (!currentProject || !id) return;
    setError('');
    const currentAlbum = currentProject.imageAlbum || [];
    const newAlbum = currentAlbum.filter((url: string) => url !== src);
    const prevAlbum = currentAlbum;
    setCurrentProject((prev: Project | null) => (prev ? { ...prev, imageAlbum: newAlbum } : prev));
    try {
      await projectService.removeAlbumImage(id, src);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to remove image from album');
      setCurrentProject((prev: Project | null) =>
        prev ? { ...prev, imageAlbum: prevAlbum } : prev
      );
    }
  };
  const roleMap: Record<string, string> = {
    Manager: 'manager',
    Contributor: 'contributor',
    Viewer: 'viewer',
    Tester: 'contributor',
    'Business Analyst': 'contributor',
    Other: 'other',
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
  > = { owner: 'success', 'project owner': 'success' };
  // Handle adding team member
  const handleAddTeamMember = async () => {
    if (!id || !canEditProject) return;
    const roleSel = newTeamRole.trim();
    const finalRole = roleSel === 'other' ? newTeamCustomRole.trim() : roleMap[roleSel] || roleSel;
    if (!newTeamSelectedUser) {
      setError(t('enterNameAndRole') || 'Please select or create a user and select a role.');
      return;
    }
    if (!roleSel) {
      setError(t('enterNameAndRole') || 'Please enter username/email and select a role.');
      return;
    }
    if (roleSel === 'other' && !finalRole) {
      setError(t('enterCustomRole') || 'Please enter a custom role.');
      return;
    }
    const ownerRoleLower = String('Project Owner').toLowerCase();
    if (String(finalRole || '').toLowerCase() === ownerRoleLower || String(roleSel || '').toLowerCase() === ownerRoleLower) {
      setError(t('ownerAlreadyExists') || 'Only one Project Owner is allowed.');
      return;
    }
    const nameForApi =
      newTeamSelectedUser.username || newTeamSelectedUser.email || newTeamSelectedUser.name || '';
    await addTeamMemberToProject(nameForApi, finalRole, newTeamSelectedUser.id);
  };
  // AddRounded team member to project
    const addTeamMemberToProject = async (nameForApi: string, finalRole: string, userId?: string) => {
      try {
        setSavingTeam(true);
        const body: Record<string, unknown> = {
          name: nameForApi,
          role: finalRole,
          category: 'team',
          displayRole: getRoleLabelForDisplay(
            newTeamRole.trim() === 'other' ? newTeamCustomRole.trim() : newTeamRole.trim(),
            currentProject?.projectDomain || currentProject?.project_domain
          ),
        };
        if (userId) {
          body.userId = userId;
        }
        const resp = await apiFetch(`/api/v1/projects/${id}/team`, {
          method: 'POST',
          body: JSON.stringify(body),
        });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text);
        } catch (_) {
          /* ignore non-JSON error body */
        }
        const code = err.error;
        const backendMessage = (err.message as string | undefined) || text;
        if (code === 'name_and_role_required')
          setError(t('enterNameAndRole') || 'Please select or create a user and select a role.');
        else if (code === 'project_not_found')
          setError(t('projectNotFound') || 'Project not found.');
        else if (code === 'owner_already_exists')
          setError(t('ownerAlreadyExists') || 'Only one Project Owner is allowed.');
        else if (code === 'system_role_not_assignable')
          setError(t('systemRoleNotAssignable') || 'System role cannot be assigned manually.');
        else if (code === 'duplicate_role_for_user')
          setError(t('duplicateRoleForUser') || 'This user already has this role.');
        else if (code === 'cannot_remove_owner_role')
          setError(t('cannotRemoveOwnerRole') || 'Project Owner role cannot be removed except through ownership transfer.');
        else if (code === 'cannot_assign_owner_role')
          setError(t('cannotAssignOwnerRole') || 'Project Owner role can only be assigned through ownership transfer.');
        else if (resp.status === 401)
          setError(t('unauthorized') || 'Unauthorized. Please login again.');
        else if (resp.status === 403)
          setError(t('forbiddenEditProject') || "You don't have permission to edit this project.");
        else if (resp.status === 404) setError(t('projectNotFound') || 'Project not found.');
        else
          setError(
            (t('saveFailed') || 'Failed to save.') + (backendMessage ? ': ' + backendMessage : '')
          );
        console.error('add team member failed:', { status: resp.status, body: text || err });
        return;
      }
      const data = await resp.json();
      if (id) {
        setCurrentProject((prev) => {
          if (!prev) return prev;
          const newMemberUserId = data.userId || data.id;
          const sameUserAndRole = (m: ProjectTeamMember) => String(m.userId || '') === String(newMemberUserId || '') && String(m.role || '').toLowerCase() === String(data.role || '').toLowerCase();
          const filtered = prev.team.filter((m: ProjectTeamMember) => !sameUserAndRole(m));
          return { ...prev, team: Array.isArray(prev.team) ? [...filtered, data] : [data] };
        });
        loadProject(id);
        addTeamMember(data);
      }
      setNewTeamRole('');
      setNewTeamSelectedUser(null);
      setShowAddTeamMember(false);
    } catch (e) {
      console.error('add team member failed', e);
    } finally {
      setSavingTeam(false);
    }
  };
  // Handle deleting team member
  const handleDeleteTeamMember = async (memberId: string) => {
    if (!id || !canEditProject) return;
    const member = (currentProject?.team || []).find((m: ProjectTeamMember) => m.id === memberId || m.userId === memberId);
    setDeleteTarget({ type: 'teamMember', id: memberId, name: member?.name || member?.username || member?.email });
    setDeleteConfirmOpen(true);
  };

  const handleDeleteTeamMemberConfirm = async () => {
    if (!deleteTarget || deleteTarget.type !== 'teamMember' || !id) return;
    setDeleteLoading(true);
    try {
      const resp = await apiFetch(`/api/v1/projects/${id}/team/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text);
        } catch {
          /* ignore non-JSON error body */
        }
        const backendMessage = (err.message as string | undefined) || text;
        if (resp.status === 401) setError(t('unauthorized') || 'Unauthorized. Please login again.');
        else if (resp.status === 403)
          setError(t('forbiddenEditProject') || "You don't have permission to edit this project.");
        else if (resp.status === 404)
          setError(
            (t('projectNotFound') || 'Project not found.') +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else setError(backendMessage || t('failedToDeleteTeamMember') || 'Failed to delete team member');
      }
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || t('failedToDeleteTeamMember') || 'Failed to delete team member');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferTargetUserId || !id) return;
    setIsTransferring(true);
    try {
      await projectService.transferOwnership(id, transferTargetUserId);
      setShowTransferDialog(false);
      setTransferTargetUserId('');
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to transfer ownership');
    } finally {
      setIsTransferring(false);
    }
  };

  const handleUpdateTeamMemberMasking = async (member: ProjectTeamMember & { user?: { id?: string } }, newMasking: string) => {
    if (!id || !member) return;
    const memberId = member.id || member.userId || member.user?.id;
    if (!memberId) {
      console.error('Cannot update masking: member has no id or userId', member);
      return;
    }
    try {
      console.log('Updating masking', { memberId, newMasking, currentMasking: member.assignment?.masking });
      await projectService.updateTeamMemberMasking(id, memberId, newMasking);
      console.log('Masking updated, reloading project');
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      console.error('Failed to update masking status', err);
      setError((error?.message as string | undefined) || 'Failed to update masking status');
    }
  };
  const handleStartEditRole = (member: ProjectTeamMember) => {
    if (!canEditProject || !member?.id || !currentProject) return;
    const currentRole = (member.role || member.displayRole || '').toLowerCase();
    const availableRoles = getDomainRoles(currentProject.projectDomain || currentProject.project_domain);
    const matchedRole = availableRoles.find((r) => r.value.toLowerCase() === currentRole);
    let normalizedRole: string;
    let customRoleValue = '';
    if (matchedRole) {
      normalizedRole = matchedRole.value;
    } else if (['owner', 'manager', 'contributor', 'viewer', 'other'].some((r) => currentRole.includes(r))) {
      normalizedRole = ['owner', 'manager', 'contributor', 'viewer', 'other'].find((r) => currentRole.includes(r)) || 'contributor';
    } else {
      normalizedRole = 'other';
      customRoleValue = member.displayRole || member.role || '';
    }
    setEditingRoleMemberId(member.id);
    setEditingRoleValue(normalizedRole);
    setEditingRoleCustomValue(customRoleValue);
    editingOtherRef.current = normalizedRole === 'other';
  };
  const handleSaveRole = async (member: ProjectTeamMember, newRole?: string) => {
    if (!id || !member?.id || !editingRoleMemberId) return;
    const role = newRole ?? editingRoleValue;
    const displayRole = getRoleLabelForDisplay(role, currentProject?.projectDomain || currentProject?.project_domain);
    const ownerRoleLower = String('Project Owner').toLowerCase();
    if (String(role || '').toLowerCase() === ownerRoleLower) {
      setError(t('ownerAlreadyExists') || 'Only one Project Owner is allowed.');
      setEditingRoleMemberId(null);
      setEditingRoleValue('');
      editingOtherRef.current = false;
      return;
    }
    try {
      await projectService.updateTeamMemberRole(id, member.id, role, displayRole);
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to update role');
    } finally {
      setEditingRoleMemberId(null);
      setEditingRoleValue('');
      editingOtherRef.current = false;
    }
  };
  const handleCancelRole = () => {
    setEditingRoleMemberId(null);
    setEditingRoleValue('');
    editingOtherRef.current = false;
  };
  const handleVisibilityChange = async (newVisibility: string) => {
    if (!id) return;
    try {
      await projectService.updateVisibility(id, newVisibility);
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to update visibility');
      throw err;
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!id) return;
    try {
      await projectService.updateStatus(id, newStatus);
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to update status');
      throw err;
    }
  };
  const handleEditDocument = (doc: ProjectDocument) => {
    console.log('handleEditDocument', { doc, canEditProject: !!canEditProject, docId: doc?.id, docName: doc?.name, docUrl: doc?.url });
    if (!canEditProject || !doc?.id) return;
    setEditingDocumentId(doc.id);
    setDocumentTitle(doc.name || doc.title || '');
    setDocumentDescription(doc.description || '');
    setDocumentFileUrl(doc.url || doc.file || '');
    setDocumentFileName(doc.fileName || doc.name || '');
    setDocumentFile(null);
    setDocumentVisibility((doc as any).visibility || 'public');
    setShowAddDocument(true);
  };
  const handleDocumentVisibilityChange = async (doc: ProjectDocument, newVisibility: string) => {
    if (!id || !canEditProject) return;
    try {
      const existingDocs = Array.isArray(currentProject?.documents)
        ? currentProject.documents
        : [];
      const updatedDocs = existingDocs.map((d: ProjectDocument) =>
        d.id === doc.id || d.file === doc.url ? { ...d, visibility: newVisibility } : d
      );
      const resp = await apiFetch(`/api/v1/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ documents: updatedDocs }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(text || 'Failed to update document visibility');
      }
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to update document visibility');
    }
  };
  const handleAddDocument = async () => {
    if (!id || !canEditProject) return;
    const title = documentTitle.trim();
    if (!title) {
      setError(t('enterDocumentTitle') || 'Please enter a document title.');
      return;
    }
    if (!editingDocumentId && !documentFile) {
      setError(t('select_file') || 'Please select a document file.');
      return;
    }
    try {
      setSavingDocument(true);
      setError('');
      let resp: Response;
      if (editingDocumentId) {
        const existingDocs = Array.isArray(currentProject?.documents)
          ? currentProject.documents
          : [];
        const existingDocument = existingDocs.find((d: ProjectDocument) => d.id === editingDocumentId || d.file === editingDocumentId);
        const updatedDocs = existingDocs.map((d: ProjectDocument) =>
          d === existingDocument
            ? { ...d, title, description: documentDescription, visibility: documentVisibility }
            : d
        );
        resp = await apiFetch(`/api/v1/projects/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ documents: updatedDocs }),
        });
      } else {
        const formData = new FormData();
        formData.append('file', documentFile as File);
        formData.append('title', title);
        formData.append('description', documentDescription);
        formData.append('visibility', documentVisibility);
        resp = await apiFetch(`/api/v1/projects/${id}/documents`, {
          method: 'POST',
          body: formData,
        });
      }
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text);
        } catch {
          /* ignore non-JSON error body */
        }
        const backendMessage = (err.message as string | undefined) || text;
        if (resp.status === 401) setError(t('unauthorized') || 'Unauthorized. Please login again.');
        else if (resp.status === 403)
          setError(t('forbiddenEditProject') || "You don't have permission to edit this project.");
        else if (resp.status === 404) setError(t('projectNotFound') || 'Project not found.');
        else
          setError(
            (t('saveFailed') || 'Failed to save.') + (backendMessage ? ': ' + backendMessage : '')
          );
        console.error('add document failed:', { status: resp.status, body: text || err });
        return;
      }
      await loadProject(id);
      setShowAddDocument(false);
      setEditingDocumentId(null);
      setDocumentTitle('');
      setDocumentDescription('');
      setDocumentFile(null);
      setDocumentFileName('');
      setDocumentFileUrl('');
      setDocumentVisibility('public');
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to add document');
    } finally {
      setSavingDocument(false);
    }
  };
  const handleSaveScheduleTeamMemberEdit = async () => {
    if (!id || !canEditProject || !editingTeamMember) return;
    const roleSel = editTeamRole.trim();
    const finalRole = roleSel === 'other' ? editTeamCustomRole.trim() : roleMap[roleSel] || roleSel;
    let name = '';
    if (editTeamSelectedUser) {
      name =
        editTeamSelectedUser.username ||
        editTeamSelectedUser.email ||
        editTeamSelectedUser.name ||
        '';
    }
    if (!name) name = editTeamName.trim();
    if (!name || !roleSel) {
      setError(t('enterNameAndRole') || 'Please enter username/email and select a role.');
      return;
    }
    if (roleSel === 'other' && !finalRole) {
      setError(t('enterCustomRole') || 'Please enter a custom role.');
      return;
    }
    const ownerRoleLower = String('Project Owner').toLowerCase();
    if (String(finalRole || '').toLowerCase() === ownerRoleLower || String(roleSel || '').toLowerCase() === ownerRoleLower) {
      setError(t('ownerAlreadyExists') || 'Only one Project Owner is allowed.');
      return;
    }
    try {
      if (!currentProject) return;
      setSavingEditTeam(true);
      const updatedTeam = Array.isArray(currentProject.team)
        ? currentProject.team.map((m: ProjectTeamMember) => {
            if (m.id === editingTeamMember.id) {
              return {
                ...m,
                name,
                userId: editTeamSelectedUser?.id || m.userId,
                role: finalRole,
                displayRole: getRoleLabelForDisplay(
                  roleSel === 'other' ? finalRole : roleSel,
                  currentProject.projectDomain || currentProject.project_domain
                ),
              };
            }
            return m;
          })
        : [];
      const resp = await apiFetch(`/api/v1/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ team: updatedTeam }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try {
          err = JSON.parse(text);
        } catch {
          /* ignore non-JSON error body */
        }
        const code = err.error;
        const backendMessage = (err.message as string | undefined) || text;
        if (resp.status === 401) setError(t('unauthorized') || 'Unauthorized. Please login again.');
        else if (resp.status === 403)
          setError(t('forbiddenEditProject') || "You don't have permission to edit this project.");
        else if (resp.status === 404)
          setError(
            (t('projectNotFound') || 'Project not found.') +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else if (code === 'owner_already_exists')
          setError(t('ownerAlreadyExists') || 'Only one project owner is allowed.');
        else if (code === 'cannot_remove_owner_role')
          setError(t('cannotRemoveOwnerRole') || 'Project Owner role cannot be removed except through ownership transfer.');
        else if (code === 'cannot_assign_owner_role')
          setError(t('cannotAssignOwnerRole') || 'Project Owner role can only be assigned through ownership transfer.');
        else
          setError(
            (t('saveFailed') || 'Failed to save.') + (backendMessage ? ': ' + backendMessage : '')
          );
        console.error('update team member failed:', { status: resp.status, body: text || err });
        return;
      }
      if (id) loadProject(id);
      setShowEditTeamMember(false);
      setEditingTeamMember(null);
      setEditTeamName('');
      setEditTeamRole('');
      setEditTeamSelectedUser(null);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || t('team_member_update_failed'));
    } finally {
      setSavingEditTeam(false);
    }
  };
  const canEditProject = (() => {
    try {
      const token = getStoredAuthToken();
      if (!token || !currentProject) return false;
      const userRaw = getStoredUser();
      if (!userRaw) return false;
      const user = userRaw;
      const role = (user?.role || '').toString().trim().toLowerCase();
      if (role === 'admin') return true;
      const meId = String(user.id || '');
      const isOwner = Array.isArray(currentProject.team)
        ? currentProject.team.some(
            (m: ProjectTeamMember) =>
              m &&
              String(m.role || '').toLowerCase() === 'project owner' &&
              String(m.userId || '') === meId
          )
        : false;
      if (isOwner) return true;
      const acl = currentProject.acl || {};
      const editArr = Array.isArray(acl.edit) ? acl.edit : [];
      const meEmail = String(user.email || '').toLowerCase();
      return !!meEmail && editArr.some((e: string) => String(e).toLowerCase() === meEmail);
    } catch (_) {
      return false;
    }
  })();
  const normalizedDocuments = useMemo(() => {
    const docs = currentProject?.documents;
    let list: ProjectDocument[] = [];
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
      if (byId) {
        return [byId.firstName, byId.lastName].filter(Boolean).join(' ') || byId.name || byId.username || byId.email || str;
      }
      const match = (allUsers || []).find(
        (u: UserProfile) => u.username === str || u.email === str || u.name === str
      );
      if (match) {
        return [match.firstName, match.lastName].filter(Boolean).join(' ') || match.name || match.username || match.email || str;
      }
      return str;
    };
    const mapped = list.map((d: ProjectDocument) => {
      const fileUrl = d.url || d.file_url || d.file;
      return {
        id: (d.id || fileUrl) as string,
        name: d.title || d.name || d.fileName || d.file_name || fileUrl?.split('/').pop() || 'Document',
        description: d.description,
        size: d.fileSize || d.file_size || d.size || 0,
        url: fileUrl,
        uploadedBy: resolveUploadedBy(d.uploadedBy || d.uploaded_by),
        uploadedAt: d.uploadedAt || d.uploaded_at || d.created_at,
        visibility: d.visibility,
      };
    });
    const seen = new Set<string>();
    const unique = mapped.filter((doc) => {
      const key = doc.url || doc.id || '';
      if (!doc.url && !doc.id) return false;
      if (!key) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return unique;
  }, [currentProject?.documents, userLookup, allUsers]);
  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }
  if (!currentProject) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Alert severity="error" sx={{ mt: 4 }}>
          {t('projectNotFound')}
        </Alert>
      </Container>
    );
  }
  return (
    <ErrorBoundary>
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, pt: { xs: 7, sm: 9 } }}>
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
        {/* Project Name Section */}
        <Box sx={{ position: 'fixed', top: { xs: 56, sm: 64 }, left: isRTL ? { xs: 0, sm: 0 } : { xs: 0, sm: 240 }, right: isRTL ? { xs: 0, sm: 240 } : { xs: 0, sm: 0 }, zIndex: 1200, backgroundColor: 'background.paper', py: 2.5, borderBottom: '1px solid', borderColor: 'divider', boxShadow: 0, maxWidth: { xs: '100%', sm: 1200 }, marginLeft: isRTL ? 'auto' : { sm: 'auto' }, marginRight: isRTL ? { sm: 'auto' } : 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', px: { xs: 1.5, sm: 2, md: 3 } }}>
              <IconButton size="small" aria-label={t('posts_title')} onClick={() => navigate(`/feed?entityType=project&entityId=${id}`)} sx={{ mr: 1 }}>
                <PostIcon fontSize="small" />
              </IconButton>
              <Typography variant="h3" sx={{ fontWeight: 800, fontSize: { xs: '2rem', sm: '2.75rem' }, mb: 0, textAlign: 'center', color: 'text.primary' }}>
                {getProjectDisplayName(currentProject)}
              </Typography>
            </Box>
          </Box>
          {/* Header */}
          <Box sx={{ pt: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Card sx={{ mb: 0, borderBottom: 'none', pt: 4, pb: 2, pl: 2, pr: 2 }}>
            {(currentProject.coverimage || coverPreview) && (
              <ResponsiveCoverImage
                src={coverPreview || currentProject.coverimage || ''}
                alt={currentProject.projectname || 'Project cover'}
              >
                {canEditProject && isEditing && (
                  <>
                    <Button size="small" variant="contained" component="label">
                      {t('project_detail_change_cover')}
                      <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      onClick={handleRemoveCover}
                    >
                      {t('project_detail_delete_cover')}
                    </Button>
                  </>
                )}
              </ResponsiveCoverImage>
            )}
            {canEditProject && isEditing && !currentProject.coverimage && !coverPreview && (
              <Box
                sx={{ p: 2, border: '2px dashed', borderColor: 'divider', textAlign: 'center' }}
              >
                <Button size="small" variant="outlined" component="label">
                  {t('project_detail_upload_cover_image')}
                  <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                </Button>
              </Box>
            )}
            <CardContent>
              <Box
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
              >
                <Box sx={{ flexGrow: 1 }}>
                  {isEditing ? (
                    <Box
                      sx={{
                        display: 'flex',
                        gap: 2,
                        alignItems: 'center',
                        mb: 2,
                        flexDirection: 'column',
                      }}
                    >
                      <TextField
                        fullWidth
                        label={t('projectName')}
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        disabled={savingProject}
                      />
                      <FormControl fullWidth size="small">
                        <InputLabel id="edit-project-domain-label">
                          {tUI('projectDomain')}
                        </InputLabel>
                        <Select
                          labelId="edit-project-domain-label"
                          value={newProjectDomain}
                          label={tUI('projectDomain')}
                          onChange={(e) => setNewProjectDomain(e.target.value)}
                        >
                          <MenuItem value="">{tUI('selectDomain')}</MenuItem>
                          {projectDomains.map((group) =>
                            group.options.map((opt) => (
                              <MenuItem key={opt.value} value={opt.value}>
                                {getTranslatedDomainLabel(opt.value, getCurrentLanguage())}
                              </MenuItem>
                            ))
                          )}
                        </Select>
                      </FormControl>
                    </Box>
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }} />
                  )}
                  <Box
                    sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2, alignItems: 'center' }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {tUI('projectDomain')}:
                    </Typography>
                    {currentProject.projectDomain || currentProject.project_domain ? (
                      <Chip
                        label={getTranslatedDomainLabel(
                          (currentProject.projectDomain || currentProject.project_domain) as string,
                          getCurrentLanguage()
                        )}
                        size="small"
                        variant="outlined"
                      />
                    ) : null}
                  </Box>
                </Box>
                <Box>
                  {canEditProject && !isEditing && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setIsEditing(true);
                        setNewProjectName(getProjectDisplayName(currentProject));
                        setNewProjectDomain(
                          currentProject.projectDomain || currentProject.project_domain || ''
                        );
                        setOriginalCoverUrl(currentProject.coverimage || '');
                        setCoverRemoved(false);
                        setDescriptionDraft((currentProject.description as Project['description']) || {});
                        setShowDescription(true);
                      }}
                    >
                      {t('edit')}
                    </Button>
                  )}
                </Box>
              </Box>
              {/* Collapsible DescriptionRounded */}
              <Box sx={{ mt: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    p: 2,
                  }}
                  onClick={() => setShowDescription((v) => !v)}
                >
                  <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                    {t('project_detail_description')}
                  </Typography>
                  <Box
                    component="button"
                    type="button"
                    aria-expanded={showDescription}
                    sx={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'text.secondary',
                      display: 'inline-flex',
                      alignItems: 'center',
                      fontSize: { xs: '1.125rem', sm: '1.25rem' },
                      lineHeight: 1,
                      p: 0,
                      gap: 0.5,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{ display: 'inline-block', width: 14, textAlign: 'center' }}
                    >
                      {showDescription ? '▾' : '▸'}
                    </span>
                  </Box>
                </Box>
                <Collapse in={showDescription}>
                  <Box sx={{ p: 2, pt: 0 }}>
                    {isEditing ? (
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                          gap: 2,
                        }}
                      >
                        {[
                          { key: 'Objectives', label: t('objectives') },
                          { key: 'Scope', label: t('scope') },
                          { key: 'Deliverables', label: t('deliverables') },
                          { key: 'SuccessCriteria', label: t('successCriteria') },
                          { key: 'RisksAssumptions', label: t('risksAssumptions') },
                          { key: 'OtherInformation', label: t('otherInformation') },
                        ].map((section) => (
                          <Box key={section.key}>
                            <Typography variant="subtitle2" gutterBottom>
                              {section.label}
                            </Typography>
                            <TextField
                              value={descriptionDraft?.[section.key] || ''}
                              onChange={(e) =>
                                setDescriptionDraft((prev) => ({
                                  ...prev,
                                  [section.key]: e.target.value,
                                }))
                              }
                              multiline
                              variant="outlined"
                              size="small"
                              fullWidth
                              InputLabelProps={{ shrink: true }}
                            />
                          </Box>
                        ))}
                      </Box>
                    ) : (
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                          gap: 2,
                        }}
                      >
                        {[
                          { key: 'Objectives', label: t('objectives') },
                          { key: 'Scope', label: t('scope') },
                          { key: 'Deliverables', label: t('deliverables') },
                          { key: 'SuccessCriteria', label: t('successCriteria') },
                          { key: 'RisksAssumptions', label: t('risksAssumptions') },
                          { key: 'OtherInformation', label: t('otherInformation') },
                        ].map((section) => {
                          const value =
                            typeof currentProject.description === 'object'
                              ? (currentProject.description as Record<string, string | undefined>)[
                                  section.key
                                ]
                              : undefined;
                          if (!value) return null;
                          return (
                            <Box key={section.key}>
                              <Typography variant="subtitle2" gutterBottom>
                                {section.label}
                              </Typography>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ whiteSpace: 'pre-wrap' }}
                              >
                                {value}
                              </Typography>
                            </Box>
                          );
                        })}
                        {(!currentProject.description ||
                          typeof currentProject.description !== 'object' ||
                          !Object.values(currentProject.description).some((v) => v)) && (
                          <Box sx={{ gridColumn: '1 / -1' }}>
                            <Typography variant="body2" color="text.secondary">
                              {t('noDescriptionYet')}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    )}
                  </Box>

                   </Collapse>
              </Box>
                  <Divider sx={{ my: 1 }} />
                {isEditing && (
                  <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setIsEditing(false);
                        setNewProjectName('');
                        setNewProjectDomain('');
                        setCoverRemoved(false);
                        setCoverFile(null);
                        setCoverPreview('');
                        setCurrentProject((prev: Project | null) =>
                          prev ? { ...prev, coverimage: originalCoverUrl } : prev
                        );
                        setDescriptionDraft((currentProject.description as Project['description']) || {});
                        setShowDescription(false);
                      }}
                    >
                      {t('cancel')}
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={handleSaveScheduleProject}
                      disabled={savingProject}
                    >
                      {savingProject ? t('savingEllipsis') : t('save')}
                    </Button>
                  </Box>
                )}
               {/* Likes & Comments Row */}
               <Box sx={{ mt: 2, display: 'flex', gap: 2, alignItems: 'center' }}>
                 <ViewCount count={currentProject.views || 0} />
                 <Box
                   sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                   onClick={async () => {
                     try {
                       const user = JSON.parse(localStorage.getItem('user') || '{}');
                       const userEmail = String(user.email || '').toLowerCase();
                       const likedBy = currentProject.likedBy || [];
                       const isLiked = likedBy.some(
                         (email: string) => String(email || '').toLowerCase() === userEmail
                       );
                       const method = isLiked ? 'DELETE' : 'POST';
                       const resp = await apiFetch(`/api/v1/projects/${id}/like`, {
                         method,
                       });
                       if (resp.ok) {
                         const data = await resp.json();
                         setCurrentProject((prev: Project | null) => {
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
                    }}
                  >
                    <IconButton
                     size="small"
                     color={
                       (currentProject.likedBy || []).some((email: string) => {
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
                      {(currentProject.likedBy || []).some((email: string) => {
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
                     {currentProject.likes || 0}
                   </Typography>
                 </Box>
                 <Box
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                  onClick={() => setShowComments((v) => !v)}
                >
                   <IconButton size="small">
                     <CommentIcon />
                   </IconButton>
                  <Typography variant="body2" color="text.secondary">
                    {typeof currentProject.comments === 'number' ? currentProject.comments : 0}
                  </Typography>
                </Box>
              </Box>
              {showComments && id && (
                <Box sx={{ mt: 2 }}>
                  <EntityComments
                    entityType="project"
                    entityId={id}
                    currentUser={getStoredUser()}
                    onCommentAdded={() => setCurrentProject(p => p ? { ...p, comments: (p.comments || 0) + 1 } : p)}
                    onCommentDeleted={() => setCurrentProject(p => p ? { ...p, comments: Math.max(0, (p.comments || 0) - 1) } : p)}
                  />
                </Box>
              )}
              </CardContent>
            </Card>
          </Box>
           <Card>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => setTabValue(newValue)}
              variant="scrollable"
              allowScrollButtonsMobile
            >
              <Tab label={t('project_detail_activities_tab')} />
              <Tab label={t('schedulePmp')} />
              <Tab label={t('project_detail_team_tab') || 'Team'} />
              <Tab label={t('documents_section')} />
              <Tab label={t('project_detail_media_tab') || 'Media'} />
              <Tab label="In & Out" />
              <Tab label={t('project_detail_location') || 'Location'} />
              {canEditProject && (
                <Tab label={t('content_access_tab') || 'Access Settings'} />
              )}
            </Tabs>
            <Divider />
            <TabPanel value={tabValue} index={4}>
              {/* Media */}
              <Box sx={{ mb: 3 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: { xs: 2, sm: 3 },
                  }}
                >
                  <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                    {t('project_detail_media', {
                      count: currentProject.imageAlbum?.length || 0,
                    })}
                  </Typography>
                  {canEditProject && (
                    <Button
                      size="small"
                      variant="outlined"
                      component="label"
                      disabled={savingAlbum}
                    >
                      {t('project_detail_add_media') || 'AddRounded Media'}
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        hidden
                        onChange={handleAlbumFileChange}
                      />
                    </Button>
                  )}
                </Box>
                {albumPreviews.length > 0 && (
                  <Box
                    sx={{
                      mb: 2,
                      p: 1,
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
                            <video
                              key={idx}
                              src={src}
                              controls
                              style={{ height: 80, borderRadius: 8, objectFit: 'cover' }}
                            />
                          );
                        }
                        return (
                          <Box
                            key={idx}
                            component="img"
                            src={src}
                            alt={`Preview ${idx + 1}`}
                            sx={{ height: 80, width: 'auto', borderRadius: 1, objectFit: 'cover' }}
                          />
                        );
                      })}
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={handleAddAlbumImage}
                        disabled={savingAlbum}
                      >
                        {savingAlbum ? t('saving') || 'Saving...' : t('save') || 'Save'}
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setAlbumFiles([]);
                          setAlbumPreviews([]);
                        }}
                      >
                        {t('cancel') || 'Cancel'}
                      </Button>
                    </Box>
                  </Box>
                )}
                {Array.isArray(currentProject.imageAlbum) &&
                currentProject.imageAlbum.length > 0 ? (
                  <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 1 }}>
                    {currentProject.imageAlbum.map((src: string, idx: number) => {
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
                        {canEditProject && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleRemoveAlbumImage(src)}
                            aria-label={t('delete') || 'Remove'}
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
                    {t('project_detail_no_media') || 'No media in album.'}
                  </Typography>
                )}
              </Box>
</TabPanel>
<TabPanel value={tabValue} index={6}>
                {/* Location */}
                <Box>
                 <Box
                   sx={{
                     display: 'flex',
                     justifyContent: 'space-between',
                     alignItems: 'center',
                     mb: { xs: 2, sm: 3 },
                   }}
                 >
                   <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                     {t('project_detail_location')}
                   </Typography>
                  {canEditProject && !editingLocation && (
                    <Button
                      size="small"
                      variant="outlined"
                    onClick={() => {
                      const structured = currentProject?.structuredAddress || {};
                      const address = currentProject?.address?.trim();
                      const isCoordinates = /^-?\d+\.?\d*,\s*-?\d+\.?\d*$/.test(address || '');
                      const displayAddress = !isCoordinates ? address : undefined;
                      const combinedAddress = [
                        structured.addressLine,
                        structured.city,
                        structured.country,
                        displayAddress,
                      ].filter(Boolean).join(', ') || '';

                      setLocationDraft({
                        address: combinedAddress,
                        location: {
                          lat: currentProject?.location?.lat ?? null,
                          lng: currentProject?.location?.lng ?? null,
                        },
                      });
                      setEditingLocation(true);
                    }}
                    >
                      {t('edit')}
                    </Button>
                  )}
                </Box>
                {editingLocation ? (
                  <Box>
                    <MapAddressPicker
                      value={{
                        address: locationDraft?.address ?? currentProject?.address ?? '',
                        latitude:
                          locationDraft?.location?.lat ??
                          currentProject?.location?.lat ??
                          undefined,
                        longitude:
                          locationDraft?.location?.lng ??
                          currentProject?.location?.lng ??
                          undefined,
                      }}
                      onChange={(val) => {
                        setLocationDraft((prev) => {
                          if (!prev) return prev;
                          return {
                            ...prev,
                            ...(val.address !== undefined ? { address: val.address } : {}),
                            location: { lat: val.latitude ?? null, lng: val.longitude ?? null },
                          };
                        });
                      }}
                    />
                  <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end', mt: 2 }}>
                      <Button variant="outlined" onClick={() => setEditingLocation(false)}>
                        {t('cancel')}
                      </Button>
                      <Button
                        variant="contained"
                        onClick={async () => {
                          if (!currentProject || !id || !locationDraft) return;
                          setSavingLocation(true);
                          try {
                            const data = await projectService.updateProject(id, {
                              address: locationDraft.address,
                              location: locationDraft.location,
                            });
                            setCurrentProject((prev: Project | null) =>
                              prev ? ({ ...prev, ...data } as Project) : prev
                            );
                            setEditingLocation(false);
                            setLocationDraft(null);
                          } catch (err: unknown) {
                            const error = err as Record<string, unknown> | undefined;
                            const response = error?.response as Record<string, unknown> | undefined;
                            const data = response?.data as Record<string, unknown> | undefined;
                            const detail =
                              (typeof data !== 'undefined' ? data : undefined) || (error?.message as string | undefined) || 'Failed to save location';
                            setError(typeof detail === 'string' ? detail : JSON.stringify(detail));
                          } finally {
                            setSavingLocation(false);
                          }
                        }}
                        disabled={savingLocation}
                      >
                        {savingLocation ? t('saving') : t('project_detail_save_location')}
                      </Button>
                    </Box>
                  </Box>
                ) : (
                  <Box>
                    {(() => {
                      const structured = currentProject.structuredAddress || {};
                      const hasStructuredContent =
                        structured.country || structured.city || structured.addressLine;
                      const address = currentProject.address?.trim();
                      const isCoordinates = /^-?\d+\.?\d*,\s*-?\d+\.?\d*$/.test(address || '');
                      const displayAddress = !isCoordinates ? address : undefined;
                      const combinedAddress = [
                        structured.addressLine,
                        structured.city,
                        structured.country,
                        displayAddress,
                      ].filter(Boolean).join(', ') || null;
                      const hasLocation =
                        displayAddress ||
                        combinedAddress ||
                        (currentProject.location?.lat != null && currentProject.location?.lng != null);

                      if (!hasLocation) {
                        return (
                          <Typography variant="body2" color="text.secondary">
                            {t('project_detail_no_location')}
                          </Typography>
                        );
                      }

                      return (
                        <>
                          {hasStructuredContent && (
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="subtitle2" gutterBottom>
                                {t('project_detail_structured_address')}
                              </Typography>
                              {structured.country && (
                                <Typography variant="body2" color="text.secondary">
                                  {t('project_detail_country')}
                                  {structured.country}
                                </Typography>
                              )}
                              {structured.city && (
                                <Typography variant="body2" color="text.secondary">
                                  {t('project_detail_city')} {structured.city}
                                </Typography>
                              )}
                              {structured.addressLine && (
                                <Typography variant="body2" color="text.secondary">
                                  {t('project_detail_address_line')}
                                  {structured.addressLine}
                                 </Typography>
                 )}
             </Box>
                          )}
                          {combinedAddress && (
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                              {t('location')}: {combinedAddress}
                            </Typography>
                          )}
                          {currentProject.location?.lat != null &&
                            currentProject.location?.lng != null && (
                              <Typography variant="body2" color="text.secondary">
                                {t('project_detail_coordinates')}
                                {Number(currentProject.location.lat).toFixed(5)},
                                {Number(currentProject.location.lng).toFixed(5)}
                              </Typography>
                            )}
                          {currentProject.location?.lat != null &&
                            currentProject.location?.lng != null && (
                              <Box
                                sx={{
                                  height: { xs: 180, sm: 250 },
                                  borderRadius: 1,
                                  overflow: 'hidden',
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  mt: 1,
                                }}
                              >
                                <MapContainer
                                  key={`${currentProject.location.lat}-${currentProject.location.lng}`}
                                  center={[currentProject.location.lat, currentProject.location.lng]}
                                  zoom={13}
                                  style={{ height: '100%', width: '100%' }}
                                >
                                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                  <Marker
                                    position={[currentProject.location.lat, currentProject.location.lng]}
                                  />
                                </MapContainer>
                              </Box>
                            )}
                        </>
                      );
                    })()}
                  </Box>
                )}
              </Box>
            </TabPanel>
            <TabPanel value={tabValue} index={2}>
              {/* Team Members */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: { xs: 2, sm: 3 },
                }}
              >
                <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('project_detail_team_members', {
                     count: Array.isArray(currentProject.team)
                       ? currentProject.team.filter((m: ProjectTeamMember) => String(m.role || '').toLowerCase() !== 'creator').length
                       : 0,
                  })}
                </Typography>
                {canEditProject && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => setShowAddTeamMember(true)}
                  >
                    {t('project_detail_add_member')}
                  </Button>
                )}
              </Box>
              {Array.isArray(currentProject.team) && currentProject.team.length > 0 ? (
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>{t('project_detail_team_members_column')}</TableCell>
                        <TableCell>{t('role')}</TableCell>
                        <TableCell>{t('masking_status')}</TableCell>
                        {canEditProject && (
                          <TableCell align="right">{t('actions_label')}</TableCell>
                        )}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(Array.isArray(currentProject.team) ? currentProject.team.filter((m: ProjectTeamMember) => String(m.role || '').toLowerCase() !== 'creator') : []).map(
                        (member: ProjectTeamMember, idx: number) => {
                           const masking = (member.assignment?.masking || 'private') as
                              'public' | 'private' | 'rejected';
                          const MaskingIcon = maskingIconMap[masking] || LockIcon;
                          const maskingColor = maskingColorMap[masking] || 'default';
                            const canChangeMasking =
                             String(member.role || '').toLowerCase() === 'project owner'
                               ? ((currentUser?.role || '').toString().trim().toLowerCase() === 'admin' ||
                                  canEditProject ||
                                  String(member.userId || '') === currentUserId)
                               : (canEditProject || String(member.userId || '') === currentUserId);
                          return (
                            <TableRow key={member.id || idx}>
                              <TableCell>{idx + 1}</TableCell>
                              <TableCell>
                                {member.userId ? (
                                  <Link
                                    to={`/users/${member.userId}`}
                                    style={{
                                      textDecoration: 'none',
                                      color: 'inherit',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                      <LinkIcon fontSize="small" color="primary" />
                                      {getMemberDisplayName(member)}
                                    </Box>
                                  </Link>
                                ) : (
                                  getMemberDisplayName(member)
                                )}
                              </TableCell>
                               <TableCell>
                                 {editingRoleMemberId === member.id ? (
                                   <FormControl size="small" variant="standard">
                                     {editingRoleValue !== 'other' ? (
                                       <Select
                                         value={editingRoleValue}
                                          onChange={(e) => {
                                             const val = e.target.value;
                                             setEditingRoleValue(val);
                                             if (val !== 'other') {
                                               handleSaveRole(member, val);
                                             } else {
                                               editingOtherRef.current = true;
                                             }
                                          }}
                                          onClose={() => {
                                            if (!editingOtherRef.current) {
                                              handleCancelRole();
                                            }
                                          }}
                                         autoFocus
                                         displayEmpty
                                         inputProps={{ 'aria-label': 'Without label' }}
                     >
                       {getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                         .filter((role) => role.value.toLowerCase() !== 'owner')
                         .map((role) => (
                           <MenuItem key={role.value} value={role.value}>
                             {t(role.labelKey) || role.labelEn}
                           </MenuItem>
                         ))}
                       <MenuItem value="other">{t('other')}</MenuItem>
                     </Select>
                                     ) : (
                                        <TextField
                                          value={editingRoleCustomValue}
                                          onChange={(e) => setEditingRoleCustomValue(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              const customRole = editingRoleCustomValue.trim();
                                              if (customRole) {
                                                handleSaveRole(member, customRole);
                                              } else {
                                                handleCancelRole();
                                              }
                                            }
                                          }}
                                          onBlur={() => {
                                            if (editingRoleCustomValue.trim()) {
                                              handleSaveRole(member, editingRoleCustomValue.trim());
                                            } else {
                                              handleCancelRole();
                                            }
                                          }}
                                          autoFocus
                                          label={t('customRole') || 'Custom Role'}
                                          placeholder={t('customRolePlaceholder') || 'Enter custom role'}
                                          size="small"
                                          fullWidth
                                          InputLabelProps={{ shrink: true }}
                                        />
                                     )}
                                   </FormControl>
                                  ) : (
                                    <Typography
                                      variant="body2"
                                      sx={{
                                        cursor: canEditProject ? 'pointer' : 'default',
                                        color: roleColorMap[String(member.role || member.displayRole || '').toLowerCase()],
                                        '&:hover': canEditProject
                                          ? { textDecoration: 'underline' }
                                          : {},
                                      }}
                                      onClick={() => handleStartEditRole(member)}
                                    >
                                      {getRoleLabelForDisplay(
                                        member.role || member.displayRole || '',
                                        currentProject.projectDomain || currentProject.project_domain
                                      )}
                                    </Typography>
                                  )}
                              </TableCell>
                              <TableCell>
                                {canChangeMasking ? (
                                  <FormControl size="small" variant="standard">
                                    <Select
                                      value={masking}
                                      onChange={(e) =>
                                        handleUpdateTeamMemberMasking(member, e.target.value)
                                      }
                                      displayEmpty
                                      inputProps={{ 'aria-label': 'Without label' }}
                                    >
                                      <MenuItem value="public">{t('masking_public') || 'Public'}</MenuItem>
                                      <MenuItem value="private">{t('masking_private') || 'Private'}</MenuItem>
                                      <MenuItem value="rejected">{t('masking_rejected') || 'Rejected'}</MenuItem>
                                    </Select>
                                  </FormControl>
                                ) : (
                                  <Chip
                                    icon={<MaskingIcon />}
                                    label={masking}
                                    color={maskingColor}
                                    size="small"
                                    variant="outlined"
                                  />
                              )}
</TableCell>
                               {canEditProject && (
                                 <TableCell align="right">
                                   {String(member.role || '').toLowerCase() === 'project owner' && (String(currentUserId || '') === String(member.userId || '') || isAdmin) && (
                                     <IconButton
                                       size="small"
                                       color="warning"
                                       onClick={() => setShowTransferDialog(true)}
                                       title={t('transfer_ownership') || 'Transfer Ownership'}
                                     >
                                       <WorkspacesRoundedIcon fontSize="small" />
                                     </IconButton>
                                   )}
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => handleDeleteTeamMember(member.id)}
                                      aria-label={t('delete') || 'DeleteRounded'}
                                    >
                                      <DeleteRoundedIcon fontSize="small" />
                                    </IconButton>
                                 </TableCell>
                               )}
                            </TableRow>
                          );
                        }
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {t('project_detail_no_team_members')}
                </Typography>
              )}
            </TabPanel>
{canEditProject && (
                 <TabPanel value={tabValue} index={7}>
                   <ContentAccessTab
                 contentType="project"
                 contentId={currentProject.id}
                 contentName={currentProject.projectname || ''}
                 heading={t('content_access_tab') || 'Access Settings'}
                 acl={normalizeAcl(currentProject.acl)}
                 canEdit={!!canEditProject}
                 allUsers={allUsers}
                 assignments={
                   Array.isArray(currentProject.team)
                     ? currentProject.team.map((member: any) => ({
                         id: member.id || member.userId || `team-${member.userId}`,
                         userId: member.userId,
                         targetUserId: member.userId,
                         targetEmail: member.user?.email || member.email || '',
                         role: member.displayRole || member.role,
                         masking: member.assignment?.masking || 'private',
                         displayName: member.name || member.user?.name || member.user?.email || 'Unknown',
                         isCreator: String(member.role || '').toLowerCase() === 'project owner',
                         status: member.assignment?.status || 'pending',
                       }))
                     : []
                 }
                 showMembersTab={false}
                 visibility={currentProject.visibility}
                 onVisibilityChanged={handleVisibilityChange}
                 status={currentProject.status}
                 onStatusChanged={handleStatusChange}
                  onAclChanged={() => {
                    projectService
                      .getProject(currentProject.id)
                      .then((p) => setCurrentProject(p))
                      .catch((err) => {
                        console.error('Failed to reload project after ACL update:', err);
                      });
                  }}
                  onAssignmentAdded={() => {
                    if (currentProject?.id) {
                      projectService.getProject(currentProject.id).then(setCurrentProject).catch(console.error);
                    }
                  }}
                />
                </TabPanel>
              )}
              <TabPanel value={tabValue} index={5}>
              {/* Project Deliverables */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: { xs: 2, sm: 3 },
                }}
              >
                <Box>
                  <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                    {t('deliverables')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('deliverablesDescription') || 'Outputs and results produced by completing this project'}
                  </Typography>
                </Box>
                    {canEditProject && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<AddRoundedIcon />}
                        onClick={() => { setAddResourceSource('deliverables'); setIsAddResourceModalOpen(true); }}
                      >
                         {t('deliverables_add') || 'AddRounded New Deliverables'}
                       </Button>
                 )}
             </Box>
              {projectResourcesError && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setProjectResourcesError('')}>
                  {projectResourcesError}
                </Alert>
              )}
              {loadingProjectResources ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                  <CircularProgress />
                </Box>
              ) : Array.isArray(projectDeliverables) && projectDeliverables.length > 0 ? (
                 <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ overflowX: 'auto' }}>
                   <Table size="small">
                     <TableHead>
                       <TableRow sx={{ bgcolor: 'action.hover' }}>
                         <TableCell sx={{ fontWeight: 700 }}>{t('resources_title')}</TableCell>
                         <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('resources_type')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('visibility_header')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('status_header')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }} align="right">{t('action_header')}</TableCell>
                       </TableRow>
                     </TableHead>
                    <TableBody>
                      {projectDeliverables.map((resource: Resource) => (
                        <TableRow key={resource.id} hover>
                          <TableCell>
                            <Link
                              to={`/resources/${resource.id}`}
                              style={{ textDecoration: 'none', color: 'inherit' }}
                            >
                                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                                  {resource.title || t('resources_untitled')}
                                </Typography>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={resource.type || 'resource'}
                              size="small"
                              color={
                                resource.type === 'material'
                                  ? 'primary'
                                  : resource.type === 'equipment'
                                    ? 'warning'
                                    : resource.type === 'service'
                                      ? 'success'
                                      : 'default'
                              }
                            />
                          </TableCell>
                          <TableCell>
                            {canEditProject ? (
                              <FormControl size="small" variant="standard">
                                <Select
                                  value={resource.visibility || 'private'}
                                  onChange={(e) => handleResourceVisibilityChange(resource.id, e.target.value)}
                                  displayEmpty
                                  inputProps={{ 'aria-label': 'Without label' }}
                                >
                                   <MenuItem value="public">{t('visibility_public')}</MenuItem>
                                   <MenuItem value="private">{t('visibility_private')}</MenuItem>
                                   <MenuItem value="hidden">{t('visibility_hidden')}</MenuItem>
                                </Select>
                              </FormControl>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                {resource.visibility || '—'}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            {canEditProject ? (
                              <FormControl size="small" variant="standard">
                                <Select
                                  value={resource.status || 'active'}
                                  onChange={(e) => handleResourceStatusChange(resource.id, e.target.value)}
                                  displayEmpty
                                  inputProps={{ 'aria-label': 'Without label' }}
                                >
                                   <MenuItem value="draft">{t('status_draft')}</MenuItem>
                                   <MenuItem value="active">{t('status_active')}</MenuItem>
                                   <MenuItem value="completed">{t('status_completed')}</MenuItem>
                                   <MenuItem value="archived">{t('status_archived')}</MenuItem>
                                </Select>
                              </FormControl>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                {resource.status || '—'}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">
                            {canEditProject && (
                              <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                                {!['for_sale', 'reserved', 'sold'].includes(resource.listing_status || '') && (
                                  <IconButton
                                    size="small"
                                    color="secondary"
                                    onClick={() => handleOpenMarketplaceDialog(resource)}
                                    title={t('marketplace_list_for_sale') || 'AddRounded to Marketplace'}
                                  >
                                    <MarketplaceIcon fontSize="small" />
                                  </IconButton>
                                )}
                                <IconButton
                                  size="small"
                                  onClick={() => {
                                    window.location.href = `/resources/${resource.id}/edit`;
                                  }}
                                  title={t('resources_edit_action')}
                                >
                                  <EditRoundedIcon fontSize="small" />
                                </IconButton>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => handleDeleteResource(resource.id)}
                                  title={t('resources_delete_action')}
                                >
                                  <DeleteRoundedIcon fontSize="small" />
                                </IconButton>
                              </Box>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {t('noDeliverables') || 'No deliverables yet. These are the outputs and results produced by this project.'}
                </Typography>
              )}
              <Divider sx={{ my: 3 }} />
              {/* Project Resources */}
              <Box sx={{ mb: 3 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: { xs: 2, sm: 3 },
                  }}
                >
                  <Box>
                    <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                      {t('resources') || 'Resources'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('resourcesDescription') || 'Inputs and resources required to perform this project'}
                    </Typography>
                  </Box>
                  {canEditProject && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddRoundedIcon />}
                      onClick={() => { setAddResourceSource('resources'); setIsAddResourceModalOpen(true); }}
                    >
                      {t('resources_upload_resource')}
                    </Button>
                  )}
                </Box>
                {projectResourcesError && (
                  <Alert severity="error" sx={{ mb: 2 }} onClose={() => setProjectResourcesError('')}>
                    {projectResourcesError}
                  </Alert>
                )}
                {loadingProjectInputResources ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : Array.isArray(projectInputResources) && projectInputResources.length > 0 ? (
                  <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ overflowX: 'auto' }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: 'action.hover' }}>
                          <TableCell sx={{ fontWeight: 700 }}>{t('resources_title')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>{t('resources_type')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('visibility_header')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>{t('status_header')}</TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }} align="right">{t('action_header')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {projectInputResources.map((resource: Resource) => (
                          <TableRow key={resource.id} hover>
                            <TableCell>
                              <Link
                                to={`/resources/${resource.id}`}
                                style={{ textDecoration: 'none', color: 'inherit' }}
                              >
                                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                                  {resource.resourcename || resource.name || resource.title || t('resources_untitled')}
                                </Typography>
                              </Link>
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={resource.type || 'resource'}
                                size="small"
                                color={
                                  resource.type === 'material'
                                    ? 'primary'
                                    : resource.type === 'equipment'
                                      ? 'warning'
                                      : resource.type === 'service'
                                        ? 'success'
                                        : 'default'
                                }
                              />
                            </TableCell>
                            <TableCell>
                              {canEditProject ? (
                                <FormControl size="small" variant="standard">
                                  <Select
                                    value={resource.visibility || 'private'}
                                    onChange={(e) => handleResourceVisibilityChange(resource.id, e.target.value)}
                                    displayEmpty
                                    inputProps={{ 'aria-label': 'Without label' }}
                                  >
                                    <MenuItem value="public">{t('visibility_public')}</MenuItem>
                                    <MenuItem value="private">{t('visibility_private')}</MenuItem>
                                    <MenuItem value="hidden">{t('visibility_hidden')}</MenuItem>
                                  </Select>
                                </FormControl>
                              ) : (
                                <Typography variant="caption" color="text.secondary">
                                  {resource.visibility || '—'}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell>
                              {canEditProject ? (
                                <FormControl size="small" variant="standard">
                                  <Select
                                    value={resource.status || 'active'}
                                    onChange={(e) => handleResourceStatusChange(resource.id, e.target.value)}
                                    displayEmpty
                                    inputProps={{ 'aria-label': 'Without label' }}
                                  >
                                    <MenuItem value="draft">{t('status_draft')}</MenuItem>
                                    <MenuItem value="active">{t('status_active')}</MenuItem>
                                    <MenuItem value="completed">{t('status_completed')}</MenuItem>
                                    <MenuItem value="archived">{t('status_archived')}</MenuItem>
                                  </Select>
                                </FormControl>
                              ) : (
                                <Typography variant="caption" color="text.secondary">
                                  {resource.status || '—'}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="right">
                              {canEditProject && (
                                <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                                  <IconButton
                                    size="small"
                                    component={Link}
                                    to={`/resources/${resource.id}/edit`}
                                    title={t('resources_edit_action')}
                                  >
                                    <EditRoundedIcon fontSize="small" />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDeleteResource(resource.id)}
                                    title={t('resources_delete_action')}
                                  >
                                    <DeleteRoundedIcon fontSize="small" />
                                  </IconButton>
                                </Box>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {t('noResourcesInput') || 'No resources yet. These are the inputs and resources required to perform this project.'}
                  </Typography>
                )}
              </Box>
            </TabPanel>
            <TabPanel value={tabValue} index={3}>
              {/* Documents */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: { xs: 2, sm: 3 },
                }}
              >
                <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('documents_section')}
                </Typography>
                {canEditProject && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => {
                      setShowAddDocument(true);
                      setEditingDocumentId(null);
                    }}
                  >
                    {t('project_detail_add_document')}
                  </Button>
                )}
              </Box>
              <DocumentsTable
                documents={normalizedDocuments}
                showActions={!!canEditProject}
                canEdit={!!canEditProject}
                onEdit={handleEditDocument}
                onDelete={handleDeleteDocument}
                onVisibilityChange={handleDocumentVisibilityChange}
                onView={(doc: ProjectDocument) => {
                  if (doc.url) window.open(doc.url, '_blank');
                }}
                onDownload={(doc: ProjectDocument) => {
                  if (doc.url) {
                    const a = document.createElement('a');
                    a.href = doc.url;
                    a.download = doc.name || 'download';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }
                }}
              />
              </TabPanel>
              <TabPanel value={tabValue} index={1}>
               {/* PMP Schedule */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {editingSchedule ? (
                  <ScheduleEditor
                    project={currentProject}
                    activities={activities}
                    onSave={handleScheduleSave}
                    onCancel={handleScheduleCancel}
                  />
                ) : (
                  <>
                     <Box
                       sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 2, sm: 3 } }}
                     >
                       <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>{t('schedulePmp')}</Typography>
                      {canEditProject && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditRoundedIcon />}
                          onClick={() => setEditingSchedule(true)}
                        >
                          {t('edit') || 'EditRounded'}
                        </Button>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                      <Box
                        sx={{
                          flex: '1 1 280px',
                          border: '1px solid',
                          borderColor: 'primary.main',
                          borderRadius: 1,
                          p: { xs: 2, sm: 3 },
                          bgcolor: 'background.paper',
                          position: 'relative',
                          mt: 2,
                          overflow: 'visible',
                        }}
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{
                            position: 'absolute',
                            top: -10,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            px: 1,
                            color: 'primary.main',
                            fontWeight: 600,
                            bgcolor: 'background.paper',
                            fontSize: { xs: '0.8125rem', sm: '0.875rem' },
                          }}
                        >
                          {t('schedule_editor_planned_start_date')?.replace('Start Date', '').replace('Finish Date', '').trim() || 'Planned'}
                        </Typography>
                        <Grid container spacing={2} sx={{ mt: 1 }}>
                          <Grid item xs={6}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('schedule_editor_planned_start_date')?.replace('Planned ', '') || 'Start'}
                              </Typography>
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {(() => {
                                  return toDisplayDate(
                                    currentProject?.schedule?.plannedStartDate ?? '',
                                    useUserStore.getState().settings?.dateFormat
                                  ) || '-';
                                })()}
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={6}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('schedule_editor_planned_finish_date')?.replace('Planned ', '') || 'Finish'}
                              </Typography>
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {(() => {
                                  return toDisplayDate(
                                    currentProject?.schedule?.plannedFinishDate ?? '',
                                    useUserStore.getState().settings?.dateFormat
                                  ) || '-';
                                })()}
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                      </Box>
                      {(currentProject?.schedule?.actualStartDate || currentProject?.schedule?.actualFinishDate) && (
                      <Box
                        sx={{
                          flex: '1 1 280px',
                          border: '1px solid',
                          borderColor: 'success.main',
                          borderRadius: 1,
                          p: { xs: 2, sm: 3 },
                          bgcolor: 'background.paper',
                          position: 'relative',
                          mt: 2,
                          overflow: 'visible',
                        }}
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{
                            position: 'absolute',
                            top: -10,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            px: 1,
                            color: 'success.main',
                            fontWeight: 600,
                            bgcolor: 'background.paper',
                            fontSize: { xs: '0.8125rem', sm: '0.875rem' },
                          }}
                        >
                            {t('actual_start_date')?.replace('Start Date', '').replace('Finish Date', '').trim() || 'Actual'}
                          </Typography>
                          <Grid container spacing={2} sx={{ mt: 1 }}>
                            <Grid item xs={6}>
                              <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="body2" color="text.secondary">
                                  {t('actual_start_date')?.replace('Actual ', '') || 'Start'}
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                  {(() => {
                                    return toDisplayDate(
                                      currentProject?.schedule?.actualStartDate || '',
                                      useUserStore.getState().settings?.dateFormat
                                    ) || '-';
                                  })()}
                                </Typography>
                              </Box>
                            </Grid>
                            <Grid item xs={6}>
                              <Box sx={{ textAlign: 'center' }}>
                                <Typography variant="body2" color="text.secondary">
                                  {t('actual_finish_date')?.replace('Actual ', '') || 'Finish'}
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                  {(() => {
                                    return toDisplayDate(
                                      currentProject?.schedule?.actualFinishDate || '',
                                      useUserStore.getState().settings?.dateFormat
                                    ) || '-';
                                  })()}
                                </Typography>
                              </Box>
                            </Grid>
                          </Grid>
                        </Box>
                      )}
                    </Box>
                  </>
                )}
                {/* Project Structure (WBS) */}
                {!editingSchedule && (
                  <>
                    <Box sx={{ mb: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Typography variant="h6">{t('projectStructureWbs')}</Typography>
                        <Box
                          component="button"
                          type="button"
                          onClick={() => setShowWbs((v) => !v)}
                          aria-expanded={showWbs}
                          sx={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'text.secondary',
                            display: 'inline-flex',
                            alignItems: 'center',
                            fontSize: { xs: '1.125rem', sm: '1.25rem' },
                            lineHeight: 1,
                            p: 0,
                            gap: 0.5,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{ display: 'inline-block', width: 14, textAlign: 'center' }}
                          >
                            {showWbs ? '▾' : '▸'}
                          </span>
                          <span style={{ fontSize: '0.75rem' }}>
                             {showWbs ? t('collapseWbs') : t('expandWbs')}
                           </span>
                   </Box>
               </Box>
                      {showWbs && (
                       <Box>
                           <ProjectWBS
                             project={currentProject}
                             activities={activities}
                             expanded={showWbs}
                           />
                       </Box>
                     )}
                   </Box>
                  {/* Timeline */}
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <Typography variant="h6">{t('timeline')}</Typography>
                       <Box
                         component="button"
                         type="button"
                         onClick={() => setShowTimeline((v) => !v)}
                         aria-expanded={showTimeline}
                         sx={{
                           background: 'none',
                           border: 'none',
                           cursor: 'pointer',
                           color: 'text.secondary',
                           display: 'inline-flex',
                           alignItems: 'center',
                           fontSize: { xs: '1.125rem', sm: '1.25rem' },
                           lineHeight: 1,
                           p: 0,
                           gap: 0.5,
                         }}
                       >
                         <span
                           aria-hidden="true"
                           style={{ display: 'inline-block', width: 14, textAlign: 'center' }}
                         >
                           {showTimeline ? '▾' : '▸'}
                         </span>
                         <span style={{ fontSize: '0.75rem' }}>
                           {showTimeline ? t('collapseTimeline') : t('expandTimeline')}
                         </span>
                       </Box>
                    </Box>
                    {showTimeline && (
                      <Timeline
                        title={t('schedule_editor_project_timeline')}
                        items={
                          Array.isArray(activities)
                            ? activities
                                 .map((a: Activity, i: number) => {
                                  const s =
                                    a.schedule?.plannedStartDate ||
                                    a.startDate ||
                                    a.date ||
                                    a.createdAt;
                                  const f =
                                    a.schedule?.plannedFinishDate ||
                                    a.finishDate ||
                                    a.endDate ||
                                    null;
                                  const startD = s ? new Date(s) : null;
                                  const finishD = f ? new Date(f) : null;
                                  const key = String(a.id || a.title || `act-${i}`);
                                  const palette = [
                                    '#1e88e5',
                                    '#43a047',
                                    '#8e24aa',
                                    '#fb8c00',
                                    '#e53935',
                                    '#00acc1',
                                    '#7cb342',
                                    '#5e35b1',
                                    '#00897b',
                                    '#f4511e',
                                  ];
                                  const hashCode = (str: string) => {
                                    let h = 0;
                                    for (let k = 0; k < str.length; k++)
                                      h = (h * 31 + str.charCodeAt(k)) | 0;
                                    return Math.abs(h);
                                  };
                                  const color = palette[hashCode(key) % palette.length];
                                  if (!startD) return null;
                                  return {
                                    key,
                                    title: a.title || 'Activity',
                                    start: startD,
                                    finish:
                                      finishD && finishD.getTime() >= startD.getTime()
                                        ? finishD
                                        : null,
                                    color,
                                  };
                                })
                                .filter(
                                  (
                                    x
                                  ): x is {
                                    key: string;
                                    title: string;
                                    start: Date;
                                    finish: Date | null;
                                    color: string;
                                  } => x !== null
                                )
                            : []
                        }
                        milestones={
                          Array.isArray(currentProject?.schedule?.milestones)
                             ? currentProject.schedule.milestones.filter((m: any) => m && typeof m === 'object').map((m: Record<string, unknown>, i: number) => ({
                                id: String(m.id || `m-${i}`),
                                name: String(m.name || m.title || ''),
                                plannedDate: m.plannedDate == null ? undefined : String(m.plannedDate),
                                endDate: m.endDate == null ? undefined : String(m.endDate),
                                date: m.date == null ? undefined : String(m.date),
                              }))
                            : []
                        }
                        forcedStart={
                          currentProject?.schedule?.plannedStartDate
                            ? new Date(currentProject.schedule.plannedStartDate)
                            : null
                        }
                        forcedEnd={
                          currentProject?.schedule?.plannedFinishDate
                            ? new Date(currentProject.schedule.plannedFinishDate)
                            : null
                        }
                         canEdit={!!canEditProject}
                         expanded={showTimeline}
                         dateFormat={useUserStore.getState().settings?.dateFormat}
                           activityMilestoneMap={activityMilestoneMap as Record<string, string | number>}
                       />
                     )}
                   </Box>
                  </>
                )}
              </Box>
             </TabPanel>
             <TabPanel value={tabValue} index={0}>
               {/* Activities */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: { xs: 2, sm: 3 },
                }}
              >
                <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('project_detail_activities_tab')}
                </Typography>
                {canEditProject && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => {
                      if (!currentProject || !Array.isArray(currentProject?.schedule?.milestones)) {
                        setError(t('project_detail_schedule_not_ready') || 'Project schedule is not ready yet.');
                        return;
                      }
                      setShowAddActivity(true);
                    }}
                  >
                    {t('project_detail_add_activity') || 'AddRounded Activity'}
                  </Button>
                )}
              </Box>
              <AddActivityDialog
                open={showAddActivity}
                onClose={() => setShowAddActivity(false)}
                onSubmit={handleAddActivity}
                isSubmitting={savingActivity}
                error={error}
                allUsers={allUsers}
                projects={[]}
                lockedProjectName={currentProject?.projectname || id}
                lockedProjectId={id}
                milestones={Array.isArray(currentProject?.schedule?.milestones) ? currentProject.schedule.milestones : []}
                defaultMilestoneId={getImplementationMilestoneId()}
                defaultMilestoneIndex={0}
              />
              {Array.isArray(activities) && activities.length > 0 ? (
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>{t('project_detail_activity_name') || 'Name'}</TableCell>
                        <TableCell>{t('project_detail_activity_start') || 'Start'}</TableCell>
                        <TableCell>{t('project_detail_activity_end') || 'End'}</TableCell>
                        <TableCell>{t('activity_coordinator') || 'Coordinator'}</TableCell>
                        <TableCell>{t('actions') || 'Actions'}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                       {(Array.isArray(activities) ? activities : []).map(
                         (activity: Activity, idx: number) => {
                          return (
                            <TableRow key={activity.id || idx}>
                              <TableCell>{idx + 1}</TableCell>
                              <TableCell>
                                <Link
                                  to={`/activities/${activity.id}`}
                                  style={{ textDecoration: 'none', color: 'inherit' }}
                                >
                                  <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                                    {activity.title || ''}
                                  </Typography>
                                </Link>
                              </TableCell>
                              <TableCell>
                                {toDisplayDate(
                                  activity.schedule?.plannedStartDate ||
                                    activity.start_date ||
                                    activity.planned_start_date ||
                                    '',
                                  useUserStore.getState().settings?.dateFormat
                                ) || '—'}
                              </TableCell>
                              <TableCell>
                                {toDisplayDate(
                                  activity.schedule?.plannedFinishDate ||
                                    activity.finish_date ||
                                    activity.planned_finish_date ||
                                    '',
                                  useUserStore.getState().settings?.dateFormat
                                ) || '—'}
                              </TableCell>
                              <TableCell> {getCoordinatorDisplayName(activity)} </TableCell>
                              <TableCell>
                                {canEditProject && (
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDeleteActivity(activity.id)}
                                    aria-label={t('delete') || 'DeleteRounded'}
                                  >
                                    <DeleteRoundedIcon fontSize="small" />
                                  </IconButton>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        }
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {t('project_detail_no_activities') || 'No activities yet.'}
                </Typography>
              )}
            </TabPanel>
          </Card>
          {/* Marketplace Listing Dialog */}
          {showMarketplaceDialog && (
            <Dialog open={showMarketplaceDialog} onClose={handleCloseMarketplaceDialog} maxWidth="xs" fullWidth>
              <DialogTitle>{t('marketplace_list_dialog_title') || 'List Resource for Sale'}</DialogTitle>
              <DialogContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                  <TextField
                    label={t('marketplace_price_label') || 'Price'}
                    type="number"
                    value={marketplacePrice}
                    onChange={(e) => setMarketplacePrice(e.target.value)}
                    inputProps={{ min: 0, step: '0.01' }}
                    required
                  />
                  <FormControl>
                    <InputLabel shrink>{t('marketplace_currency_label') || 'Currency'}</InputLabel>
                    <Select
                      value={marketplaceCurrency}
                      label={t('marketplace_currency_label') || 'Currency'}
                      onChange={(e) => setMarketplaceCurrency(e.target.value)}
                    >
                      <MenuItem value="USD">USD</MenuItem>
                      <MenuItem value="EUR">EUR</MenuItem>
                      <MenuItem value="GBP">GBP</MenuItem>
                      <MenuItem value="IRR">IRR</MenuItem>
                      <MenuItem value="OTHER">OTHER</MenuItem>
                    </Select>
                  </FormControl>
                  <TextField
                    label={t('marketplace_listing_notes_label') || 'Notes (optional)'}
                    value={marketplaceNotes}
                    onChange={(e) => setMarketplaceNotes(e.target.value)}
                    multiline
                    rows={3}
                  />
                </Box>
              </DialogContent>
              <DialogActions>
                <Button onClick={handleCloseMarketplaceDialog} disabled={marketplaceLoading}>
                  {t('common_cancel') || 'Cancel'}
                </Button>
                <Button onClick={handleListForSale} variant="contained" disabled={marketplaceLoading}>
                  {marketplaceLoading ? <CircularProgress size={20} /> : (t('marketplace_list_for_sale') || 'List for Sale')}
                </Button>
            </DialogActions>
          </Dialog>
        )}
        {showListingConfirmDialog && (
          <Dialog open={showListingConfirmDialog} onClose={() => setShowListingConfirmDialog(false)} maxWidth="xs" fullWidth>
            <DialogTitle>{t('marketplace_confirm_list_title') || 'Confirm Listing'}</DialogTitle>
            <DialogContent>
              <Typography variant="body2" color="text.secondary">
                {t('marketplace_confirm_list_message') || 'Listing this resource will make it public. Are you sure you want to continue?'}
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowListingConfirmDialog(false)} disabled={marketplaceLoading}>
                {t('common_cancel') || 'Cancel'}
              </Button>
              <Button onClick={handleConfirmListing} variant="contained" disabled={marketplaceLoading}>
                {marketplaceLoading ? <CircularProgress size={20} /> : (t('marketplace_confirm_list') || 'Confirm')}
              </Button>
            </DialogActions>
          </Dialog>
        )}
        {/* AddRounded Document Dialog */}
          <Dialog
            open={showAddDocument}
            onClose={() => setShowAddDocument(false)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>
              {editingDocumentId
                ? t('project_detail_edit_document') || 'EditRounded Document'
                : t('project_detail_add_document') || 'AddRounded Document'}
            </DialogTitle>
            <DialogContent>
              <Box sx={{ pt: 2 }}>
                <Box sx={{ mb: 2 }}>
                  <TextField
                    label={t('document_title') || 'Document Title'}
                    fullWidth
                    value={documentTitle}
                    onChange={(e) => setDocumentTitle(e.target.value)}
                    placeholder={t('document_title_placeholder') || 'Enter document title'}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <TextField
                    label={t('document_description') || 'DescriptionRounded'}
                    fullWidth
                    multiline
                    rows={2}
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder={
                      t('document_description_placeholder') || 'Enter document description'
                    }
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{t('visibility') || 'VisibilityRounded'}</InputLabel>
                    <Select
                      value={documentVisibility}
                      label={t('visibility') || 'VisibilityRounded'}
                      onChange={(e) => setDocumentVisibility(e.target.value)}
                    >
                      <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
                      <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
                      <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
                      <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
                <Box sx={{ mb: 2 }}>
                  <input
                    accept="*/*"
                    id="document-file-input"
                    type="file"
                    style={{ display: 'none' }}
                    disabled={!!editingDocumentId}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setDocumentFile(file);
                      setDocumentFileName(file ? file.name : '');
                    }}
                  />
                  <label htmlFor="document-file-input">
                    <Button
                      variant="outlined"
                      component="span"
                      fullWidth
                      startIcon={<AddRoundedIcon />}
                      disabled={!!editingDocumentId}
                    >
                      {documentFileName || t('select_file') || 'Select File'}
                    </Button>
                  </label>
                </Box>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => {
                  setShowAddDocument(false);
                  setEditingDocumentId(null);
                  setDocumentTitle('');
                  setDocumentDescription('');
                  setDocumentFile(null);
                  setDocumentFileName('');
                  setDocumentFileUrl('');
                  setDocumentVisibility('public');
                }}
                disabled={savingDocument}
              >
                {t('cancel') || 'Cancel'}
              </Button>
              <Button onClick={handleAddDocument} variant="contained" disabled={savingDocument}>
                {savingDocument ? t('savingEllipsis') || 'Saving...' : t('save') || 'Save'}
              </Button>
            </DialogActions>
          </Dialog>
          {/* AddRounded Team Member Dialog */}
          <Dialog
            open={showAddTeamMember}
            onClose={() => setShowAddTeamMember(false)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>{t('project_detail_add_team_member') || 'AddRounded Team Member'}</DialogTitle>
            <DialogContent>
              <Box sx={{ pt: 2 }}>
                 <Box sx={{ mb: 2 }}>
                     <EntityAutocomplete
                       entityType="user"
                        onSelect={(user) => {
                          setNewTeamSelectedUser(user);
                        }}
                        onValueChange={(_val) => {}}
                       inputName="no-autofill-team-member"
                        placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
                        showAllOnFocus={true}
                        allowCreate={true}
                        showSecondaryText={true}
                       roleLabel={t('role') || 'Role'}
                       allUsers={allUsers}
                       createEndpoint="/users/create-placeholder"
                       createPayload={{ role: 'user' }}
                       label={t('name') || 'Name/Email/Phone'}
                       variant="outlined"
                     />
                  </Box>
                <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth>
                     <InputLabel shrink>{t('role') || 'Role'}</InputLabel>
                    <Select
                      value={newTeamRole}
                      label={t('role') || 'Role'}
                      onChange={(e) => {
                        setNewTeamRole(e.target.value);
                        if (e.target.value !== 'other') {
                          setNewTeamCustomRole('');
                        }
                      }}
                     >
                       {getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                         .filter((role) => role.value.toLowerCase() !== 'owner')
                         .map((role) => (
                           <MenuItem key={role.value} value={role.value}>
                             {t(role.labelKey) || role.labelEn}
                           </MenuItem>
                         ))}
                       <MenuItem value="other">{t('other')}</MenuItem>
                     </Select>
                  </FormControl>
                  {newTeamRole === 'other' && (
                    <TextField
                      margin="dense"
                      label={t('customRole') || 'Custom Role'}
                      fullWidth
                      size="small"
                      value={newTeamCustomRole}
                      onChange={(e) => setNewTeamCustomRole(e.target.value)}
                      placeholder={t('customRolePlaceholder') || 'Enter custom role'}
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                </Box>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowAddTeamMember(false)} disabled={savingTeam}>
                {t('cancel') || 'Cancel'}
              </Button>
              <Button
                onClick={handleAddTeamMember}
                variant="contained"
                disabled={
                  savingTeam ||
                  !newTeamSelectedUser ||
                  !newTeamRole.trim() ||
                  (newTeamRole.trim() === 'other' && !newTeamCustomRole.trim())
                }
              >
                {savingTeam ? t('addingEllipsis') || 'Adding...' : t('add') || 'AddRounded'}
              </Button>
            </DialogActions>
          </Dialog>
          {/* EditRounded Team Member Dialog */}
          <Dialog
            open={showEditTeamMember}
            onClose={() => setShowEditTeamMember(false)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>{t('project_detail_edit_team_member') || 'EditRounded Team Member'}</DialogTitle>
            <DialogContent>
              <Box sx={{ pt: 2 }}>
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    {t('name') || 'Name'}
                  </Typography>
                  <EntityAutocomplete
                    entityType="user"
                    onSelect={(user) => {
                      setEditTeamSelectedUser(user);
                      setEditTeamName(user?.username || user?.name || user?.email || '');
                    }}
                    onValueChange={(val) => {
                      setEditTeamName(val);
                      setEditTeamSelectedUser(null);
                    }}
                    inputName="no-autofill-edit-team-member"
                    placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
                    showAllOnFocus={true}
                    allowCreate={true}
                    roleLabel={t('role') || 'Role'}
                    allUsers={allUsers}
                    initialValue={editTeamName}
                    selectedItemId={editTeamSelectedUser?.id}
                    createEndpoint="/users/create-placeholder"
                    createPayload={{ role: 'user' }}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth>
                     <InputLabel shrink>{t('role') || 'Role'}</InputLabel>
                    <Select
                      value={editTeamRole}
                      label={t('role') || 'Role'}
                      onChange={(e) => setEditTeamRole(e.target.value)}
                    >
                      {getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                        .filter((role) => role.value.toLowerCase() !== 'owner')
                        .map((role) => (
                          <MenuItem key={role.value} value={role.value}>
                            {t(role.labelKey) || role.labelEn}
                          </MenuItem>
                        ))}
                      <MenuItem value="other">{t('other')}</MenuItem>
                    </Select>
                  </FormControl>
                  {editTeamRole === 'other' && (
                    <TextField
                      margin="dense"
                      label={t('customRole') || 'Custom Role'}
                      fullWidth
                      size="small"
                      value={editTeamCustomRole}
                      onChange={(e) => setEditTeamCustomRole(e.target.value)}
                      placeholder={t('customRolePlaceholder') || 'Enter custom role'}
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                </Box>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowEditTeamMember(false)} disabled={savingEditTeam}>
                {t('cancel') || 'Cancel'}
              </Button>
              <Button
                onClick={handleSaveScheduleTeamMemberEdit}
                variant="contained"
                disabled={savingEditTeam}
              >
                {savingEditTeam ? t('savingEllipsis') || 'Saving...' : t('save') || 'Save'}
              </Button>
            </DialogActions>
          </Dialog>

          <AddResourceModal
            open={isAddResourceModalOpen}
            onClose={() => setIsAddResourceModalOpen(false)}
            source={addResourceSource}
            projectId={id}
            onSuccess={(resource) => {
              if (id) loadProjectResources(id);
              if (resource?.id) {
                navigate('/posts/create', {
                  state: {
                    entityId: resource.id,
                    entityType: 'resource',
                    entityName: resource.title || resource.servicename || '',
                    returnTo: `/projects/${id}`,
                  },
                });
              }
            }}
          />

          <ConfirmDeleteDialog
            open={deleteConfirmOpen}
            onClose={() => {
              setDeleteConfirmOpen(false);
              setDeleteTarget(null);
            }}
            onConfirm={async () => {
              if (!deleteTarget) return;
              switch (deleteTarget.type) {
                case 'resource':
                  await handleDeleteResourceConfirm();
                  break;
                case 'activity':
                  await handleDeleteActivityConfirm();
                  break;
                case 'teamMember':
                  await handleDeleteTeamMemberConfirm();
                  break;
                case 'document':
                  await handleDeleteDocumentConfirm();
                  break;
              }
            }}
            title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
            message={
              deleteTarget?.type === 'resource'
                ? t('confirmDeleteResource') || 'Are you sure you want to delete this resource? This action cannot be undone.'
                : deleteTarget?.type === 'activity'
                  ? t('confirmDeleteActivity') || 'Are you sure you want to delete this activity? This action cannot be undone.'
                  : deleteTarget?.type === 'teamMember'
                    ? t('confirmDelete') || 'Are you sure you want to delete this team member?'
                    : deleteTarget?.type === 'document'
                      ? t('confirmDelete') || 'Are you sure you want to delete this document?'
                      : t('confirmDelete') || 'Are you sure you want to delete this item?'
            }
            loading={deleteLoading}
            entityName={deleteTarget?.name}
          />
        </Box>

        <Dialog open={showTransferDialog} onClose={() => setShowTransferDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ pb: 1 }}>{t('transfer_ownership') || 'Transfer Project Ownership'}</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {t('transfer_ownership_warning') || 'This action will transfer the owner role to another user. The previous owner will lose all owner privileges.'}
              </Typography>
              <EntityAutocomplete
                entityType="user"
                onSelect={(entity) => {
                  if (entity?.id) setTransferTargetUserId(entity.id);
                  if (entity?.email) setTransferTargetUserId(entity.id || entity.email);
                }}
                inputName="no-autofill-transfer-project"
                placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
                showAllOnFocus={true}
                allowCreate={true}
                allUsers={allUsers}
                fetchEndpoint="/users/public"
              />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { setShowTransferDialog(false); setTransferTargetUserId(''); }}>{t('cancel') || 'Cancel'}</Button>
            <Button variant="contained" onClick={handleTransferOwnership} disabled={isTransferring || !transferTargetUserId}>
              {isTransferring ? <CircularProgress size={20} /> : t('transfer') || 'Transfer'}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </ErrorBoundary>
  );
};
export default ProjectDetail;





