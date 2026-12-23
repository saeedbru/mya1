import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Box,
  Container,
  Typography,
  CircularProgress,
  Alert,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Skeleton,
} from '@mui/material';
import {
  AddRounded as AddRoundedIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import projectService from '../services/project.service';
import activityService from '../../activities/services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { useProjectStore } from '../store/project.store';
import { Project, ProjectSchedule, ProjectTeamMember } from '../types/project.types';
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
import { getUserDisplayName } from '../../../utils/userDisplayName';
import authService from '../../auth/services/auth.service';
import { getDomainRoles, getRoleLabelForDisplay } from '../../../constants/projectDomainRoles';
import { isForbiddenRole } from '@a1/role-rules';
import { getStoredAuthToken, getStoredUser } from '../utils/authStorage';
import type { StoredUser } from '../utils/authStorage';
import { getProjectDisplayName } from '../utils/projectName';
import { apiFetch } from '../../../utils/api';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import StandardDialog from '../../../components/common/StandardDialog';
import { DetailEditActions, DetailFieldLabel } from '../../../components/common/detailEditForm';
import { detailEditCancelButtonSx, detailEditCoverBoxSx, detailEditFieldSx, detailEditGridSx, detailEditSaveButtonSx, detailEditTextareaSx, detailEditTriggerButtonSx } from '../../../components/common/detailEditStyles';
import ProjectDetailHeader from './projectDetail/ProjectDetailHeader';
import ProjectDetailDescription from './projectDetail/ProjectDetailDescription';
import ProjectDetailTabs, { type ProjectDocument, TabPanelSkeleton } from './projectDetail/ProjectDetailTabs';
const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentProject, setCurrentProject, addTeamMember } = useProjectStore();
  const [tabValue, setTabValue] = useState<number>(() => {
    const tab = searchParams.get('tab');
    if (tab === 'team') return 2;
    if (tab === 'documents') return 3;
    if (tab === 'media') return 4;
    const stored = sessionStorage.getItem('project-detail-tab');
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return 0;
  });
  const [pendingOpenAddMember, setPendingOpenAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState<Record<string, string | undefined>>({});
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [, setActivityMilestoneMap] = useState<Record<string, string | number>>({});
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [savingActivity, setSavingActivity] = useState(false);
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationDraft, setLocationDraft] = useState<{
    address: string;
    location: { lat: number | null; lng: number | null };
  } | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);
  const [savingBaseline, setSavingBaseline] = useState(false);
  const [baselineMessage, setBaselineMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [showEditProjectDialog, setShowEditProjectDialog] = useState(false);
  const autoEditProjectRef = useRef(false);
  const [showComments, setShowComments] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDomain, setNewProjectDomain] = useState('');
  const [newProjectCustomDomain, setNewProjectCustomDomain] = useState('');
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
  const updateActivityMilestoneMap = async (activityId: string, milestoneId: string | number | null | undefined) => {

    if (!id || !currentProject) return;
    const currentSchedule = currentProject.schedule || {};
    const currentMap = currentSchedule.activityMilestoneMap || {};
    const updatedMap = milestoneId !== undefined && milestoneId !== null ? { ...currentMap, [activityId]: milestoneId } : (({ [activityId]: _, ...rest }) => rest)(currentMap);
    const schedulePayload = { ...currentSchedule, activityMilestoneMap: updatedMap };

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

    if (id) loadProject(id);
  };

  const [albumFiles, setAlbumFiles] = useState<File[]>([]);
  const [albumPreviews, setAlbumPreviews] = useState<string[]>([]);
  const [savingAlbum, setSavingAlbum] = useState(false);
  // Team member addition states
  const [showAddTeamMember, setShowAddTeamMember] = useState(false);
  const [newTeamRole, setNewTeamRole] = useState('');
  const [newTeamSelectedUser, setNewTeamSelectedUser] = useState<UserProfile | null>(null);
  const [newTeamRoleStartDate, setNewTeamRoleStartDate] = useState('');
  const [newTeamRoleEndDate, setNewTeamRoleEndDate] = useState('');
  const [newTeamDescription, setNewTeamDescription] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
  const currentUser = getStoredUser();
  const currentUserId = String(currentUser?.id || currentUser?.userId || '');
  const isAdmin = ['admin'].includes(String(currentUser?.role || '').toLowerCase()) || String((currentUser as (StoredUser & { type?: string }) | null)?.type || '').toLowerCase() === 'admin';
  const teamMembers = useMemo(() => {
    if (!Array.isArray(currentProject?.team)) return [];
    return currentProject.team.filter((m: ProjectTeamMember) => String(m.role || '').toLowerCase() !== 'creator');
  }, [currentProject?.team]);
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
  }, [allUsers, currentUser]);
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
            const me = getStoredUser();
            const meId = String((me as any)?.id || (me as any)?.userId || '');
            if (meId && !users.some((u: any) => String(u?.id || '') === meId)) {
              users.unshift(me as any);
            }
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
  const canEditProject = (() => {
    try {
      const token = getStoredAuthToken();
      if (!token || !currentProject) return false;
      const userRaw = getStoredUser();
      if (!userRaw) return false;
      const user = userRaw;
      const role = String(user?.role || '').toLowerCase();
      const type = String((user as StoredUser & { type?: string })?.type || '').toLowerCase();
      if (role === 'admin' || type === 'admin') return true;
      const meId = String(user.id || user.userId || '');
      const team = Array.isArray(currentProject.team) ? currentProject.team : [];
      const hasPrivilegedTeamRole = team.some((m: ProjectTeamMember) => {
        if (!meId) return false;
        const masking = String((m.assignment as { masking?: string } | undefined)?.masking || 'private').toLowerCase();
        const memberRole = String(m.role || '').toLowerCase();
        return String(m.userId || '') === meId
          && (memberRole === 'project owner' || memberRole === 'editor')
          && masking !== 'rejected';
      });
      if (hasPrivilegedTeamRole) return true;
      const acl = currentProject.acl || {};
      const editArr = Array.isArray(acl.edit) ? acl.edit : [];
      const meEmail = String(user.email || '').toLowerCase();
      return !!meEmail && editArr.some((e: string) => String(e).toLowerCase() === meEmail);
    } catch (_) {
      return false;
    }
  })();
    useEffect(() => {
      const currentUserAnyId = currentUser?.id || currentUser?.userId;
      if (showAddTeamMember && !canEditProject && currentUserAnyId) {
        setNewTeamSelectedUser((prev: any) => prev || (currentUser as any));
      }
    }, [showAddTeamMember, canEditProject, currentUser]);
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
        } catch {
          /* ignore view-count errors */
        }
     } catch (err) {
       console.error('loadProject error', err);
       setError(err instanceof Error ? err.message : 'Failed to load project');
     } finally {
       setIsLoading(false);
     }
   }, [setCurrentProject]);
  const loadActivities = useCallback(async (projectId: string) => {
    setLoadingActivities(true);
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
    } finally {
      setLoadingActivities(false);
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
      const normalizeList = (data: unknown): Resource[] => {
        const record = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
        return Array.isArray(record.data)
          ? (record.data as Resource[])
          : Array.isArray(record.resources)
            ? (record.resources as Resource[])
            : Array.isArray(data)
              ? (data as Resource[])
              : [];
      };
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
        setProjectResourcesError(t('marketplace_invalid_price'));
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
      const message = (typeof data?.message === 'string' ? data.message : undefined) || (error?.message as string | undefined) || t('marketplace_list_failed');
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
      const message = (typeof data?.message === 'string' ? data.message : undefined) || (error?.message as string | undefined) || t('marketplace_list_failed');
      setProjectResourcesError(message);
    } finally {
      setMarketplaceLoading(false);
      setPendingListingData(null);
    }
  };

  const handleResourceStatusChange = async (resourceId: string, newStatus: string) => {
    setProjectResourcesError('');
    try {
      await resourceService.updateStatus(resourceId, newStatus);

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
        (error?.message as string | undefined) || t('activities_failed_delete_activity')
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
          setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(
            t('forbiddenEditProject')
          );
        else if (resp.status === 404)
          setError(
            (t('projectNotFound')) +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else
          setError(
            (t('saveFailed')) +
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
      const resolvedDomain = newProjectDomain === '__other__' ? newProjectCustomDomain.trim() : newProjectDomain;
      if (resolvedDomain !== currentDomain) {
        updateBody.projectDomain = resolvedDomain;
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
      const currentDesc: Record<string, string | undefined> = (currentProject.description as unknown as Record<string, string | undefined>) || {};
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
      setNewProjectCustomDomain('');
      setShowEditProjectDialog(false);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to save project');
    } finally {
      setSavingProject(false);
    }
  };
  const handleOpenProjectEdit = useCallback(() => {
    if (!currentProject) return;
    setNewProjectName(getProjectDisplayName(currentProject));
    const domainValue = (currentProject.projectDomain || currentProject.project_domain || '') as string;
    const known = projectDomains.some((g) => g.options.some((opt) => opt.value === domainValue));
    if (domainValue && !known) {
      setNewProjectDomain('__other__');
      setNewProjectCustomDomain(domainValue);
    } else {
      setNewProjectDomain(domainValue);
      setNewProjectCustomDomain('');
    }
    setOriginalCoverUrl(currentProject.coverimage || '');
    setCoverRemoved(false);
    setDescriptionDraft((currentProject.description as Project['description']) || {});
    setShowEditProjectDialog(true);
  }, [currentProject]);
  const handleCloseProjectEdit = () => {
    if (savingProject) return;
    setShowEditProjectDialog(false);
    setNewProjectName('');
    setNewProjectDomain('');
    setNewProjectCustomDomain('');
    setCoverRemoved(false);
    setCoverFile(null);
    setCoverPreview('');
    setCurrentProject((prev: Project | null) =>
      prev ? { ...prev, coverimage: originalCoverUrl } : prev
    );
    setDescriptionDraft((currentProject?.description as Project['description']) || {});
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
  const handleActivityDatesChange = async (activityId: string, start: Date, finish: Date | null) => {
    const act = activities.find((a) => String(a.id) === activityId);
    if (!act) return;
    const prevActivities = activities;
    const startStr = typeof start === 'string' ? start : start.toISOString().slice(0, 10);
    const finishStr = finish ? (typeof finish === 'string' ? finish : finish.toISOString().slice(0, 10)) : undefined;
    const newSchedule = {
      ...(act.schedule || {}),
      plannedStartDate: startStr,
      ...(finishStr !== undefined ? { plannedFinishDate: finishStr } : {}),
    };
    setActivities((prev) =>
      prev.map((a) =>
        String(a.id) === activityId
          ? {
              ...a,
              schedule: newSchedule,
              planned_start_date: startStr,
              ...(finishStr !== undefined ? { planned_finish_date: finishStr } : {}),
            }
          : a
      )
    );
    try {
      await activityService.updateSchedule(activityId, newSchedule);
    } catch (err: unknown) {
      setActivities(prevActivities);
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || t('schedule_editor_failed_save_schedule'));
    }
  };
  const handleLinkCreate = async (predecessorId: string, successorId: string) => {
    const succ = activities.find((a) => String(a.id) === successorId);
    if (!succ) return;
    const prevActivities = activities;
    const existingDeps = Array.isArray(succ.schedule?.dependencies) ? succ.schedule.dependencies : [];
    const newDeps = [...existingDeps, { predecessorId, type: 'FS', lagDays: 0 }];
    const newSchedule = { ...(succ.schedule || {}), dependencies: newDeps };
    setActivities((prev) =>
      prev.map((a) => (String(a.id) === successorId ? { ...a, schedule: newSchedule } : a))
    );
    try {
      await activityService.updateSchedule(successorId, newSchedule);
    } catch {
      setActivities(prevActivities);
      setError(t('pmp_link_save_failed'));
    }
  };
  const handleLinkDelete = async (successorId: string, predecessorId: string) => {
    const succ = activities.find((a) => String(a.id) === successorId);
    if (!succ) return;
    const prevActivities = activities;
    const existingDeps = Array.isArray(succ.schedule?.dependencies) ? succ.schedule.dependencies : [];
    const newDeps = existingDeps.filter((d) => String(d.predecessorId) !== String(predecessorId));
    const newSchedule = { ...(succ.schedule || {}), dependencies: newDeps };
    setActivities((prev) =>
      prev.map((a) => (String(a.id) === successorId ? { ...a, schedule: newSchedule } : a))
    );
    try {
      await activityService.updateSchedule(successorId, newSchedule);
    } catch {
      setActivities(prevActivities);
      setError(t('pmp_link_save_failed'));
    }
  };
  const handleCaptureBaseline = async () => {
    if (!canEditProject) return;
    setSavingBaseline(true);
    setBaselineMessage(null);
    const capturedAt = new Date().toISOString();
    const prevActivities = activities;
    let count = 0;
    const optimistic = activities.map((a) => {
      const s = a.schedule?.plannedStartDate || a.startDate || a.date || a.createdAt || null;
      const f = a.schedule?.plannedFinishDate || a.finishDate || a.endDate || null;
      if (!s && !f) return a;
      count += 1;
      return {
        ...a,
        schedule: {
          ...(a.schedule || {}),
          baseline: { plannedStartDate: s, plannedFinishDate: f, capturedAt },
        },
      };
    });
    setActivities(optimistic);
    try {
      for (const a of optimistic) {
        if (a.id && a.schedule?.baseline) {
          await activityService.updateSchedule(String(a.id), a.schedule);
        }
      }
      setBaselineMessage({ text: t('pmp_baseline_saved', { count }), isError: false });
    } catch {
      setActivities(prevActivities);
      setBaselineMessage({ text: t('pmp_baseline_failed'), isError: true });
    } finally {
      setSavingBaseline(false);
    }
  };
  const handleScheduleSave = async ({ schedule }: { schedule: ProjectSchedule }) => {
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
  const newTeamCustomRoleForbidden = newTeamRole === 'other' && isForbiddenRole(newTeamCustomRole, 'project');
  const canCreateNewTeamMember = Boolean(newTeamRole) &&
    (newTeamRole !== 'other' || Boolean(newTeamCustomRole.trim())) &&
    !newTeamCustomRoleForbidden;
  // Handle adding team member
  const handleAddTeamMember = async () => {
    if (!id) return;
    const selectedUserId = String(newTeamSelectedUser?.id || (newTeamSelectedUser as unknown as { userId?: string } | null)?.userId || '');
    if (!canEditProject && selectedUserId !== String(currentUserId || '')) return;
    const roleSel = newTeamRole.trim();
    const finalRole = roleSel === 'other' ? newTeamCustomRole.trim() : roleMap[roleSel] || roleSel;
    if (!newTeamSelectedUser) {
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
    if (isForbiddenRole(finalRole, 'project')) {
      setError(t('roleNotAllowed'));
      return;
    }
    const nameForApi =
      newTeamSelectedUser.username || newTeamSelectedUser.email || newTeamSelectedUser.name || '';
    await addTeamMemberToProject(nameForApi, finalRole, selectedUserId || undefined);
  };
  // AddRounded team member to project
    const addTeamMemberToProject = async (nameForApi: string, finalRole: string, userId?: string) => {
      try {
        setSavingTeam(true);
        setError('');
        const body: Record<string, unknown> = {
          name: nameForApi,
          role: finalRole,
          category: 'team',
          displayRole: getRoleLabelForDisplay(
            newTeamRole.trim() === 'other' ? newTeamCustomRole.trim() : newTeamRole.trim(),
            currentProject?.projectDomain || currentProject?.project_domain
          ),
          roleStartDate: newTeamRoleStartDate || null,
          roleEndDate: newTeamRoleEndDate || null,
          description: newTeamDescription.trim() || null,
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
          setError(t('enterNameAndRole'));
        else if (code === 'project_not_found')
          setError(t('projectNotFound'));
        else if (code === 'owner_already_exists')
          setError(t('ownerAlreadyExists'));
        else if (code === 'system_role_not_assignable')
          setError(t('systemRoleNotAssignable'));
        else if (code === 'duplicate_role_for_user')
          setError(t('duplicateRoleForUser'));
        else if (code === 'cannot_remove_owner_role')
          setError(t('cannotRemoveOwnerRole'));
        else if (code === 'cannot_assign_owner_role')
          setError(t('cannotAssignOwnerRole'));
        else if (code === 'ROLE_NOT_ALLOWED')
          setError(t('roleNotAllowed'));
        else if (resp.status === 401)
          setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditProject'));
        else if (resp.status === 404) setError(t('projectNotFound'));
        else
          setError(
            (t('saveFailed')) + (backendMessage ? ': ' + backendMessage : '')
          );
        console.error('add team member failed:', { status: resp.status, body: text || err });
        return;
      }
      const data = await resp.json().catch(() => null);
      if (id) {
        setCurrentProject((prev) => {
          if (!prev || !data || typeof data !== 'object') return prev;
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
      setNewTeamRoleStartDate('');
      setNewTeamRoleEndDate('');
      setNewTeamDescription('');
      setShowAddTeamMember(false);
      if (id) {
        navigate(`/projects/${id}?tab=team`, { replace: true });
      }
    } catch (e) {
      console.error('add team member failed', e);
      setError(t('saveFailed'));
    } finally {
      setSavingTeam(false);
    }
  };
  // Handle deleting team member
  const handleDeleteTeamMember = async (memberId: string) => {
    if (!id || !canEditProject) return;
    const member = (currentProject?.team || []).find((m: ProjectTeamMember) => m.id === memberId || m.userId === memberId);
    setDeleteTarget({ type: 'teamMember', id: memberId, name: getUserDisplayName(member?.user || member, '') });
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
        if (resp.status === 401) setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditProject'));
        else if (resp.status === 404)
          setError(
            (t('projectNotFound')) +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else setError(backendMessage || t('failedToDeleteTeamMember'));
      }
      if (id) loadProject(id);
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || t('failedToDeleteTeamMember'));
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

      await projectService.updateTeamMemberMasking(id, memberId, newMasking);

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
    const finalRole = role === 'other' ? (editingRoleCustomValue.trim() || '') : role;
    if (isForbiddenRole(finalRole, 'project')) {
      setError(t('roleNotAllowed'));
      return;
    }
    const displayRole = getRoleLabelForDisplay(role, currentProject?.projectDomain || currentProject?.project_domain);
    const ownerRoleLower = String('Project Owner').toLowerCase();
    if (String(role || '').toLowerCase() === ownerRoleLower) {
      setError(t('ownerAlreadyExists'));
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
    if (!canEditProject || !doc?.id) return;
    setEditingDocumentId(doc.id);
    setDocumentTitle(doc.name || doc.title || '');
    setDocumentDescription(doc.description || '');
    setDocumentFileName(doc.fileName || doc.name || '');
    setDocumentFile(null);
    setDocumentVisibility(doc.visibility || 'public');
    setShowAddDocument(true);
  };
  const handleDocumentVisibilityChange = async (doc: ProjectDocument, newVisibility: string) => {
    if (!id || !canEditProject) return;
    try {
      const resp = await apiFetch(`/api/v1/documents/${encodeURIComponent(String(doc.id))}`, {
        method: 'PUT',
        body: JSON.stringify({ visibility: newVisibility }),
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
      setError(t('enterDocumentTitle'));
      return;
    }
    if (!editingDocumentId && !documentFile) {
      setError(t('select_file'));
      return;
    }
    try {
      setSavingDocument(true);
      setError('');
      let resp: Response;
      if (editingDocumentId) {
        resp = await apiFetch(`/api/v1/documents/${encodeURIComponent(editingDocumentId)}`, {
          method: 'PUT',
          body: JSON.stringify({ title, description: documentDescription, visibility: documentVisibility }),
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
        if (resp.status === 401) setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditProject'));
        else if (resp.status === 404) setError(t('projectNotFound'));
        else
          setError(
            (t('saveFailed')) + (backendMessage ? ': ' + backendMessage : '')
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
      setError(t('enterNameAndRole'));
      return;
    }
    if (roleSel === 'other' && !finalRole) {
      setError(t('enterCustomRole'));
      return;
    }
    const ownerRoleLower = String('Project Owner').toLowerCase();
    if (String(finalRole || '').toLowerCase() === ownerRoleLower || String(roleSel || '').toLowerCase() === ownerRoleLower) {
      setError(t('ownerAlreadyExists'));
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
        if (resp.status === 401) setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditProject'));
        else if (resp.status === 404)
          setError(
            (t('projectNotFound')) +
              (backendMessage ? ': ' + backendMessage : '')
          );
        else if (code === 'owner_already_exists')
          setError(t('ownerAlreadyExists'));
        else if (code === 'cannot_remove_owner_role')
          setError(t('cannotRemoveOwnerRole'));
        else if (code === 'cannot_assign_owner_role')
          setError(t('cannotAssignOwnerRole'));
        else
          setError(
            (t('saveFailed')) + (backendMessage ? ': ' + backendMessage : '')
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
  useEffect(() => {
    if (autoEditProjectRef.current) return;
    const isEditRoute = location.pathname.endsWith('/edit');
    if (isEditRoute && currentProject && canEditProject && !showEditProjectDialog) {
      autoEditProjectRef.current = true;
      handleOpenProjectEdit();
    }
  }, [location.pathname, currentProject, canEditProject, showEditProjectDialog, handleOpenProjectEdit]);
  useEffect(() => {
    const resolveUploaders = async () => {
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
      const ids = Array.from(new Set(
        list
          .map((d) => d.uploadedBy || d.uploaded_by)
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim())
      ));
      const missing = ids.filter((id) => !userLookup.get(id) && !uploaderNames[id]);
      if (missing.length === 0) return;
      const entries: Record<string, string> = {};
      await Promise.all(missing.map(async (id) => {
        try {
          const u = await authService.getUserById(id);
          entries[id] = getUserDisplayName(u, id);
        } catch {
          // keep unresolved; fallback remains the raw value
        }
      }));
      if (Object.keys(entries).length > 0) {
        setUploaderNames((prev) => ({ ...prev, ...entries }));
      }
    };
    void resolveUploaders();
  }, [currentProject?.documents, userLookup, uploaderNames]);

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
        return getUserDisplayName(byId, str);
      }
      const match = (allUsers || []).find(
        (u: UserProfile) => u.username === str || u.email === str || u.name === str
      );
      if (match) {
        return getUserDisplayName(match, str);
      }
      if (uploaderNames[str]) return uploaderNames[str];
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
  }, [currentProject?.documents, userLookup, allUsers, uploaderNames]);
  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <TabPanelSkeleton variant="cards" />
          <Box sx={{ mt: 2, borderBottom: '1px solid', borderColor: 'divider', mb: 2 }} />
          <Skeleton variant="text" width="40%" height={36} sx={{ mb: 2 }} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} variant="rectangular" width={120} height={36} />
            ))}
          </Box>
          <Skeleton variant="rectangular" height={1} sx={{ mb: 2, borderRadius: 1 }} />
          <TabPanelSkeleton variant="table" />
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
        <ProjectDetailHeader
            currentProject={currentProject}
            coverPreview={coverPreview}
            canEditProject={canEditProject}
            showEditProjectDialog={showEditProjectDialog}
            handleOpenProjectEdit={handleOpenProjectEdit}
            id={id}
            setCurrentProject={setCurrentProject}
            showComments={showComments}
            setShowComments={setShowComments}
          >
            <ProjectDetailDescription currentProject={currentProject} />
          </ProjectDetailHeader>
          <ProjectDetailTabs
            tabValue={tabValue}
            setTabValue={setTabValue}
            canEditProject={canEditProject}
            currentProject={currentProject}
            id={id}
            activities={activities}
            loadingActivities={loadingActivities}
            loadingProject={isLoading}
            teamMembers={teamMembers}
            allUsers={allUsers}
            userLookup={userLookup}
            currentUser={currentUser}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            error={error}
            albumFiles={albumFiles}
            albumPreviews={albumPreviews}
            savingAlbum={savingAlbum}
            handleAlbumFileChange={handleAlbumFileChange}
            handleAddAlbumImage={handleAddAlbumImage}
            handleRemoveAlbumImage={handleRemoveAlbumImage}
            setAlbumFiles={setAlbumFiles}
            setAlbumPreviews={setAlbumPreviews}
            editingLocation={editingLocation}
            locationDraft={locationDraft}
            savingLocation={savingLocation}
            setEditingLocation={setEditingLocation}
            setLocationDraft={setLocationDraft}
            setSavingLocation={setSavingLocation}
            setCurrentProject={setCurrentProject}
            setError={setError}
            editingRoleMemberId={editingRoleMemberId}
            editingRoleValue={editingRoleValue}
            editingRoleCustomValue={editingRoleCustomValue}
            setEditingRoleValue={setEditingRoleValue}
            setEditingRoleCustomValue={setEditingRoleCustomValue}
            handleSaveRole={handleSaveRole}
            handleCancelRole={handleCancelRole}
            handleStartEditRole={handleStartEditRole}
            handleUpdateTeamMemberMasking={handleUpdateTeamMemberMasking}
            handleDeleteTeamMember={handleDeleteTeamMember}
            setShowTransferDialog={setShowTransferDialog}
            setShowAddTeamMember={setShowAddTeamMember}
            editingOtherRef={editingOtherRef}
            handleVisibilityChange={handleVisibilityChange}
            handleStatusChange={handleStatusChange}
            projectResourcesError={projectResourcesError}
            setProjectResourcesError={setProjectResourcesError}
            loadingProjectResources={loadingProjectResources}
            projectDeliverables={projectDeliverables}
            loadingProjectInputResources={loadingProjectInputResources}
            projectInputResources={projectInputResources}
            setAddResourceSource={setAddResourceSource}
            setIsAddResourceModalOpen={setIsAddResourceModalOpen}
            handleResourceVisibilityChange={handleResourceVisibilityChange}
            handleResourceStatusChange={handleResourceStatusChange}
            handleOpenMarketplaceDialog={handleOpenMarketplaceDialog}
            handleDeleteResource={handleDeleteResource}
            normalizedDocuments={normalizedDocuments}
            setShowAddDocument={setShowAddDocument}
            setEditingDocumentId={setEditingDocumentId}
            handleEditDocument={handleEditDocument}
            handleDeleteDocument={handleDeleteDocument}
            handleDocumentVisibilityChange={handleDocumentVisibilityChange}
            editingSchedule={editingSchedule}
            setEditingSchedule={setEditingSchedule}
            handleScheduleSave={handleScheduleSave}
            handleScheduleCancel={handleScheduleCancel}
            showAddActivity={showAddActivity}
            savingActivity={savingActivity}
            setShowAddActivity={setShowAddActivity}
            handleAddActivity={handleAddActivity}
            handleDeleteActivity={handleDeleteActivity}
            highlightedActivityId={highlightedActivityId}
            setHighlightedActivityId={setHighlightedActivityId}
            savingBaseline={savingBaseline}
            baselineMessage={baselineMessage}
            handleCaptureBaseline={handleCaptureBaseline}
            handleActivityDatesChange={handleActivityDatesChange}
            handleLinkCreate={handleLinkCreate}
            handleLinkDelete={handleLinkDelete}
          />
          {/* Marketplace Listing Dialog */}
          {showMarketplaceDialog && (
            <Dialog open={showMarketplaceDialog} onClose={handleCloseMarketplaceDialog} maxWidth="xs" fullWidth>
              <DialogTitle>{t('marketplace_list_dialog_title')}</DialogTitle>
              <DialogContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                  <TextField
                    label={t('marketplace_price_label')}
                    type="number"
                    value={marketplacePrice}
                    onChange={(e) => setMarketplacePrice(e.target.value)}
                    inputProps={{ min: 0, step: '0.01' }}
                    required
                  />
                  <FormControl>
                    <InputLabel shrink>{t('marketplace_currency_label')}</InputLabel>
                    <Select
                      value={marketplaceCurrency}
                      label={t('marketplace_currency_label')}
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
                    label={t('marketplace_listing_notes_label')}
                    value={marketplaceNotes}
                    onChange={(e) => setMarketplaceNotes(e.target.value)}
                    multiline
                    rows={3}
                  />
                </Box>
              </DialogContent>
              <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
                <Button onClick={handleCloseMarketplaceDialog} disabled={marketplaceLoading}>
                  {t('common_cancel')}
                </Button>
                <Button onClick={handleListForSale} variant="contained" disabled={marketplaceLoading}>
                  {marketplaceLoading ? <CircularProgress size={20} /> : (t('marketplace_list_for_sale'))}
                </Button>
            </DialogActions>
          </Dialog>
        )}
        {showListingConfirmDialog && (
          <Dialog open={showListingConfirmDialog} onClose={() => setShowListingConfirmDialog(false)} maxWidth="xs" fullWidth>
            <DialogTitle>{t('marketplace_confirm_list_title')}</DialogTitle>
            <DialogContent>
              <Typography variant="body2" color="text.secondary">
                {t('marketplace_confirm_list_message')}
              </Typography>
            </DialogContent>
            <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
              <Button onClick={() => setShowListingConfirmDialog(false)} disabled={marketplaceLoading}>
                {t('common_cancel')}
              </Button>
              <Button onClick={handleConfirmListing} variant="contained" disabled={marketplaceLoading}>
                {marketplaceLoading ? <CircularProgress size={20} /> : (t('marketplace_confirm_list'))}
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
                ? t('project_detail_edit_document')
                : t('project_detail_add_document')}
            </DialogTitle>
            <DialogContent>
              <Box sx={{ pt: 2 }}>
                <Box sx={{ mb: 2 }}>
                  <TextField
                    label={t('document_title')}
                    fullWidth
                    size="small"
                    value={documentTitle}
                    onChange={(e) => setDocumentTitle(e.target.value)}
                    placeholder={t('document_title_placeholder')}
                    sx={detailEditFieldSx}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <TextField
                    label={t('document_description')}
                    fullWidth
                    multiline
                    minRows={3}
                    size="small"
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder={t('document_description_placeholder')}
                    sx={detailEditTextareaSx}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth size="small" sx={detailEditFieldSx}>
                    <InputLabel>{t('visibility')}</InputLabel>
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
                      sx={[detailEditTriggerButtonSx, { minHeight: 44 }]}
                    >
                      {documentFileName || t('select_file')}
                    </Button>
                  </label>
                </Box>
              </Box>
            </DialogContent>
            <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
              <Button
                sx={detailEditCancelButtonSx}
                onClick={() => {
                  setShowAddDocument(false);
                  setEditingDocumentId(null);
                  setDocumentTitle('');
                  setDocumentDescription('');
                  setDocumentFile(null);
                  setDocumentFileName('');
                                    setDocumentVisibility('public');
                }}
                disabled={savingDocument}
              >
                {t('cancel')}
              </Button>
              <Button onClick={handleAddDocument} variant="contained" disabled={savingDocument} sx={detailEditSaveButtonSx}>
                {savingDocument ? t('savingEllipsis') : t('save')}
              </Button>
            </DialogActions>
          </Dialog>
          {/* AddRounded Team Member Dialog */}
          <StandardDialog
            open={showAddTeamMember}
            onClose={() => { setError(''); setShowAddTeamMember(false); setNewTeamRoleStartDate(''); setNewTeamRoleEndDate(''); setNewTeamDescription(''); }}
            size="sm"
            fullScreenOnMobile
            title={t('project_detail_add_team_member')}
            actions={
              <>
                <Button onClick={() => { setError(''); setShowAddTeamMember(false); setNewTeamRoleStartDate(''); setNewTeamRoleEndDate(''); setNewTeamDescription(''); }} disabled={savingTeam} sx={detailEditCancelButtonSx}>{t('cancel')}</Button>
                <Button onClick={handleAddTeamMember} variant="contained" sx={detailEditSaveButtonSx} disabled={savingTeam || !newTeamSelectedUser || !newTeamRole.trim() || (newTeamRole.trim() === 'other' && !newTeamCustomRole.trim()) || newTeamCustomRoleForbidden}>{savingTeam ? t('addingEllipsis') : t('add')}</Button>
              </>
            }
          >
            <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {error && (<Alert severity="error">{error}</Alert>)}
              {canEditProject ? (
                <EntityAutocomplete
                  entityType="user"
                  onSelect={(user) => { setNewTeamSelectedUser(user); }}
                  onValueChange={(_val) => {}}
                  inputName="no-autofill-team-member"
                  placeholder={t('searchUserPlaceholder')}
                  showAllOnFocus={true}
                  allowCreate={canCreateNewTeamMember}
                  showSecondaryText={true}
                  roleLabel={t('role')}
                  allUsers={allUsers}
                  createEndpoint="/users/create-placeholder"
                  createPayload={{ role: 'user', entityType: t('project'), entityName: currentProject.projectname || currentProject.name || '', roleLabel: newTeamRole === 'other' ? newTeamCustomRole : getRoleLabelForDisplay(newTeamRole, currentProject.projectDomain || currentProject.project_domain) }}
                  createEmailHelperText={t('project_team_phone_format_hint')}
                  normalizeIranianPhoneOnCreate
                  label={t('name')}
                  variant="outlined"
                />
              ) : (
                <TextField
                  size="small"
                  label={t('name')}
                  fullWidth
                  value={(currentUser as any)?.name || (currentUser as any)?.username || (currentUser as any)?.email || currentUserId}
                  disabled
                  InputLabelProps={{ shrink: true }}
                  sx={detailEditFieldSx}
                />
              )}
              <FormControl fullWidth size="small" sx={detailEditFieldSx}>
                <InputLabel shrink>{t('role')}</InputLabel>
                <Select
                  value={newTeamRole}
                  label={t('role')}
                  onChange={(e) => { setNewTeamRole(e.target.value); if (e.target.value !== 'other') { setNewTeamCustomRole(''); } }}
                >
                  {getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                    .filter((role) => !isForbiddenRole(role.value, 'project'))
                    .map((role) => (
                      <MenuItem key={role.value} value={role.value}>{t(role.labelKey) || role.labelEn}</MenuItem>
                    ))}
                  <MenuItem value="other">{t('other')}</MenuItem>
                </Select>
              </FormControl>
              {newTeamRole === 'other' && (
                <TextField margin="dense" label={t('customRole')} fullWidth size="small" value={newTeamCustomRole} onChange={(e) => setNewTeamCustomRole(e.target.value)} placeholder={t('customRolePlaceholder')} sx={detailEditFieldSx} InputLabelProps={{ shrink: true }} />
              )}
              {newTeamRole === 'other' && newTeamCustomRoleForbidden && (
                <Typography color="error" variant="caption" display="block" sx={{ mt: 0.5 }}>{t('roleNotAllowed')}</Typography>
              )}
              <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', sm: 'row' } }}>
                <TextField margin="dense" type="date" label={t('role_start_date') || 'Role start date'} fullWidth size="small" value={newTeamRoleStartDate} onChange={(e) => setNewTeamRoleStartDate(e.target.value)} sx={detailEditFieldSx} InputLabelProps={{ shrink: true }} />
                <TextField margin="dense" type="date" label={t('role_end_date') || 'Role end date'} fullWidth size="small" value={newTeamRoleEndDate} onChange={(e) => setNewTeamRoleEndDate(e.target.value)} sx={detailEditFieldSx} InputLabelProps={{ shrink: true }} />
              </Box>
              <TextField margin="dense" label={t('achievements_description') || 'Achievements / Description'} fullWidth multiline minRows={3} size="small" value={newTeamDescription} onChange={(e) => setNewTeamDescription(e.target.value)} placeholder={t('achievements_description_placeholder') || ''} sx={detailEditFieldSx} InputLabelProps={{ shrink: true }} />
            </Box>
          </StandardDialog>
          {/* EditRounded Team Member Dialog */}
          <Dialog
            open={showEditTeamMember}
            onClose={() => setShowEditTeamMember(false)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>{t('project_detail_edit_team_member')}</DialogTitle>
            <DialogContent>
              <Box sx={{ pt: 2 }}>
                <Box sx={{ mb: 2 }}>
                  <DetailFieldLabel>{t('name')}</DetailFieldLabel>
                  <EntityAutocomplete
                    entityType="user"
                    onSelect={(user) => {
                      setEditTeamSelectedUser(user);
                      setEditTeamName(getUserDisplayName({ ...user, id: undefined }, ''));
                    }}
                    onValueChange={(val) => {
                      setEditTeamName(val);
                      setEditTeamSelectedUser(null);
                    }}
                    inputName="no-autofill-edit-team-member"
                    placeholder={t('searchUserPlaceholder')}
                    showAllOnFocus={true}
                    allowCreate={true}
                    roleLabel={t('role')}
                    allUsers={allUsers}
                    initialValue={editTeamName}
                    selectedItemId={editTeamSelectedUser?.id}
                    createEndpoint="/users/create-placeholder"
                    createPayload={{ role: 'user', entityType: t('project'), entityName: currentProject.projectname || currentProject.name || '', roleLabel: editTeamRole === 'other' ? editTeamCustomRole : getRoleLabelForDisplay(editTeamRole, currentProject.projectDomain || currentProject.project_domain) }}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth size="small" sx={detailEditFieldSx}>
                     <InputLabel shrink>{t('role')}</InputLabel>
                    <Select
                      value={editTeamRole}
                      label={t('role')}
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
                      label={t('customRole')}
                      fullWidth
                      size="small"
                      value={editTeamCustomRole}
                      onChange={(e) => setEditTeamCustomRole(e.target.value)}
                      placeholder={t('customRolePlaceholder')}
                      sx={detailEditFieldSx}
                      InputLabelProps={{ shrink: true }}
                    />
                  )}
                </Box>
              </Box>
            </DialogContent>
            <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5, alignItems: 'stretch' }}>
              <Button onClick={() => setShowEditTeamMember(false)} disabled={savingEditTeam} sx={detailEditCancelButtonSx}>
                {t('cancel')}
              </Button>
              <Button
                onClick={handleSaveScheduleTeamMemberEdit}
                variant="contained"
                sx={detailEditSaveButtonSx}
                disabled={savingEditTeam}
              >
                {savingEditTeam ? t('savingEllipsis') : t('save')}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Edit Project Dialog */}
          <Dialog
            open={showEditProjectDialog}
            onClose={handleCloseProjectEdit}
            maxWidth="md"
            fullWidth
          >
            <DialogTitle>{t('edit_project')}</DialogTitle>
            <DialogContent>
              {(currentProject.coverimage || coverPreview) ? (
                <Box sx={{ mb: 2 }}>
                  <ResponsiveCoverImage
                    src={coverPreview || currentProject.coverimage || ''}
                    alt={currentProject.projectname || 'Project cover'}
                  />
                  <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
                    <Button size="small" variant="contained" component="label">
                      {t('project_detail_change_cover')}
                      <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                    </Button>
                    <Button size="small" variant="outlined" color="error" onClick={handleRemoveCover}>
                      {t('project_detail_delete_cover')}
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Box sx={detailEditCoverBoxSx}>
                  <Button size="small" variant="outlined" component="label" sx={detailEditTriggerButtonSx}>
                    {t('project_detail_upload_cover_image')}
                    <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
                  </Button>
                </Box>
              )}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: { xs: 1.5, sm: 2 },
                  alignItems: 'start',
                  mb: 2,
                  width: '100%',
                }}
              >
                <TextField
                  fullWidth
                  size="small"
                  label={t('projectName')}
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  disabled={savingProject}
                  sx={detailEditFieldSx}
                />
                <Box sx={{ minWidth: 0 }}>
                  <FormControl fullWidth size="small" sx={detailEditFieldSx}>
                    <InputLabel id="edit-project-domain-label">
                      {tUI('projectDomain')}
                    </InputLabel>
                    <Select
                      labelId="edit-project-domain-label"
                      value={newProjectDomain}
                      label={tUI('projectDomain')}
                      onChange={(e) => setNewProjectDomain(e.target.value)}
                      disabled={savingProject}
                    >
                      <MenuItem value="">{tUI('selectDomain')}</MenuItem>
                      {projectDomains.map((group) =>
                        group.options.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {getTranslatedDomainLabel(opt.value, getCurrentLanguage())}
                          </MenuItem>
                        ))
                      )}
                      <MenuItem value="__other__">{tUI('other')}</MenuItem>
                    </Select>
                  </FormControl>
                  {newProjectDomain === '__other__' && (
                    <TextField
                      fullWidth
                      size="small"
                      sx={{ mt: 1 }}
                      label={tUI('customDomain')}
                      value={newProjectCustomDomain}
                      onChange={(e) => setNewProjectCustomDomain(e.target.value)}
                      disabled={savingProject}
                    />
                  )}
                </Box>
              </Box>
              <Box sx={detailEditGridSx}>
                {[
                  { key: 'Objectives', label: t('objectives') },
                  { key: 'Scope', label: t('scope') },
                  { key: 'Deliverables', label: t('deliverables') },
                  { key: 'SuccessCriteria', label: t('successCriteria') },
                  { key: 'RisksAssumptions', label: t('risksAssumptions') },
                  { key: 'OtherInformation', label: t('otherInformation') },
                ].map((section) => {
                  const sectionValue = descriptionDraft?.[section.key] || '';
                  const preview = (sectionValue.split(/\r?\n/).find((line) => line.trim().length > 0) || '').trim();
                  return (
                  <Accordion
                    key={section.key}
                    disableGutters
                    elevation={0}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                      minWidth: 0,
                      '&:before': { display: 'none' },
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<ExpandMoreIcon />}
                      aria-controls={`${section.key}-edit-content`}
                      id={`${section.key}-edit-header`}
                      sx={{ '& .MuiAccordionSummary-content': { minWidth: 0, my: 1.25 }, '&.Mui-expanded .desc-preview': { display: 'none' } }}
                    >
                      <Box sx={{ minWidth: 0, width: '100%', pr: 1 }}>
                        <DetailFieldLabel sx={{ mb: 0 }}>{section.label}</DetailFieldLabel>
                        {preview && (
                          <Typography className="desc-preview" variant="body2" color="text.secondary" noWrap sx={{ mt: 0.5, display: 'block' }}>
                            {preview}
                          </Typography>
                        )}
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails id={`${section.key}-edit-content`}>
                      <TextField
                        value={descriptionDraft?.[section.key] || ''}
                        onChange={(e) =>
                          setDescriptionDraft((prev) => ({
                            ...prev,
                            [section.key]: e.target.value,
                          }))
                        }
                        multiline
                        minRows={2}
                        variant="outlined"
                        size="small"
                        fullWidth
                        disabled={savingProject}
                        InputLabelProps={{ shrink: true }}
                        aria-label={section.label}
                        sx={detailEditTextareaSx}
                      />
                    </AccordionDetails>
                  </Accordion>
                  );
                })}
              </Box>
            </DialogContent>
            <DialogActions>
              <DetailEditActions
                saving={savingProject}
                cancelLabel={t('cancel')}
                saveLabel={t('save')}
                savingLabel={t('savingEllipsis')}
                onSave={handleSaveScheduleProject}
                onCancel={handleCloseProjectEdit}
              />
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
            title={t('confirmDeleteTitle')}
            message={
              deleteTarget?.type === 'resource'
                ? t('confirmDeleteResource')
                : deleteTarget?.type === 'activity'
                  ? t('confirmDeleteActivity')
                  : deleteTarget?.type === 'teamMember'
                    ? t('confirmDelete')
                    : deleteTarget?.type === 'document'
                      ? t('confirmDelete')
                      : t('confirmDelete')
            }
            loading={deleteLoading}
            entityName={deleteTarget?.name}
          />
        </Box>

        <Dialog open={showTransferDialog} onClose={() => setShowTransferDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ pb: 1 }}>{t('transfer_ownership')}</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {t('transfer_ownership_warning')}
              </Typography>
              <EntityAutocomplete
                entityType="user"
                onSelect={(entity) => {
                  if (entity?.id) setTransferTargetUserId(entity.id);
                  if (entity?.email) setTransferTargetUserId(entity.id || entity.email);
                }}
                inputName="no-autofill-transfer-project"
                placeholder={t('searchUserPlaceholder')}
                showAllOnFocus={true}
                allowCreate={true}
                allUsers={allUsers}
                fetchEndpoint="/users/public"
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
      </Container>
    </ErrorBoundary>
  );
};
export default ProjectDetail;






