import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import StandardDialog from '../../../components/common/StandardDialog';
import TeamMemberDetailsDialog from '../../shared/components/TeamMemberDetailsDialog';
import TeamMaskingValue from '../../shared/components/TeamMaskingValue';
import TeamMemberIdentity from '../../shared/components/TeamMemberIdentity';
import TeamMemberRoleEditor from '../../shared/components/TeamMemberRoleEditor';
import { TeamMemberDescriptionRow } from '../../shared/components/TeamMemberDescriptionRow';
import { TeamMemberMobileCard } from '../../shared/components/TeamMemberMobileCard';
import { TeamMemberTableShell } from '../../shared/components/TeamMemberTableShell';
import DirectChatDialog from '../../messaging/components/DirectChatDialog';
import { useParams, Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Chip,
  IconButton,
  CircularProgress,
  Alert,
  Button,
  Grid,
  Divider,
  Tabs,
  Tab,
  TextField,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  useMediaQuery,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Autocomplete,
  Accordion,
  AccordionDetails,
  AccordionSummary,
} from '@mui/material';
import { DeleteRounded as DeleteRoundedIcon, CloseRounded as CloseRoundedIcon, AddRounded as AddRoundedIcon, Check as CheckIcon, Link as LinkIcon, WorkspacesRounded as WorkspacesRoundedIcon, EditRounded as EditRoundedIcon, Favorite as FavoriteIcon, FavoriteBorder as FavoriteBorderIcon, Comment as CommentIcon, LocalOffer as MarketplaceIcon, DynamicFeedRounded as PostIcon, ExpandMore as ExpandMoreIcon, ChatBubbleOutlineRounded as DirectChatIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@mui/material/styles';

import ExpandableText from '../../../components/common/ExpandableText';
import activityService from '../services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { Activity, ActivityAssignment, ActivitySchedule } from '../types/activity.types';
import { Resource } from '../../resources/types/resource.types';
import { Project, ProjectSchedule } from '../../projects/types/project.types';
import { UserProfile } from '../../users/types/user.types';
import DateInputL10n from '../../projects/components/DateInputL10n';
import { toDisplayDate, toYmd } from '../../../utils/date';
import EntityAutocomplete, { EntityItem } from '../../../components/common/EntityAutocomplete';
import ContentAccessTab from '../../shared/components/ContentAccessTab';
import authService from '../../../features/auth/services/auth.service';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { useUserStore } from '../../../features/users/store/user.store';
import { useRTL } from '../../../contexts/RTLContext';
import { getStoredUser } from '../../projects/utils/authStorage';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import { getTeamMemberMasking } from '../../shared/utils/teamMember';
import { getValidToken, getAPIBaseURL, apiFetch } from '../../../utils/api';

import { getActivityRoleLabel, getActivityRoleOptions, getDomainRoles, getRoleLabelForDisplay, standardActivityRoles } from '../../../constants/projectDomainRoles';
import { isForbiddenRole } from '@a1/role-rules';
import AddResourceModal from '../../resources/components/AddResourceModal';
import EntityComments from '../../../components/common/EntityComments';
import ViewCount from '../../../components/common/ViewCount';
import DocumentsTable, { DocumentRow } from '../../../components/common/DocumentsTable';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import TaskEditDialog from '../../../components/common/TaskEditDialog';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { DetailEditActions, DetailFieldLabel } from '../../../components/common/detailEditForm';
import { detailEditCoverBoxSx, detailEditFieldSx, detailEditGridSx, detailEditHeadingSx, detailEditTextareaSx, detailEditTriggerButtonSx } from '../../../components/common/detailEditStyles';
import DescriptionFieldsAccordion from '../../../components/common/DescriptionFieldsAccordion';
import CreatePost from '../../../features/posts/components/CreatePost';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div role="tabpanel" hidden={value !== index} id={`activity-tabpanel-${index}`} aria-labelledby={`activity-tab-${index}`} {...other}>
       {value === index && <Box sx={{ py: 1.5 }}>{children}</Box>}
    </div>
  );
}

const ActivityDetails: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { isRTL } = useRTL();
  const { user } = useAuth();
  const { settings } = useUserStore();
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const [activity, setActivity] = useState<Activity | null>(null);
  const [tabValue, setTabValue] = useState<number>(() => {
    const tab = searchParams.get('tab');
    if (tab === 'team') return 2;
    if (tab === 'documents') return 3;
    if (tab === 'media') return 4;
    const stored = sessionStorage.getItem('activity-details-tab');
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return 0;
  });
  const [pendingOpenAddMember, setPendingOpenAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [, setCreatorName] = useState<string>('');
  const [, setCoordinatorName] = useState<string>('');
  const [, setUsersLoading] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [views, setViews] = useState(0);

   // Resources states
   const [activityResources, setActivityResources] = useState<Resource[]>([]);
   const [activityDeliverables, setActivityDeliverables] = useState<Resource[]>([]);
   const [resourcesLoading, setResourcesLoading] = useState(false);
   const [deliverablesLoading, setDeliverablesLoading] = useState(false);
   const [showMarketplaceDialog, setShowMarketplaceDialog] = useState(false);
   const [marketplaceResourceId, setMarketplaceResourceId] = useState<string | null>(null);
   const [marketplacePrice, setMarketplacePrice] = useState('');
   const [marketplaceCurrency, setMarketplaceCurrency] = useState('USD');
   const [marketplaceNotes, setMarketplaceNotes] = useState('');
    const [marketplaceLoading, setMarketplaceLoading] = useState(false);
    const [showListingConfirmDialog, setShowListingConfirmDialog] = useState(false);
    const [pendingListingData, setPendingListingData] = useState<{ resourceId: string; price: number; currency: string; notes?: string } | null>(null);

   // EditRounded states
   const [isEditing, setIsEditing] = useState(false);
   const [tempTitle, setTempTitle] = useState('');
   const [descriptionDraft, setDescriptionDraft] = useState<Record<string, string>>({});
   const [, setTempCoordinator] = useState('');

    // Project & milestone edit states
    const [projectOptions, setProjectOptions] = useState<Project[]>([]);
    const [, setProjectsLoading] = useState(false);
    const [tempMilestoneId, setTempMilestoneId] = useState<string>('');
    const [, setMilestoneOptions] = useState<unknown[]>([]);
   
   // Schedule states
   const [editingSchedule, setEditingSchedule] = useState(false);
   const [draftSchedule, setDraftSchedule] = useState({
     plannedStartDate: '',
     plannedFinishDate: '',
   });
   
   // TaskAltRounded states
   const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<{ userId: string; name?: string; avatar?: string } | null>(null);
   const [newAssignmentRole, setNewAssignmentRole] = useState<string>('');
   const [newAssignmentCustomRole, setNewAssignmentCustomRole] = useState('');
  const [newAssignmentRoleStartDate, setNewAssignmentRoleStartDate] = useState('');
  const [newAssignmentRoleEndDate, setNewAssignmentRoleEndDate] = useState('');
  const [newAssignmentDescription, setNewAssignmentDescription] = useState('');
  const [editAssignmentDetailsTarget, setEditAssignmentDetailsTarget] = useState<ActivityAssignment | null>(null);
  const [editAssignmentRoleStartDate, setEditAssignmentRoleStartDate] = useState('');
  const [editAssignmentRoleEndDate, setEditAssignmentRoleEndDate] = useState('');
  const [editAssignmentDescription, setEditAssignmentDescription] = useState('');
  const [savingAssignmentDetails, setSavingAssignmentDetails] = useState(false);
   const [selectedAssignmentUser, setSelectedAssignmentUser] = useState<EntityItem | null>(null);
   const [savingAssignment, setSavingAssignment] = useState(false);
   const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
   const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name?: string } | null>(null);
    const [showTransferDialog, setShowTransferDialog] = useState(false);
    const [transferTargetUserId, setTransferTargetUserId] = useState('');
    const [isTransferring, setIsTransferring] = useState(false);

    // CreatePost states
    const [createPostOpen, setCreatePostOpen] = useState(false);
    const [checkingPosts, setCheckingPosts] = useState(false);

    const activityDomain = useMemo(() => {
      const currentProject = projectOptions.find((p) => String(p.id) === String(activity?.projectID));
      return currentProject?.projectDomain || currentProject?.project_domain || '';
    }, [activity?.projectID, projectOptions]);

    const editActivityRoleOptions = useMemo(() => {
      const currentProject = projectOptions.find((p) => String(p.id) === String(activity?.projectID));
      const domain = currentProject?.projectDomain || currentProject?.project_domain || '';
      return getActivityRoleOptions(domain);
    }, [activity?.projectID, projectOptions]);

    const activityRoleOptions = useMemo(() => {
      const currentProject = projectOptions.find((p) => String(p.id) === String(activity?.projectID));
      const domain = currentProject?.projectDomain || currentProject?.project_domain || '';
      const domainRoles = getDomainRoles(domain).filter((role) => !['owner', 'creator', 'viewer', 'manager'].includes(role.value.toLowerCase()));
      const combined = [...domainRoles];
      standardActivityRoles.forEach((standard) => {
        if (!combined.some((r) => r.value.toLowerCase() === standard.value.toLowerCase())) {
          combined.push(standard);
        }
      });
      return combined;
    }, [activity?.projectID, projectOptions]);

    // Team states
   const [editingRoleAssignmentId, setEditingRoleAssignmentId] = useState<string | null>(null);
   const [editingRoleValue, setEditingRoleValue] = useState('');
   const [editingOtherRoleDraft, setEditingOtherRoleDraft] = useState('');
   const editingOtherRef = useRef(false);
   const [memberNames, setMemberNames] = useState<Record<string, string>>({});
   const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
   const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

   // AddRounded Resource Modal states
   const [isAddResourceModalOpen, setIsAddResourceModalOpen] = useState(false);
   const [addResourceSource, setAddResourceSource] = useState<string>('');
   const userLookup = useMemo(() => {
     const map = new Map<string, UserProfile>();
     (allUsers || []).forEach((user: UserProfile) => {
       if (user?.id) {
         map.set(String(user.id), user);
       }
     });
     return map;
   }, [allUsers]);
   const currentUserId = (() => {
     try {
       const u = getStoredUser();
       return u?.id || '';
     } catch {
       return '';
     }
   })();
  const navigate = useNavigate();

  const handleOpenTaskConversation = async (taskId: string) => {
    if (!activity?.id) return;
    try {
      const conversation = await activityService.getTaskConversation(activity.id, taskId);
      if (conversation?.id) {
        navigate(`/messages/conversations/${conversation.id}`);
      }
    } catch (err) {
      console.error('Failed to open task conversation:', err);
    }
  };



  const getMemberDisplayName = (assignment: ActivityAssignment): string => {
    if (!assignment) return 'Ã¢â‚¬â€';
    if (assignment.user) {
      return getUserDisplayName(assignment.user, assignment.name || assignment.targetEmail || assignment.targetUserId || 'Ã¢â‚¬â€');
    }
    if (assignment.name) return assignment.name;
    const uid = String(assignment.targetUserId || '');
    if (uid && memberNames[uid]) return memberNames[uid];
    const user = userLookup.get(uid);
    if (user) return getUserDisplayName(user, assignment.name || assignment.targetEmail || uid);
    return assignment.targetEmail || uid || 'Ã¢â‚¬â€';
  };

  const getMemberAvatarUser = (assignment: ActivityAssignment) => {
    const uid = String((assignment as any)?.targetUserId || (assignment as any)?.userId || (assignment as any)?.user_id || (assignment as any)?.id || '');
    const lookup = uid ? (userLookup.get(uid) as any) : undefined;
    const src = (assignment as any)?.user as any;
    return {
      id: uid,
      name: getMemberDisplayName(assignment),
      username: src?.username ?? lookup?.username ?? (assignment as any)?.username,
      email: src?.email ?? (assignment as any)?.targetEmail ?? (assignment as any)?.email ?? lookup?.email,
      avatar: src?.avatar ?? src?.avatarUrl ?? src?.avatar_url ?? (assignment as any)?.avatar ?? (assignment as any)?.avatarUrl ?? (assignment as any)?.avatar_url ?? lookup?.avatar ?? lookup?.avatarUrl ?? lookup?.avatar_url,
      avatarThumb: src?.avatarThumb ?? src?.avatar_thumb ?? src?.avatarThumbUrl ?? (assignment as any)?.avatarThumb ?? (assignment as any)?.avatar_thumb ?? (assignment as any)?.avatarThumbUrl ?? lookup?.avatarThumb ?? lookup?.avatar_thumb ?? lookup?.avatarThumbUrl,
    };
  };

  const [teamOrderBy, setTeamOrderBy] = useState<string>('name');
  const [teamOrderDirection, setTeamOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleTeamSort = (property: string) => {
    const isAsc = teamOrderBy === property && teamOrderDirection === 'asc';
    setTeamOrderDirection(isAsc ? 'desc' : 'asc');
    setTeamOrderBy(property);
  };
  const sortedActivityAssignments = useMemo(() => {
    const list = Array.isArray(activity?.assignments) ? activity.assignments.filter((a: ActivityAssignment) => String(a.role || '').toLowerCase() !== 'creator') : [];
    const getValue = (a: ActivityAssignment): string => {
      switch (teamOrderBy) {
        case 'name': return getMemberDisplayName(a).toLowerCase();
        case 'role': return String(a.role || '').toLowerCase();
        case 'masking': return getTeamMemberMasking(a as any);
        default: return '';
      }
    };
    return [...list].sort((a,b) => { const av=getValue(a); const bv=getValue(b); if(av<bv) return teamOrderDirection==='asc'?-1:1; if(av>bv) return teamOrderDirection==='asc'?1:-1; return 0; });
  }, [activity?.assignments, teamOrderBy, teamOrderDirection]);

  const [deliverablesOrderBy, setDeliverablesOrderBy] = useState<string>('name');
  const [deliverablesOrderDirection, setDeliverablesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleDeliverablesSort = (property: string) => {
    const isAsc = deliverablesOrderBy === property && deliverablesOrderDirection === 'asc';
    setDeliverablesOrderDirection(isAsc ? 'desc' : 'asc');
    setDeliverablesOrderBy(property);
  };
  const sortedActivityDeliverables = useMemo(() => {
    const getValue = (r: Resource): string => {
      const row = r as unknown as { title?: string; name?: string; type?: string; provider?: string; status?: string };
      switch (deliverablesOrderBy) {
        case 'name': return String(row.title || row.name || '').toLowerCase();
        case 'type': return String(row.type || '').toLowerCase();
        case 'provider': return String(row.provider || '').toLowerCase();
        case 'status': return String(row.status || '').toLowerCase();
        default: return '';
      }
    };
    return [...activityDeliverables].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return deliverablesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return deliverablesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activityDeliverables, deliverablesOrderBy, deliverablesOrderDirection]);

  const [inputResourcesOrderBy, setInputResourcesOrderBy] = useState<string>('name');
  const [inputResourcesOrderDirection, setInputResourcesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleInputResourcesSort = (property: string) => {
    const isAsc = inputResourcesOrderBy === property && inputResourcesOrderDirection === 'asc';
    setInputResourcesOrderDirection(isAsc ? 'desc' : 'asc');
    setInputResourcesOrderBy(property);
  };
  const sortedActivityResources = useMemo(() => {
    const getValue = (r: Resource): string => {
      const row = r as unknown as { title?: string; name?: string; type?: string; provider?: string; status?: string };
      switch (inputResourcesOrderBy) {
        case 'name': return String(row.title || row.name || '').toLowerCase();
        case 'type': return String(row.type || '').toLowerCase();
        case 'provider': return String(row.provider || '').toLowerCase();
        case 'status': return String(row.status || '').toLowerCase();
        default: return '';
      }
    };
    return [...activityResources].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return inputResourcesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return inputResourcesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activityResources, inputResourcesOrderBy, inputResourcesOrderDirection]);

  const [tasksOrderBy, setTasksOrderBy] = useState<string>('title');
  const [tasksOrderDirection, setTasksOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleTasksSort = (property: string) => {
    const isAsc = tasksOrderBy === property && tasksOrderDirection === 'asc';
    setTasksOrderDirection(isAsc ? 'desc' : 'asc');
    setTasksOrderBy(property);
  };

  // Task states
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [taskEditingId, setTaskEditingId] = useState<string | null>(null);
  const [newTask, setNewTask] = useState<{ title: string; status: string; startDate: string; endDate: string; notes: string; assignees: UserProfile[] }>({ title: '', status: 'in_progress', startDate: '', endDate: '', notes: '', assignees: [] });
  const [savingTask, setSavingTask] = useState(false);
  const [editingTaskRowId, setEditingTaskRowId] = useState<string | null>(null);
  const [editingTaskField, setEditingTaskField] = useState<string | null>(null);
  const [inlineTaskDraft, setInlineTaskDraft] = useState<{ title: string; status: string; startDate: string; endDate: string; notes: string; assignees: UserProfile[] }>({ title: '', status: 'pending', startDate: '', endDate: '', notes: '', assignees: [] });
  const editingTaskRowRef = useRef<HTMLTableRowElement | null>(null);
  const handleSaveInlineTaskRef = useRef<(() => void) | null>(null);
  const editingTaskRowIdRef = useRef<string | null>(null);
  const editingTaskFieldRef = useRef<string | null>(null);

  // Album states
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

  // Cover image states
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [removeCoverPending, setRemoveCoverPending] = useState(false);
  const [originalCoverUrl, setOriginalCoverUrl] = useState<string>('');

  // Document states
  const [activityDocuments, setActivityDocuments] = useState<DocumentRow[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [showAddDocumentDialog, setShowAddDocumentDialog] = useState(false);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentFileName, setDocumentFileName] = useState('');
  const [documentVisibility, setDocumentVisibility] = useState('public');
  const [savingDocument, setSavingDocument] = useState(false);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);

  const loadActivity = useCallback(async (activityId: string) => {
    setIsLoading(true);
    try {
      const data = await activityService.getActivity(activityId);
      const act = data?.activity || data;
      setActivity(act);
            // Ã˜Â§Ã˜Â³Ã™â€ Ã˜Â§Ã˜Â¯ Ã˜Â±Ã˜Â§ Ã˜Â§Ã˜Â² endpoint Ã™â€¦Ã˜Â®Ã˜ÂµÃ™Ë†Ã˜Âµ Ã™â€¡Ã™â€¦ Ã˜Â¨ÃšÂ¯Ã›Å’Ã˜Â± (Ã˜Â¬Ã˜Â¯Ã™Ë†Ã™â€ž documents + metadata)
      try {
        setDocumentsLoading(true);
        const docsResp = await activityService.getDocuments(activityId);
        const rawDocs = Array.isArray(docsResp?.data)
          ? docsResp.data
          : Array.isArray(docsResp)
            ? docsResp
            : [];
        setActivityDocuments(rawDocs as DocumentRow[]);
      } catch (e) {
        console.error('Failed to load activity documents:', e);
        setActivityDocuments([]);
      } finally {
        setDocumentsLoading(false);
      }
      if (act) {
        setTempTitle(act.title || '');
        setDescriptionDraft(typeof act.description === 'object' && act.description !== null ? (act.description as Record<string, string>) : { Objectives: String(act.description || '') });
        setDraftSchedule({
          plannedStartDate: toYmd(act.schedule?.plannedStartDate || act.start_date || ''),
          plannedFinishDate: toYmd(act.schedule?.plannedFinishDate || act.finish_date || ''),
        });
        setTempCoordinator(act.coordinator || '');
        const milestones = (act.schedule?.milestones || []) as Record<string, any>[];
        setMilestoneOptions(milestones);
        setTempMilestoneId(milestones.find((m: Record<string, unknown>) => (m.current as boolean | undefined))?.id || (milestones[0] as Record<string, unknown> | undefined)?.id || '');
        setViews(act.views || 0);
      }
      try {
        const viewResp = await apiFetch(`/api/v1/activities/${activityId}/views`, { method: 'POST' });
        if (viewResp.ok) {
          const viewData = await viewResp.json().catch(() => ({}));
          if (typeof viewData.views === 'number') {
            setViews(viewData.views);
          }
        }
      } catch {
        /* ignore view-count errors */
      }
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message || t('activity_details_failed_load_activity') : t('activity_details_failed_load_activity'));
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, t]);

    useEffect(() => {
      if (id) {
        loadActivity(id);
      }
    }, [id, loadActivity]);

    useEffect(() => {
      const tab = searchParams.get('tab');
       if (tab === 'team') {
         setTabValue(2);
       } else if (tab === 'documents') {
         setTabValue(3);
       } else if (tab === 'media') {
         setTabValue(4);
       }
      const openAddMember = searchParams.get('openAddMember');
      if (openAddMember === 'true') {
        setPendingOpenAddMember(true);
      }
    }, [searchParams]);
    useEffect(() => {
      sessionStorage.setItem('activity-details-tab', String(tabValue));
    }, [tabValue]);
    useEffect(() => {
       if (pendingOpenAddMember && !isLoading && tabValue === 2) {
       setShowAddDocumentDialog(true);
       setPendingOpenAddMember(false);
     }
   }, [pendingOpenAddMember, isLoading, tabValue]);

   useEffect(() => {
     if (activity?.id) {
       loadActivityResources(activity.id);
     }
   }, [activity?.id]);

  useEffect(() => {
    const loadUserNames = async () => {
      if (!activity) return;
      setUsersLoading(true);
      try {
        if (activity.creator_id) {
          try {
            const user = await authService.getUserById(activity.creator_id);
            const name = getUserDisplayName(user, activity.creator_id);
            setCreatorName(name);
          } catch {
            setCreatorName(activity.creator_email || activity.creator_id);
          }
        }
        if (activity.coordinator_id) {
          try {
            const user = await authService.getUserById(activity.coordinator_id);
            const name = getUserDisplayName(user, activity.coordinator_id);
            setCoordinatorName(name);
          } catch {
            setCoordinatorName(activity.coordinator || activity.coordinator_id);
          }
        }
      } finally {
        setUsersLoading(false);
      }
    };
    loadUserNames();
  }, [activity?.id, activity?.creator_id, activity?.creator_email, activity?.coordinator_id, activity?.coordinator]);

  useEffect(() => {
    const loadProjects = async () => {
      setProjectsLoading(true);
      try {
        const response = await apiFetch(`${getAPIBaseURL()}/projects/accessible`);
        if (response.ok) {
          const data = await response.json();
          setProjectOptions(Array.isArray(data) ? data : []);
        }
      } catch {
        setProjectOptions([]);
      } finally {
        setProjectsLoading(false);
      }
    };
    loadProjects();
  }, []);

  useEffect(() => {
    const loadMemberNames = async () => {
      if (!activity?.assignments) return;
      const names: Record<string, string> = {};
      for (const assignment of activity.assignments) {
        if (assignment.targetUserId && !names[assignment.targetUserId]) {
          const user = userLookup.get(String(assignment.targetUserId));
          if (user) {
            names[assignment.targetUserId] = getUserDisplayName(user, assignment.targetUserId);
          } else {
            try {
              const u = await authService.getUserById(assignment.targetUserId);
              names[assignment.targetUserId] = getUserDisplayName(u, assignment.targetUserId);
            } catch {
              names[assignment.targetUserId] = assignment.targetEmail || assignment.targetUserId;
            }
          }
        }
      }
      setMemberNames(names);
    };
    loadMemberNames();
  }, [activity?.assignments, userLookup]);

  useEffect(() => {
    const resolveUploaders = async () => {
      const docs: DocumentRow[] = Array.isArray(activityDocuments) && activityDocuments.length > 0
        ? activityDocuments
        : Array.isArray(activity?.documents)
          ? (activity.documents as unknown as DocumentRow[])
          : [];
      const ids = Array.from(new Set(
        docs
          .map((d) => d.uploadedBy || d.uploaded_by)
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim())
      ));
      const missing = ids.filter((id) => !userLookup.get(id) && !uploaderNames[id] && !memberNames[id]);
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
  }, [activityDocuments, activity?.documents, userLookup, memberNames, uploaderNames]);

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
    if (!activity?.projectID || activity.projectName) return;
    const proj = projectOptions.find((p) => String(p.id) === String(activity.projectID));
    if (proj && (proj.projectname || proj.name)) {
      setActivity((prev) => prev ? { ...prev, projectName: proj.projectname || proj.name || '' } : prev);
      return;
    }
    apiFetch(`${getAPIBaseURL()}/projects/${activity.projectID}`)
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        const name = data?.projectname || data?.name || '';
        if (name) {
          setActivity((prev) => prev ? { ...prev, projectName: name } : prev);
        }
      })
      .catch(() => {});
  }, [activity, projectOptions]);

  const handleLike = async () => {
    if (!activity || !user || isLiking) return;
    setIsLiking(true);
    const userEmail = String(user.email || '').toLowerCase();
    const likedBy = activity.likedBy || [];
    const isLiked = likedBy.some(
      (email: string) => String(email || '').toLowerCase() === userEmail
    );
    const prevLikes = activity.likes || 0;
    const prevLikedBy = activity.likedBy || [];
    try {
      const method = isLiked ? 'DELETE' : 'POST';
      const resp = await apiFetch(`/api/v1/activities/${activity.id}/like`, {
        method,
      });
      if (resp.ok) {
        const data = await resp.json();
        setActivity((prev) => prev ? {
          ...prev,
          likes: data.likes ?? (isLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1),
          likedBy: data.likedBy ?? (isLiked
            ? [...prevLikedBy].filter((email) => String(email || '').toLowerCase() !== userEmail)
            : [...prevLikedBy, user.email]),
        } : prev);
      }
    } catch {
      setActivity((prev) => prev ? { ...prev, likes: prevLikes, likedBy: prevLikedBy } : prev);
    } finally {
      setIsLiking(false);
    }
  };

  const handlePostIconClick = async () => {
    if (!id || !canEditActivity) {
      navigate(`/feed?entityType=activity&entityId=${id}`);
      return;
    }

    setCheckingPosts(true);
    try {
      const response = await apiFetch(`/api/v1/posts?entityType=activity&entityId=${id}&limit=1`);
      const data = await response.json();
      const posts = Array.isArray(data?.data) ? data.data : Array.isArray(data?.posts) ? data.posts : Array.isArray(data) ? data : [];
      
      if (posts.length === 0) {
        setCreatePostOpen(true);
      } else {
        navigate(`/feed?entityType=activity&entityId=${id}`);
      }
    } catch {
      navigate(`/feed?entityType=activity&entityId=${id}`);
    } finally {
      setCheckingPosts(false);
    }
  };

   const loadActivityResources = async (activityId: string) => {
    setResourcesLoading(true);
    setDeliverablesLoading(true);
    try {
      const [consumedResources, deliverables] = await Promise.all([
        resourceService.getByActivityId(activityId, false),
        resourceService.getByActivityId(activityId, true),
      ]);
      setActivityResources(Array.isArray(consumedResources) ? consumedResources : []);
      setActivityDeliverables(Array.isArray(deliverables) ? deliverables : []);
    } catch {
      setActivityResources([]);
      setActivityDeliverables([]);
    } finally {
      setResourcesLoading(false);
      setDeliverablesLoading(false);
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
    setMarketplaceResourceId(null);
    setMarketplacePrice('');
    setMarketplaceCurrency('USD');
    setMarketplaceNotes('');
  };

  const handleListForSale = async () => {
    if (!marketplaceResourceId) return;
    setMarketplaceLoading(true);
    try {
      const price = Number(marketplacePrice);
      if (isNaN(price) || price <= 0) {
        setError('Please enter a valid price');
        setMarketplaceLoading(false);
        return;
      }
      setPendingListingData({ resourceId: marketplaceResourceId, price, currency: marketplaceCurrency, notes: marketplaceNotes || undefined });
      setShowListingConfirmDialog(true);
      setMarketplaceLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list resource for sale');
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
      if (activity?.id) {
        loadActivityResources(activity.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list resource for sale');
    } finally {
      setMarketplaceLoading(false);
      setPendingListingData(null);
    }
  };

  const handleSaveHeader = async () => {
    if (!activity) return;
    try {
      if (removeCoverPending && id) {
        setError('');
        try {
          await activityService.removeCoverImage(id);
        } catch (coverErr: unknown) {
          setError(isAdmin ? (coverErr as Error).message || 'Failed to remove cover' : 'Failed to remove cover');
          return;
        } finally {
          setRemoveCoverPending(false);
        }
      }

      if (coverFile && id) {
        setError('');
        try {
          await activityService.uploadCover(id, coverFile);
          if (coverPreview) {
            URL.revokeObjectURL(coverPreview);
          }
          setCoverFile(null);
          setCoverPreview('');
        } catch (coverErr: unknown) {
          setError(isAdmin ? (coverErr as Error).message || 'Failed to save cover' : 'Failed to save cover');
          return;
        }
      }

      await activityService.updateActivity(activity.id, {
        title: tempTitle,
        description: descriptionDraft,
      });
      const currentMilestones = (activity.schedule?.milestones || []) as Record<string, any>[];
      let updatedMilestones = [...currentMilestones];
      if (tempMilestoneId) {
        const idx = currentMilestones.findIndex((m: Record<string, unknown>) => String((m as Record<string, unknown>).id) === String(tempMilestoneId));
        if (idx >= 0) {
          updatedMilestones = currentMilestones.map((m, i) => (i === idx ? { ...m, current: true } : { ...m, current: false }));
        } else {
          const selectedProj = projectOptions.find((p) => String(p.id) === String(activity.projectID));
          const projMilestones = (selectedProj?.schedule?.milestones || []) as Record<string, any>[];
          const projMilestone = projMilestones.find((m: Record<string, unknown>) => String((m as Record<string, unknown>).id) === String(tempMilestoneId));
          updatedMilestones = [
            { ...(projMilestone || { id: tempMilestoneId, name: 'Selected Milestone' }), current: true },
            ...currentMilestones.map((m) => ({ ...m, current: false })),
          ];
        }
      } else {
        updatedMilestones = currentMilestones.map((m) => ({ ...m, current: false }));
      }
      const updatedSchedule = { ...(activity.schedule || {}), milestones: updatedMilestones };
      await activityService.updateSchedule(activity.id, updatedSchedule);

      if (activity.projectID) {
        try {
          const projectRes = await apiFetch(`${getAPIBaseURL()}/projects/${activity.projectID}`);
          let existingSchedule: ProjectSchedule = {} as ProjectSchedule;
          if (projectRes.ok) {
            const projectData = await projectRes.json();
            existingSchedule = projectData?.schedule || ({} as ProjectSchedule);
          }
          const existingMap = existingSchedule?.activityMilestoneMap || {};
          const updatedMap = { ...existingMap };
          if (tempMilestoneId) {
            updatedMap[activity.id] = tempMilestoneId;
          } else {
            delete updatedMap[activity.id];
          }
          const schedulePayload = { ...existingSchedule, activityMilestoneMap: updatedMap };
          await apiFetch(`${getAPIBaseURL()}/projects/${activity.projectID}`, {
            method: 'PUT',
            body: JSON.stringify({ schedule: schedulePayload }),
          });
        } catch (e) {
          console.error('Failed to update project milestone map:', e);
        }
      }

      await loadActivity(activity.id);
      setIsEditing(false);
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message : 'Failed to save activity');
    }
  };

   const handleSaveSchedule = async () => {
     if (!activity) return;
     try {
       const updatedSchedule: ActivitySchedule = {
         ...(activity.schedule || {}),
         plannedStartDate: draftSchedule.plannedStartDate || null,
         plannedFinishDate: draftSchedule.plannedFinishDate || null,
       };
       await activityService.updateSchedule(activity.id, updatedSchedule);
      setActivity({
        ...activity,
        schedule: updatedSchedule,
        start_date: draftSchedule.plannedStartDate || activity.start_date || '',
        finish_date: draftSchedule.plannedFinishDate || activity.finish_date || '',
      });
      setEditingSchedule(false);
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message : 'Failed to save schedule');
    }
  };

    const handleCoverFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        if (coverPreview) {
          URL.revokeObjectURL(coverPreview);
        }
        setCoverFile(file);
        setCoverPreview(URL.createObjectURL(file));
      }
    };

    const handleRemoveCover = async () => {
      if (!activity || !id) return;
      setError('');
      setRemoveCoverPending(true);
      setActivity((prev: Activity | null) => (prev ? { ...prev, cover_image_url: '' } : prev));
      setCoverPreview('');
      setCoverFile(null);
    };

   const handleVisibilityChange = async (newVisibility: string) => {
     if (!activity || !activity.id) return;
     try {
       await activityService.updateVisibility(activity.id, newVisibility);
       await loadActivity(activity.id);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message || 'Failed to update visibility' : 'Failed to update visibility');
       throw err;
     }
   };

   const handleStatusChange = async (newStatus: string) => {
     if (!activity || !activity.id) return;
     try {
       await activityService.updateStatus(activity.id, newStatus);
       await loadActivity(activity.id);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message || 'Failed to update status' : 'Failed to update status');
       throw err;
     }
   };

  const newAssignmentCustomRoleForbidden = newAssignmentRole === 'other' && isForbiddenRole(newAssignmentCustomRole, 'activity');
  const handleAddAssignment = async () => {
    if (!id || !canEditActivity) return;
    const roleSel = newAssignmentRole.trim();
    const finalRole = roleSel === 'other' ? newAssignmentCustomRole.trim() : roleSel;
    if (!selectedAssignmentUser) {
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
    if (isForbiddenRole(finalRole, 'activity')) {
      setError(t('roleNotAllowed'));
      return;
    }
    const nameForApi = selectedAssignmentUser.username || selectedAssignmentUser.email || selectedAssignmentUser.name || '';
    await addAssignmentToActivity(nameForApi, finalRole, selectedAssignmentUser.id);
  };

    const addAssignmentToActivity = async (nameForApi: string, finalRole: string, userId?: string) => {
      try {
        setSavingAssignment(true);
        const body: Record<string, unknown> = {
          name: nameForApi,
          role: finalRole,
          category: 'team',
          displayRole: finalRole,
          targetUserId: userId,
          targetEmail: nameForApi,
          roleStartDate: newAssignmentRoleStartDate || null,
          roleEndDate: newAssignmentRoleEndDate || null,
          description: newAssignmentDescription.trim() || null,
        };
        const resp = await apiFetch(`/api/v1/activities/${id}/assignments`, {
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
         const code = err.error as string | undefined;
         const backendMessage = (err.message as string | undefined) || text;
        if (code === 'NAME_AND_ROLE_REQUIRED')
          setError(t('enterNameAndRole'));
        else if (code === 'ACTIVITY_NOT_FOUND')
          setError(t('activityNotFound'));
        else if (code === 'FORBIDDEN')
          setError(t('forbiddenEditActivity'));
        else if (resp.status === 401)
          setError(t('unauthorized'));
        else if (resp.status === 403)
          setError(t('forbiddenEditActivity'));
        else if (resp.status === 404)
          setError(t('activityNotFound'));
        else
          setError(
            (t('saveFailed')) + (isAdmin && backendMessage ? ': ' + backendMessage : '')
          );
        console.error('add assignment to activity failed:', { status: resp.status, body: text || err });
        return;
      }
      await loadActivity(id as string);
      setAssignmentDialogOpen(false);
      setSelectedAssignmentUser(null);
      setNewAssignmentRole('contributor');
      setNewAssignmentCustomRole('');
      setNewAssignmentRoleStartDate('');
      setNewAssignmentRoleEndDate('');
      setNewAssignmentDescription('');
      if (id) {
        navigate(`/activities/${id}?tab=team`, { replace: true });
      }
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message || 'Failed to add assignment' : 'Failed to add assignment');
    } finally {
      setSavingAssignment(false);
    }
  };

   const handleAddTask = async () => {
     if (!activity || !newTask.title) return;
     setSavingTask(true);
     setError('');
     try {
       if (taskEditingId) {
         await activityService.updateTask(activity.id, taskEditingId, {
           name: newTask.title,
           status: newTask.status || 'pending',
           startDate: newTask.startDate || null,
           endDate: newTask.endDate || null,
           notes: newTask.notes || '',
           assignees: Array.isArray(newTask.assignees) ? newTask.assignees.map((u) => u?.id).filter(Boolean) : [],
         });
       } else {
         await activityService.addTask(activity.id, {
           name: newTask.title,
           status: newTask.status || 'pending',
           startDate: newTask.startDate || null,
           endDate: newTask.endDate || null,
           notes: newTask.notes || '',
           assignees: Array.isArray(newTask.assignees) ? newTask.assignees.map((u) => u?.id).filter(Boolean) : [],
         });
       }
      await loadActivity(activity.id);
      setTaskDialogOpen(false);
      setTaskEditingId(null);
      setNewTask({ title: '', status: 'in_progress', startDate: '', endDate: '', notes: '', assignees: [] });
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message || 'Failed to save task' : 'Failed to save task');
    } finally {
      setSavingTask(false);
    }
  };

   const _handleEditTask = (task: Record<string, unknown>) => {
     const assignees = Array.isArray(task.assignees) ? task.assignees : [];
     const assigneeUsers = assignees.map((aid: string) => userLookup.get(String(aid))).filter(Boolean);
     setNewTask({
       title: (task.title as string) || (task.name as string) || '',
       status: (task.status as string) || 'pending',
       startDate: (task.startDate as string) || '',
       endDate: (task.endDate as string) || '',
       notes: (task.notes as string) || '',
       assignees: assigneeUsers as UserProfile[],
     });
     setTaskEditingId((task.id as string) || null);
     setTaskDialogOpen(true);
   };

   const handleDeleteTask = async (taskId: string) => {
     if (!activity) return;
     const tasks: any[] = Array.isArray(activity.schedule?.tasks) ? activity.schedule.tasks : [];
     const task = tasks.find((t: Record<string, unknown>) => String(t.id) === taskId);
     setDeleteTarget({ type: 'task', id: taskId, name: (task?.title as string) || (task?.name as string) });
     setDeleteConfirmOpen(true);
   };

      const handleStartInlineEdit = (task: Record<string, unknown>, field: string) => {
      if (!canEditActivity) return;
      const assignees = Array.isArray(task.assignees) ? task.assignees : [];
      const assigneeUsers = assignees.map((aid: string) => userLookup.get(String(aid))).filter(Boolean);
      setInlineTaskDraft({
        title: (task.title as string) || (task.name as string) || '',
        status: (task.status as string) || 'pending',
        startDate: (task.startDate as string) || '',
        endDate: (task.endDate as string) || '',
        notes: (task.notes as string) || '',
        assignees: assigneeUsers as UserProfile[],
      });
      setEditingTaskRowId(String(task.id));
      setEditingTaskField(field);
      editingTaskRowIdRef.current = String(task.id);
      editingTaskFieldRef.current = field;
    };

    const handleSaveInlineTask = async () => {
      const currentRowId = editingTaskRowIdRef.current;
      const currentField = editingTaskFieldRef.current;
      if (!currentRowId || !activity || !currentField || !inlineTaskDraft.title) return;
      setSavingTask(true);
      setError('');
      try {
        const payload: Record<string, unknown> = {};
        if (currentField === 'title') {
          payload.name = inlineTaskDraft.title;
        }
        if (currentField === 'status') {
          payload.status = inlineTaskDraft.status || 'pending';
        }
        if (currentField === 'startDate') {
          payload.startDate = inlineTaskDraft.startDate || null;
        }
        if (currentField === 'endDate') {
          payload.endDate = inlineTaskDraft.endDate || null;
        }
        if (currentField === 'notes') {
          payload.notes = inlineTaskDraft.notes;
        }
        if (currentField === 'assignees') {
          payload.assignees = inlineTaskDraft.assignees.map((u) => u.id).filter(Boolean);
        }
        await activityService.updateTask(activity.id, currentRowId, payload);
        await loadActivity(activity.id);
        setEditingTaskRowId(null);
        setEditingTaskField(null);
        editingTaskRowIdRef.current = null;
        editingTaskFieldRef.current = null;
      } catch (err: unknown) {
        setError(isAdmin ? (err as Error).message || 'Failed to save task' : 'Failed to save task');
      } finally {
        setSavingTask(false);
      }
    };

    const handleCancelInlineEdit = () => {
      setEditingTaskRowId(null);
      setEditingTaskField(null);
      editingTaskRowIdRef.current = null;
      editingTaskFieldRef.current = null;
    };

     useEffect(() => {
      if (!editingTaskRowId) return;
      editingTaskRowIdRef.current = editingTaskRowId;
      editingTaskFieldRef.current = editingTaskField;
      const handlePointerDown = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        const row = editingTaskRowRef.current;
        if (!row) return;
        if (target.closest('.MuiMenu-list') || target.closest('[role="listbox"]') || target.closest('.MuiMenuItem-root') || target.closest('.MuiSelect-icon')) return;
        if (!row.contains(target)) {
          handleSaveInlineTaskRef.current?.();
        }
      };
      const timeoutId = setTimeout(() => {
        document.addEventListener('mousedown', handlePointerDown, true);
      }, 0);
      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener('mousedown', handlePointerDown, true);
      };
    }, [editingTaskRowId, editingTaskField]);

    useEffect(() => {
      handleSaveInlineTaskRef.current = handleSaveInlineTask;
    });

    const handleDeleteTaskConfirm = async () => {
     if (!deleteTarget || deleteTarget.type !== 'task' || !activity) return;
     setDeleteLoading(true);
     setError('');
     try {
       await activityService.deleteTask(activity.id, deleteTarget.id);
       await loadActivity(activity.id);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message || 'Failed to delete task' : 'Failed to delete task');
     } finally {
       setDeleteLoading(false);
       setDeleteConfirmOpen(false);
       setDeleteTarget(null);
     }
   };

   const handleUpdateAssignmentMasking = async (assignment: ActivityAssignment, newMasking: string) => {
     if (!activity || !assignment.targetUserId) return;
     try {
       await activityService.updateAssignmentMasking(activity.id, {
         assignmentId: assignment.id || `${assignment.targetUserId}-${Date.now()}`,
         masking: newMasking,
         userId: assignment.targetUserId,
       });
       await loadActivity(activity.id);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message : 'Failed to update assignment masking');
     }
   };

    const handleRemoveAssignment = async (assignment: ActivityAssignment) => {
      const rowId = assignment.id && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(String(assignment.id)) ? assignment.id : assignment.targetUserId;
      if (!activity || !rowId) return;
      try {
        await activityService.removeAssignee(activity.id, rowId);
        await loadActivity(activity.id);
      } catch (err: unknown) {
        setError(isAdmin ? (err as Error).message : 'Failed to remove assignment');
      }
    };

    const handleTransferOwnership = async () => {
      if (!transferTargetUserId || !activity?.id) return;
      setIsTransferring(true);
      try {
        const result = await activityService.transferCoordinator(activity.id, transferTargetUserId);
        const updatedActivity = result?.activity || result;
        if (updatedActivity) {
          setActivity(updatedActivity);
        }
        setShowTransferDialog(false);
        setTransferTargetUserId('');
        await loadActivity(activity.id);
      } catch (err: unknown) {
        const error = err as Record<string, unknown> | undefined;
        setError((error?.message as string | undefined) || 'Failed to transfer coordinator');
      } finally {
        setIsTransferring(false);
      }
    };

    const handleStartEditRole = (assignment: ActivityAssignment) => {
      if (!canEditActivity || !assignment.targetUserId) return;
      const currentRole = (assignment.role || '').toLowerCase();
      const matchedRole = editActivityRoleOptions.find((role) => role.value.toLowerCase() === currentRole);
      setEditingRoleAssignmentId(assignment.targetUserId);
      if (matchedRole) {
        setEditingRoleValue(matchedRole.value);
        setEditingOtherRoleDraft('');
        editingOtherRef.current = false;
      } else {
        setEditingRoleValue('other');
        setEditingOtherRoleDraft(assignment.displayRole || '');
        editingOtherRef.current = true;
      }
    };

    const handleOpenAssignmentDetailsEdit = (assignment: ActivityAssignment) => {
      const isSelf = String(assignment.targetUserId || '') === String(currentUserId || '');
      if (!canEditActivity && !isSelf) return;
      setEditAssignmentDetailsTarget(assignment);
      setEditAssignmentRoleStartDate(assignment.roleStartDate ? String(assignment.roleStartDate).slice(0, 10) : '');
      setEditAssignmentRoleEndDate(assignment.roleEndDate ? String(assignment.roleEndDate).slice(0, 10) : '');
      setEditAssignmentDescription(assignment.description || '');
    };

    const handleSaveAssignmentDetails = async () => {
      if (!editAssignmentDetailsTarget || !id) return;
      const targetUserId = editAssignmentDetailsTarget.targetUserId;
      if (!targetUserId) return;
      setSavingAssignmentDetails(true);
      try {
        await activityService.updateAssignment(id as string, {
          targetUserId,
          roleStartDate: editAssignmentRoleStartDate || null,
          roleEndDate: editAssignmentRoleEndDate || null,
          description: editAssignmentDescription.trim() || null,
        } as any);
        await loadActivity(id as string);
        setEditAssignmentDetailsTarget(null);
      } catch (err) {
        console.error('Failed to update assignment details:', err);
      } finally {
        setSavingAssignmentDetails(false);
      }
    };

    const handleSaveRole = async (
      assignment: ActivityAssignment,
      role: string,
      displayRole?: string
    ) => {
      if (!activity || !assignment.targetUserId || !editingRoleAssignmentId) return;
      const finalRole = role === 'other' ? (displayRole?.trim() || '') : role;
      if (isForbiddenRole(finalRole, 'activity')) {
        setError(t('roleNotAllowed'));
        return;
      }
      const payload =
        role === 'other'
          ? { role: 'other', displayRole: displayRole?.trim() || '' }
          : { role };
      try {
        await activityService.updateAssignee(activity.id, assignment.targetUserId, payload);
        await loadActivity(activity.id);
      } catch (err: unknown) {
        setError(isAdmin ? (err as Error).message || 'Failed to update role' : 'Failed to update role');
      } finally {
        setEditingRoleAssignmentId(null);
        setEditingRoleValue('');
        setEditingOtherRoleDraft('');
        editingOtherRef.current = false;
      }
    };

  const handleCancelRole = () => {
    setEditingRoleAssignmentId(null);
    setEditingRoleValue('');
    setEditingOtherRoleDraft('');
    editingOtherRef.current = false;
  };

    const canEditActivity = useMemo(() => {
      try {
        const token = getValidToken();
        if (!token || !activity) return false;
        const userRaw = getStoredUser();
        if (!userRaw) return false;
        const user = userRaw;
        const role = (user?.role || '').toString().trim().toLowerCase();
        if (role === 'admin') return true;
        const meId = String(user?.id || user?.userId || '');
        const meEmail = String(user?.email || '').toLowerCase();
        const isCreator = String(activity?.creator_id || '') === meId;
        const isCoordinator = String(activity?.coordinator_id || '') === meId;
        if (isCreator || isCoordinator) return true;
        const assignment = (activity?.assignments || []).find(
          (a: ActivityAssignment) =>
            String(a.targetUserId || '') === meId &&
            ['creator', 'coordinator', 'editor'].includes(String(a.role || '').toLowerCase())
        );
        if (assignment) return true;
        const acl = activity.acl || {};
        const editArr = Array.isArray(acl.edit) ? acl.edit : [];
        return !!meEmail && editArr.some((e: string) => String(e).toLowerCase() === meEmail);
      } catch (_) {
        return false;
      }
    }, [activity]);

    const normalizedDocuments = useMemo(() => {
     const docs =
       (activityDocuments && activityDocuments.length > 0)
         ? activityDocuments
         : activity?.documents;
     let list: DocumentRow[] = [];
     if (Array.isArray(docs)) {
       list = docs as DocumentRow[];
     } else if (typeof docs === 'string') {
       try {
         const parsed = JSON.parse(docs);
         list = Array.isArray(parsed) ? (parsed as DocumentRow[]) : [];
       } catch {
         list = [];
       }
     }
     const resolveUploadedBy = (raw: string | unknown): string => {
       if (!raw) return '';
       const str = String(raw);
       const byId = userLookup.get(str);
       if (byId) return getUserDisplayName(byId, str);
       const match = (allUsers || []).find((u: UserProfile | undefined) => !!u && (u.username === str || u.email === str));
       if (match) return getUserDisplayName(match, str);
       if (memberNames[str]) return memberNames[str];
       if (uploaderNames[str]) return uploaderNames[str];
       return str;
     };
     const mapped = list
       .map((d: any) => {
         const fileUrl = d.url || d.file_url || d.file;
         return {
           id: d.id || fileUrl,
           name: d.title || d.name || d.fileName || d.file_name || (typeof fileUrl === 'string' ? fileUrl.split('/').pop() : '') || 'Document',
           description: d.description,
           size: d.fileSize || d.file_size || d.size || 0,
           url: fileUrl,
           uploadedBy: resolveUploadedBy(d.uploadedBy || d.uploaded_by),
           uploadedAt: d.uploadedAt || d.uploaded_at || d.created_at,
           visibility: d.visibility,
         } as DocumentRow;
       })
       .filter((doc: DocumentRow) => !!(doc.url || doc.id));
     const seen = new Set<string>();
     return mapped.filter((doc: DocumentRow) => {
       const key = doc.url || String(doc.id || '');
       if (!key) return false;
       if (seen.has(key)) return false;
       seen.add(key);
       return true;
     });
   }, [activityDocuments, activity?.documents, userLookup, allUsers, memberNames, uploaderNames]);

   const handleEditDocument = (doc: DocumentRow) => {
     if (!canEditActivity || !doc?.id) return;
     setEditingDocumentId(doc.id);
     setDocumentTitle(doc.name || doc.title || '');
     setDocumentDescription(doc.description || '');
     setDocumentFileName(doc.fileName || doc.name || '');
     setDocumentFile(null);
     setDocumentVisibility(doc.visibility || 'public');
     setShowAddDocumentDialog(true);
   };

   const handleDocumentVisibilityChange = async (doc: DocumentRow, newVisibility: string) => {
     if (!id || !canEditActivity) return;
     try {
       const resp = await apiFetch(`/api/v1/documents/${encodeURIComponent(String(doc.id))}`, {
         method: 'PUT',
         body: JSON.stringify({ visibility: newVisibility }),
       });
       if (!resp.ok) {
         const text = await resp.text().catch(() => '');
         throw new Error(text || 'Failed to update document visibility');
       }
       if (id) loadActivity(id);
     } catch (err: unknown) {
       const error = err as Record<string, unknown> | undefined;
       setError((error?.message as string | undefined) || 'Failed to update document visibility');
     }
   };

   const handleDeleteDocument = async (doc: DocumentRow) => {
     if (!id || !canEditActivity) return;
     setDeleteTarget({ type: 'document', id: doc.id, name: doc.name || doc.title || 'Document' });
     setDeleteConfirmOpen(true);
   };

    const handleDeleteDocumentConfirm = async () => {
      if (!deleteTarget || deleteTarget.type !== 'document' || !id) return;
      setDeleteLoading(true);
      try {
        const resp = await apiFetch(`/api/v1/activities/${id}/documents/${encodeURIComponent(deleteTarget.id)}`, {
          method: 'DELETE',
        });
       if (!resp.ok) {
         const text = await resp.text().catch(() => '');
         let err: Record<string, unknown> = {};
         try {
           err = JSON.parse(text);
         } catch {
           // ignore
         }
         const backendMessage = (err.message as string | undefined) || text;
         setError(
           (t('saveFailed')) +
             (isAdmin && backendMessage ? ': ' + backendMessage : '')
         );
         console.error('delete activity document failed:', resp.status, text || err);
         setDeleteLoading(false);
         setDeleteConfirmOpen(false);
         setDeleteTarget(null);
         return;
       }
       await loadActivity(id);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message || 'Failed to delete document' : 'Failed to delete document');
     } finally {
       setDeleteLoading(false);
       setDeleteConfirmOpen(false);
       setDeleteTarget(null);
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

  const handleAlbumFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    setAlbumFiles(fileArray);
    setAlbumPreviews(fileArray.map((file) => URL.createObjectURL(file)));
  };

  const handleAddAlbumImage = async () => {
    if (!albumFiles.length || !activity?.id) return;
    setSavingAlbum(true);
    setError('');
    try {
      const uploadedUrls = await Promise.all(
        albumFiles.map((file) => {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('activity_id', activity.id);
          return apiFetch(`/activities/${activity.id}/media`, { method: 'POST', body: fd }).then(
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
        await activityService.addAlbumImage(activity.id, url);
      }
       const updated = await activityService.getActivity(activity.id);
       if (updated?.image_album && updated.image_album.length) {
         setActivity(updated);
       } else if (activity) {
         setActivity((prev: Activity | null) =>
           prev ? { ...prev, image_album: [...(prev.image_album || []), ...uploadedUrls] } : prev
         );
       }
       setAlbumFiles([]);
       setAlbumPreviews([]);
    } catch (err: unknown) {
      setError(isAdmin ? (err as Error).message || 'Failed to add images to album' : 'Failed to add images to album');
    } finally {
      setSavingAlbum(false);
    }
  };

   const handleRemoveAlbumImage = async (src: string) => {
     if (!activity?.id) return;
     setError('');
     const currentAlbum = activity.image_album || [];
     const newAlbum = currentAlbum.filter((url: string) => url !== src);
     const prevAlbum = currentAlbum;
     setActivity((prev: Activity | null) => (prev ? { ...prev, image_album: newAlbum } : prev));
     try {
       await activityService.removeAlbumImage(activity.id, src);
     } catch (err: unknown) {
       setError(isAdmin ? (err as Error).message || 'Failed to remove image from album' : 'Failed to remove image from album');
       setActivity((prev: Activity | null) =>
         prev ? { ...prev, image_album: prevAlbum } : prev
       );
     }
   };

  const handleAddDocument = async () => {
    if (!id || !canEditActivity) return;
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
        resp = await apiFetch(`/api/v1/activities/${id}/documents`, {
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
        else if (resp.status === 403) setError(t('forbiddenEditActivity'));
        else if (resp.status === 404) setError(t('activityNotFound'));
        else setError((t('saveFailed')) + (backendMessage ? ': ' + backendMessage : ''));
        console.error('add activity document failed:', { status: resp.status, body: text || err });
        return;
      }
      await loadActivity(id);
      setShowAddDocumentDialog(false);
      setEditingDocumentId(null);
      setDocumentTitle('');
      setDocumentDescription('');
      setDocumentFile(null);
      setDocumentFileName('');
      setDocumentVisibility('public');
      if (id) {
        navigate(`/activities/${id}?tab=documents`, { replace: true });
      }
    } catch (err: unknown) {
      const error = err as Record<string, unknown> | undefined;
      setError((error?.message as string | undefined) || 'Failed to add document');
    } finally {
      setSavingDocument(false);
    }
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (!activity) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Alert severity="error" sx={{ mt: 4 }}>
          {t('activity_details_not_found')}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, pt: { xs: 14, sm: 14 } }}>
      <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Activity Name Section */}
        <Box sx={{ position: 'fixed', top: { xs: 56, sm: 64 }, left: isRTL ? { xs: 0, sm: 0 } : { xs: 0, sm: 240 }, right: isRTL ? { xs: 0, sm: 240 } : { xs: 0, sm: 0 }, zIndex: 1200, backgroundColor: 'background.paper', py: { xs: 1.5, sm: 2.5 }, borderBottom: '1px solid', borderColor: 'divider', boxShadow: 0, maxWidth: { xs: '100%', sm: 1200 }, marginLeft: isRTL ? 'auto' : { sm: 'auto' }, marginRight: isRTL ? { sm: 'auto' } : 'auto', boxSizing: 'border-box' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', px: { xs: 1.5, sm: 2, md: 3 }, minWidth: 0 }}>
            <IconButton size="small" aria-label={t('posts_title')} onClick={handlePostIconClick} sx={{ mr: 1, flexShrink: 0 }} disabled={checkingPosts}>
              <PostIcon fontSize="small" />
            </IconButton>
            <Typography variant="h3" sx={{ fontWeight: 800, fontSize: { xs: '1.5rem', sm: '2.75rem' }, mb: 0, textAlign: 'center', color: 'text.primary', overflowWrap: 'break-word', wordBreak: 'break-word', minWidth: 0, flex: 1, lineHeight: 1.3 }}>
              {activity?.title || '-'}
            </Typography>
          </Box>
        </Box>
        {/* Header */}
        <Box sx={{ pt: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Card sx={{ mb: 0, borderBottom: 'none', pt: 4, pb: 2, pl: 2, pr: 2 }}>
          {(activity?.cover_image_url || coverPreview) && (
            <ResponsiveCoverImage
              src={coverPreview || activity?.cover_image_url || ''}
              alt={activity?.title || 'Activity cover'}
            >
              {canEditActivity && isEditing && (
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
          {canEditActivity && isEditing && !activity?.cover_image_url && !coverPreview && (
            <Box sx={detailEditCoverBoxSx}>
              <Button size="small" variant="outlined" component="label" sx={detailEditTriggerButtonSx}>
                {t('project_detail_upload_cover_image')}
                <input type="file" accept="image/*" hidden onChange={handleCoverFileChange} />
              </Button>
            </Box>
          )}
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap', minWidth: 0 }}>
              <Box sx={{ flexGrow: 1, minWidth: 0, width: '100%' }}>
                {isEditing ? (
                  <Box sx={{ width: '100%', minWidth: 0 }}>
                     <TextField
                       value={tempTitle}
                       onChange={(e) => setTempTitle(e.target.value)}
                       fullWidth
                       variant="outlined"
                       size="small"
                       label={t('activities_title_label')}
                       sx={{ ...detailEditFieldSx, mb: 2 }}
                     />
                     <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: { xs: 1.5, sm: 2 }, mb: 2, minWidth: 0 }}>
                       <Box sx={{ minWidth: 0 }}>
                         <DetailFieldLabel>{t('project')}</DetailFieldLabel>
                         <Box
                           sx={{
                             border: '1px solid',
                             borderColor: 'divider',
                             borderRadius: 1,
                             bgcolor: 'action.hover',
                             px: 1.5,
                             py: 1,
                             minHeight: 40,
                             display: 'flex',
                             alignItems: 'center',
                           }}
                         >
                           <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
                             {activity.projectName || activity.projectID || t('noProject')}
                           </Typography>
                         </Box>
                       </Box>
                       <Box sx={{ minWidth: 0 }}>
                         <DetailFieldLabel>{t('milestone')}</DetailFieldLabel>
                         <FormControl size="small" fullWidth sx={detailEditFieldSx}>
                           <Select
                             value={tempMilestoneId}
                             inputProps={{ 'aria-label': t('milestone') }}
                             onChange={(e) => setTempMilestoneId(e.target.value)}
                           >
                             <MenuItem value="">{t('none')}</MenuItem>
                              {(() => {
                                const currentProject = projectOptions.find((p) => String(p.id) === String(activity.projectID));
                                const projectMilestones = (currentProject?.schedule?.milestones || []) as Record<string, any>[];
                                const activityMilestones = (activity.schedule?.milestones || []) as Record<string, any>[];
                                const seen = new Set<string>();
                                const allMilestones: Record<string, any>[] = []
                                activityMilestones.forEach((m: Record<string, unknown>) => {
                                  const key = String((m as Record<string, unknown>).id);
                                  if (!seen.has(key)) {
                                    seen.add(key);
                                    allMilestones.push(m);
                                  }
                                });
                                projectMilestones.forEach((m: Record<string, unknown>) => {
                                  const key = String((m as Record<string, unknown>).id);
                                  if (!seen.has(key)) {
                                    seen.add(key);
                                    allMilestones.push(m);
                                  }
                                });
                                return allMilestones.map((m: Record<string, unknown>) => (
                                  <MenuItem key={String((m as Record<string, unknown>).id)} value={String((m as Record<string, unknown>).id)}>
                                    {(m as Record<string, unknown>).name as string || (m as Record<string, unknown>).title as string || `Milestone ${(m as Record<string, unknown>).id}`}
                                  </MenuItem>
                                ));
                              })()}
                           </Select>
                         </FormControl>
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
                                value={sectionValue}
                                onChange={(e) =>
                                  setDescriptionDraft((prev) => ({
                                    ...prev,
                                    [section.key]: e.target.value,
                                  }))
                                }
                                multiline
                                minRows={3}
                                variant="outlined"
                                size="small"
                                fullWidth
                                InputLabelProps={{ shrink: true }}
                                aria-label={section.label}
                                sx={detailEditTextareaSx}
                              />
                            </AccordionDetails>
                          </Accordion>
                        );
                      })}
                     </Box>
                    <DetailEditActions
                      cancelLabel={t('cancel')}
                      saveLabel={t('save')}
                      onSave={handleSaveHeader}
                      onCancel={() => { setIsEditing(false); setRemoveCoverPending(false); setCoverFile(null); setCoverPreview(''); setActivity((prev) => prev ? { ...prev, cover_image_url: originalCoverUrl } : prev); }}
                    />
                    </Box>
                     ) : null}
                    {!isEditing && (
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                        <IconButton
                          size="small"
                          onClick={handlePostIconClick}
                          title={t('posts_title')}
                          disabled={checkingPosts}
                        >
                          <PostIcon fontSize="small" />
                        </IconButton>
                        {activity.projectName && (
                          <Typography variant="body2" color="text.secondary">
                            {t('activity_defined_in_project_milestone_prefix')}
                            <Link to={`/projects/${activity.projectID}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                              <Box component="span" sx={{ textDecoration: 'underline', color: 'primary.main' }}>
                                {activity.projectName}
                              </Box>
                            </Link>
                            {(() => {
                              const milestoneName = (activity.schedule?.milestones || []).find((m: Record<string, unknown>) => (m as Record<string, unknown>).current)?.name || (activity.schedule?.milestones || [])[0]?.name || t('milestone');
                              return (
                                <>
                                  {t('activity_defined_in_project_milestone_suffix_prefix')}
                                  <Box component="span" sx={{ textDecoration: 'underline', color: 'primary.main' }}>
                                    {milestoneName}
                                  </Box>
                                  {t('activity_defined_in_project_milestone_suffix_suffix')}
                                </>
                              );
                            })()}
                          </Typography>
                        )}
                      </Box>
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="h6" sx={[detailEditHeadingSx, { mb: 1.5 }]}>
                          {t('project_detail_description')}
                        </Typography>
                        <DescriptionFieldsAccordion description={activity.description} />
                      </Box>
                    </Box>
                   )}
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
                       <ViewCount count={views} />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }} onClick={handleLike}>
                            <IconButton
                              size="small"
                              disabled={isLiking}
                              aria-label={t('like_like')}
                              color={
                                (activity.likedBy || []).some((email: string) => {
                                  try {
                                    const u = typeof user !== 'undefined' ? user : JSON.parse(localStorage.getItem('user') || '{}');
                                    return String(u?.email || '').toLowerCase() === String(email || '').toLowerCase();
                                  } catch (_) {
                                    return false;
                                  }
                                })
                                  ? 'error'
                                  : 'default'
                              }
                            >
                             {(activity.likedBy || []).some((email: string) => {
                               try {
                                 const u = typeof user !== 'undefined' ? user : JSON.parse(localStorage.getItem('user') || '{}');
                                 return String(u?.email || '').toLowerCase() === String(email || '').toLowerCase();
                               } catch (_) {
                                 return false;
                               }
                              }) ? <FavoriteIcon sx={{ color: 'error.main' }} /> : <FavoriteBorderIcon />}
                           </IconButton>
                         <Typography variant="body2" color="text.secondary">
                           {activity.likes || 0}
                        </Typography>
                      </Box>
                       <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }} onClick={() => setShowComments((v) => !v)}>
                         <IconButton size="small" aria-label="Comments">
                           <CommentIcon />
                         </IconButton>
                        <Typography variant="body2" color="text.secondary">
                          {typeof activity.comments === 'number' ? activity.comments : (activity.comments_count || 0)}
                        </Typography>
                      </Box>
                   </Box>
              </Box>
               <Box sx={{ flexShrink: 0 }}>
                {canEditActivity && !isEditing && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<EditRoundedIcon />}
                    sx={detailEditTriggerButtonSx}
                    onClick={() => {
                      setIsEditing(true);
                      setTempTitle(activity.title || '');
                      setDescriptionDraft(typeof activity.description === 'object' && activity.description !== null ? (activity.description as Record<string, string>) : { Objectives: String(activity.description || '') });
                      const milestones = (activity.schedule?.milestones || []) as Record<string, any>[];
                      setTempMilestoneId(milestones.find((m: Record<string, unknown>) => (m as Record<string, unknown>).current)?.id || (milestones[0] as Record<string, unknown> | undefined)?.id || '');
                      setOriginalCoverUrl(activity.cover_image_url || '');
                      if (coverPreview) {
                        URL.revokeObjectURL(coverPreview);
                      }
                      setCoverFile(null);
                      setCoverPreview('');
                      setRemoveCoverPending(false);
                    }}
                  >
                    {t('edit')}
                  </Button>
                )}
              </Box>
            </Box>
          </CardContent>
        </Card>
        </Box>

        {showComments && (
          <Box sx={{ mb: 3 }}>
            <EntityComments
              entityType="activity"
              entityId={activity.id}
              currentUser={user}
              onCommentAdded={() => setActivity(a => a ? { ...a, comments: (a.comments || 0) + 1 } : a)}
              onCommentDeleted={() => setActivity(a => a ? { ...a, comments: Math.max(0, (a.comments || 0) - 1) } : a)}
            />
          </Box>
        )}

        {/* Tabs */}
        <Card>
          <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)} variant="scrollable" allowScrollButtonsMobile>
            <Tab label={t('tasks')} />
            <Tab label={t('schedulePmp')} />
            <Tab label={t('project_detail_team_tab')} />
            <Tab label={t('documents_section')} />
<Tab label={t('activity_media')} />
               <Tab label={t('in_and_out')} />
              {canEditActivity && (
              <Tab label={t('content_access_tab')} />
            )}
          </Tabs>
          <Divider />
          {canEditActivity && (
            <TabPanel value={tabValue} index={6}>
              <ContentAccessTab
                contentType="activity"
                contentId={activity.id}
                contentName={activity.title || ''}
                heading={t('content_access_tab')}
                acl={{
                  view: activity.acl?.view || [],
                  edit: activity.acl?.edit || [],
                  delete: activity.acl?.delete || [],
                }}
                canEdit={canEditActivity}
                allUsers={allUsers}
                showMembersTab={false}
                visibility={activity.visibility}
                onVisibilityChanged={handleVisibilityChange}
                status={activity.status}
                onStatusChanged={handleStatusChange}
                onAclChanged={async () => {
                  const updated = await activityService.getActivity(activity.id);
                  if (updated) setActivity(updated);
                }}
              />
            </TabPanel>
          )}

          <TabPanel value={tabValue} index={2}>
            {/* Team Members */}
               <Box
                 sx={{
                   display: 'flex',
                   justifyContent: 'space-between',
                   alignItems: 'center',
                   mb: 2,
                 }}
               >
                 <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('project_detail_team_members', {
                    count: Array.isArray(activity.assignments)
                      ? activity.assignments.filter((a: ActivityAssignment) => String(a.role || '').toLowerCase() !== 'creator').length
                      : 0,
                  })}
                </Typography>
              {canEditActivity && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => setAssignmentDialogOpen(true)}
                >
                  {t('project_detail_add_member')}
                </Button>
              )}
            </Box>
            {Array.isArray(activity.assignments) && activity.assignments.length > 0 ? (
              isMobile ? (
                <Stack spacing={1.5}>
                  {sortedActivityAssignments.map((assignment: ActivityAssignment, idx: number) => {
                    const masking = getTeamMemberMasking(assignment);
                    const canChangeMasking = canEditActivity || String(assignment.targetUserId || '') === currentUserId;
                    const roleLabel = (assignment.role || '') === 'other'
                      ? (assignment.displayRole || t('other'))
                      : getActivityRoleLabel(assignment.role || '', activityDomain);
                    return (
                      <TeamMemberMobileCard
                        key={assignment.id || assignment.targetUserId || idx}
                        identity={(
                          <TeamMemberIdentity
                            user={getMemberAvatarUser(assignment)}
                            name={getMemberDisplayName(assignment)}
                            onClick={assignment.targetUserId ? () => navigate(`/users/${assignment.targetUserId}`) : undefined}
                            avatarSize={36}
                            nameVariant="subtitle2"
                            nameFontWeight={600}
                            nameLineHeight={1.2}
                            direction={isFa ? 'ltr' : undefined}
                            textAlign={isFa ? 'right' : undefined}
                          />
                        )}
                        actions={(
                          <>
                            {assignment.targetUserId && String(assignment.targetUserId) !== String(currentUserId || '') && (
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(assignment.targetUserId), name: getMemberDisplayName(assignment), avatar: (assignment as any)?.user?.avatar || (assignment as any)?.user?.avatarUrl }); }}
                                title={t('message_button') || 'Message'}
                                aria-label={t('message_button') || 'Message'}
                              >
                                <DirectChatIcon fontSize="small" />
                              </IconButton>
                            )}
                            {canEditActivity && (
                              <>
                                {String(assignment.role || '').toLowerCase() === 'coordinator' && (String(currentUserId || '') === String(assignment.targetUserId || '') || isAdmin) && (
                                  <IconButton size="small" color="warning" onClick={() => setShowTransferDialog(true)} title={t('transfer_ownership')} aria-label={t('transfer_ownership')}>
                                    <WorkspacesRoundedIcon fontSize="small" />
                                  </IconButton>
                                )}
                                <IconButton size="small" onClick={() => handleOpenAssignmentDetailsEdit(assignment)} aria-label={t('edit') || 'Edit'}>
                                  <EditRoundedIcon fontSize="small" />
                                </IconButton>
                                <IconButton size="small" color="error" onClick={() => handleRemoveAssignment(assignment)} aria-label="Remove assignment">
                                  <DeleteRoundedIcon fontSize="small" />
                                </IconButton>
                              </>
                            )}
                          </>
                        )}
                      >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>{t('role')}</Typography>
                            <Chip label={roleLabel} size="small" variant="outlined" />
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>{t('role_start_date') || 'Start'}</Typography>
                            <Typography variant="body2">{assignment.roleStartDate ? String(assignment.roleStartDate).slice(0, 10) : '-'}</Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>{t('role_end_date') || 'End'}</Typography>
                            <Typography variant="body2">{assignment.roleEndDate ? String(assignment.roleEndDate).slice(0, 10) : '-'}</Typography>
                          </Box>
                          {assignment.description?.trim() ? (
                            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
                              <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500, flexShrink: 0, lineHeight: 1.6 }}>
                                {t('achievements_description') || 'Achievements / Description'}
                              </Typography>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <ExpandableText text={assignment.description} variant="body2" />
                              </Box>
                            </Box>
                          ) : null}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>{t('masking_status')}</Typography>
                            <TeamMaskingValue
                              masking={masking}
                              canChange={canChangeMasking}
                              onChange={(value) => handleUpdateAssignmentMasking(assignment, value)}
                              allowedValues={canEditActivity ? ['public', 'private', 'rejected'] : ['public', 'private']}
                              minWidth={120}
                              controlVariant="standard"
                              chipVariant="outlined"
                            />
                          </Box>
                      </TeamMemberMobileCard>
                    );
                  })}
                </Stack>
              ) : (
              <TeamMemberTableShell
                containerComponent="div"
                containerVariant="elevation"
                head={(
                  <>
                      <TableCell>
                        <TableSortLabel active={teamOrderBy === 'name'} direction={teamOrderBy === 'name' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('name')}>
                          {t('project_detail_team_members_column')}
                        </TableSortLabel>
                      </TableCell>
                      <TableCell>
                        <TableSortLabel active={teamOrderBy === 'role'} direction={teamOrderBy === 'role' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('role')}>
                          {t('role')}
                        </TableSortLabel>
                      </TableCell>
                      <TableCell>{t('role_start_date') || 'Start'}</TableCell>
                      <TableCell>{t('role_end_date') || 'End'}</TableCell>
                      <TableCell>
                        <TableSortLabel active={teamOrderBy === 'masking'} direction={teamOrderBy === 'masking' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('masking')}>
                          {t('masking_status')}
                        </TableSortLabel>
                      </TableCell>
                      {(canEditActivity || sortedActivityAssignments.some((a: any) => a?.targetUserId && String(a.targetUserId) !== String(currentUserId || ''))) && (
                        <TableCell align="right">{t('actions_label')}</TableCell>
                      )}
                    </>
                  )}
                >
                       {sortedActivityAssignments.map(
                         (assignment: ActivityAssignment, idx: number) => {
                            const masking = getTeamMemberMasking(assignment);
                        const canChangeMasking = canEditActivity || String(assignment.targetUserId || '') === currentUserId;
                        return (
                          <React.Fragment key={assignment.id || assignment.targetUserId || idx}>
                            <TableRow sx={assignment.description?.trim() ? { '& > td': { borderBottom: 0 } } : undefined}>
                            <TableCell sx={isFa ? { textAlign: 'right' } : undefined}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <TeamMemberIdentity
                                  user={getMemberAvatarUser(assignment)}
                                  name={getMemberDisplayName(assignment)}
                                  onClick={assignment.targetUserId ? () => navigate(`/users/${assignment.targetUserId}`) : undefined}
                                  avatarSize={32}
                                  nameVariant="body2"
                                  nameFontWeight={500}
                                  direction={isFa ? 'ltr' : undefined}
                                  textAlign={isFa ? 'right' : undefined}
                                />
                              </Box>
                            </TableCell>
                            <TableCell>
                              {editingRoleAssignmentId === assignment.targetUserId ? (
                                <TeamMemberRoleEditor
                                  value={editingRoleValue}
                                  customValue={editingOtherRoleDraft}
                                  options={editActivityRoleOptions
                                    .filter((role) => !isForbiddenRole(role.value, 'activity'))
                                    .map((role) => ({ value: role.value, label: t(role.labelKey) || role.labelEn }))}
                                  onChange={(val) => { setEditingRoleValue(val); if (val === 'other') editingOtherRef.current = true; }}
                                  onCustomChange={setEditingOtherRoleDraft}
                                  onCommit={(val) => handleSaveRole(assignment, val)}
                                  onCancel={handleCancelRole}
                                  onOtherSelected={() => { editingOtherRef.current = true; }}
                                  allowCloseCancel={() => !editingOtherRef.current}
                                  formControlVariant="standard"
                                  customMode="below"
                                  onCustomSave={() => handleSaveRole(assignment, 'other', editingOtherRoleDraft)}
                                  onCustomCancel={handleCancelRole}
                                  customSaveDisabled={!editingOtherRoleDraft.trim()}
                                />
                              ) : (
                                <Typography
                                  variant="body2"
                                  sx={{
                                    cursor: canEditActivity ? 'pointer' : 'default',
                                    '&:hover': canEditActivity
                                      ? { textDecoration: 'underline' }
                                      : {},
                                  }}
                                  onClick={() => handleStartEditRole(assignment)}
                                >
                                  {(assignment.role || '') === 'other'
                                    ? (assignment.displayRole || t('other'))
                                    : getActivityRoleLabel(assignment.role || '', activityDomain)}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              <Typography variant="body2">{assignment.roleStartDate ? String(assignment.roleStartDate).slice(0, 10) : '-'}</Typography>
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              <Typography variant="body2">{assignment.roleEndDate ? String(assignment.roleEndDate).slice(0, 10) : '-'}</Typography>
                            </TableCell>
                            <TableCell>
                              <TeamMaskingValue
                                masking={masking}
                                canChange={canChangeMasking}
                                onChange={(value) => handleUpdateAssignmentMasking(assignment, value)}
                                allowedValues={canEditActivity ? ['public', 'private', 'rejected'] : ['public', 'private']}
                                controlVariant="standard"
                                chipVariant="outlined"
                              />
                                   </TableCell>
                                    {(canEditActivity || sortedActivityAssignments.some((a: any) => a?.targetUserId && String(a.targetUserId) !== String(currentUserId || ''))) && (
                                     <TableCell align="right">
                                       {assignment.targetUserId && String(assignment.targetUserId) !== String(currentUserId || '') && (
                                         <IconButton
                                           size="small"
                                           color="primary"
                                           onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(assignment.targetUserId), name: getMemberDisplayName(assignment), avatar: (assignment as any)?.user?.avatar || (assignment as any)?.user?.avatarUrl }); }}
                                           title={t('message_button') || 'Message'}
                                           aria-label={t('message_button') || 'Message'}
                                         >
                                           <DirectChatIcon fontSize="small" />
                                         </IconButton>
                                       )}
                                       {canEditActivity && (
                                         <>
                                           {String(assignment.role || '').toLowerCase() === 'coordinator' && (String(currentUserId || '') === String(assignment.targetUserId || '') || isAdmin) && (
                                             <IconButton
                                               size="small"
                                               color="warning"
                                               onClick={() => setShowTransferDialog(true)}
                                               title={t('transfer_ownership')}
                                             >
                                               <WorkspacesRoundedIcon fontSize="small" />
                                             </IconButton>
                                           )}
                                           <IconButton
                                             size="small"
                                             onClick={() => handleOpenAssignmentDetailsEdit(assignment)}
                                             aria-label={t('edit') || 'Edit'}
                                           >
                                             <EditRoundedIcon fontSize="small" />
                                           </IconButton>
                                           <IconButton
                                             size="small"
                                             color="error"
                                             onClick={() => handleRemoveAssignment(assignment)}
                                             aria-label="Remove assignment"
                                           >
                                             <DeleteRoundedIcon fontSize="small" />
                                           </IconButton>
                                         </>
                                       )}
                                     </TableCell>
                                   )}
                          </TableRow>
                          <TeamMemberDescriptionRow description={assignment.description} colSpan={5 + ((canEditActivity || sortedActivityAssignments.some((a: any) => a?.targetUserId && String(a.targetUserId) !== String(currentUserId || ''))) ? 1 : 0)} />
                        </React.Fragment>
                        );
                      }
                    )}
                                </TeamMemberTableShell>
              )
            ) : (
              <Typography variant="body2" color="text.secondary">
                {t('project_detail_no_team_members')}
              </Typography>
            )}
          </TabPanel>

           <TabPanel value={tabValue} index={3}>
             <Box
               sx={{
                 display: 'flex',
                 justifyContent: 'space-between',
                 alignItems: 'center',
                 mb: 2,
               }}
             >
                <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('documents_section')}
              </Typography>
              {canEditActivity && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => {
                    setShowAddDocumentDialog(true);
                    setEditingDocumentId(null);
                  }}
                  disabled={savingDocument}
                >
                  {t('project_detail_add_document')}
                </Button>
              )}
            </Box>
            <DocumentsTable
              documents={normalizedDocuments}
              loading={documentsLoading}
              showActions={!!canEditActivity}
              canEdit={!!canEditActivity}
              onEdit={handleEditDocument}
              onDelete={handleDeleteDocument}
              onVisibilityChange={handleDocumentVisibilityChange}
              onView={handleViewDocument}
              onDownload={handleDownloadDocument}
              emptyMessage={t('no_documents_yet')}
            />
          </TabPanel>

           <TabPanel value={tabValue} index={4}>
             {/* Media */}
            <Box sx={{ mb: 3 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 2,
                }}
              >
                <Typography variant="h6" gutterBottom sx={{ mb: 0, fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                  {t('activity_media')}
                </Typography>
                {canEditActivity && (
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
                             style={{ height: 80, borderRadius: 1, objectFit: 'cover' }}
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
                      {savingAlbum ? t('saving') : t('save')}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setAlbumFiles([]);
                        setAlbumPreviews([]);
                      }}
                    >
                      {t('cancel')}
                    </Button>
                  </Box>
                </Box>
              )}
               {Array.isArray(activity.image_album) && activity.image_album.length > 0 ? (
                 <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 1 }}>
                   {activity.image_album.map((image: string | { url?: string }, idx: number) => {
                     const rawSrc = typeof image === 'string' ? image : image.url || '';
                     const mediaSrc = toMediaSrc(rawSrc);
                    return (
                      <Box key={idx} sx={{ position: 'relative', display: 'inline-block' }}>
                        {isVideoSrc(mediaSrc) ? (
                           <video
                             src={mediaSrc}
                             controls
                             preload="metadata"
                             style={{ height: 180, minWidth: 280, borderRadius: 8, objectFit: 'cover', background: '#000' }}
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
                        {canEditActivity && (
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleRemoveAlbumImage(rawSrc)}
                            sx={{
                              position: 'absolute',
                              top: 4,
                              right: 4,
                               bgcolor: 'action.hover',
                               '&:hover': { bgcolor: 'action.selected' },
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

             <TabPanel value={tabValue} index={1}>
               {/* Schedule (PMP) */}
               <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box
                  sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', gap: 1.5 }}
                >
                   <Typography variant="h6" sx={detailEditHeadingSx}>{t('schedulePmp')}</Typography>
                  {editingSchedule ? (
                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1, width: { xs: '100%', sm: 'auto' } }}>
                      <Button
                        variant="contained"
                        size="small"
                        sx={{ width: { xs: '100%', sm: 'auto' }, minWidth: { sm: 120 }, minHeight: 40, justifyContent: 'center' }}
                        onClick={async () => {
                          if (!activity?.id) return;
                          try {
                            await handleSaveSchedule();
                          } catch (err: unknown) {
                            setError(isAdmin ? (err as Error).message || t('saveFailed') : t('saveFailed'));
                          }
                        }}
                      >
                        {t('schedule_editor_save')}
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        sx={{ width: { xs: '100%', sm: 'auto' }, minWidth: { sm: 120 }, minHeight: 40, justifyContent: 'center' }}
                        onClick={() => {
                          setDraftSchedule({
                            plannedStartDate: toYmd(activity?.schedule?.plannedStartDate ?? activity?.start_date ?? ''),
                            plannedFinishDate: toYmd(activity?.schedule?.plannedFinishDate ?? activity?.finish_date ?? ''),
                          });
                          setEditingSchedule(false);
                        }}
                      >
                        {t('schedule_editor_cancel')}
                      </Button>
                    </Box>
                  ) : (
                    canEditActivity && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditRoundedIcon />}
                        sx={detailEditTriggerButtonSx}
                        onClick={() => {
                          setDraftSchedule({
                            plannedStartDate: toYmd(activity?.schedule?.plannedStartDate ?? activity?.start_date ?? ''),
                            plannedFinishDate: toYmd(activity?.schedule?.plannedFinishDate ?? activity?.finish_date ?? ''),
                          });
                          setEditingSchedule(true);
                        }}
                      >
                        {t('edit')}
                      </Button>
                    )
                  )}
                </Box>

                {editingSchedule ? (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <DateInputL10n
                        label={t('schedule_editor_planned_start_date')}
                        value={draftSchedule.plannedStartDate}
                        onChange={(val) => setDraftSchedule((prev) => ({ ...prev, plannedStartDate: val }))}
                        inputProps={{ id: 'schedule-planned-start-date', name: 'schedule-planned-start-date' }}
                      />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <DateInputL10n
                        label={t('schedule_editor_planned_finish_date')}
                        value={draftSchedule.plannedFinishDate}
                        onChange={(val) => setDraftSchedule((prev) => ({ ...prev, plannedFinishDate: val }))}
                        inputProps={{ id: 'schedule-planned-finish-date', name: 'schedule-planned-finish-date' }}
                      />
                    </Box>
                  </Box>
                ) : (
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
                        }}
                      >
                        {t('schedule_editor_planned_start_date')?.replace(' Start', '') || 'Planned'}
                      </Typography>
                      <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={6}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="body2" color="text.secondary">
                              {t('schedule_editor_planned_start_date')?.replace('Planned ', '') || 'Start'}
                            </Typography>
                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                              {toDisplayDate(
                                activity?.schedule?.plannedStartDate || activity?.start_date || '',
                                settings?.dateFormat
                              ) || 'Ã¢â‚¬â€'}
                            </Typography>
                          </Box>
                        </Grid>
                        <Grid item xs={6}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="body2" color="text.secondary">
                              {t('schedule_editor_planned_finish_date')?.replace('Planned ', '') || 'Finish'}
                            </Typography>
                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                              {toDisplayDate(
                                activity?.schedule?.plannedFinishDate || activity?.finish_date || '',
                                settings?.dateFormat
                              ) || 'Ã¢â‚¬â€'}
                            </Typography>
                          </Box>
                        </Grid>
                      </Grid>
                    </Box>
                    {(activity?.actual_start_date || activity?.actual_finish_date) ? (
                      <Box
                        sx={{
                          flex: '1 1 280px',
                         border: '1px solid',
                         borderColor: 'success.main',
                         borderRadius: 1,
                         p: { xs: 2, sm: 3 },
                          bgcolor: 'background.paper',
                          position: 'relative',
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
                          }}
                        >
                          {t('actual_start_date')?.replace(' Start', '') || 'Actual'}
                        </Typography>
                        <Grid container spacing={2} sx={{ mt: 1 }}>
                          <Grid item xs={6}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('actual_start_date')?.replace('Actual ', '') || 'Start'}
                              </Typography>
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {toDisplayDate(
                                  activity?.actual_start_date || '',
                                  settings?.dateFormat
                                ) || 'Ã¢â‚¬â€'}
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={6}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="body2" color="text.secondary">
                                {t('actual_finish_date')?.replace('Actual ', '') || 'Finish'}
                              </Typography>
                              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {toDisplayDate(
                                  activity?.actual_finish_date || '',
                                  settings?.dateFormat
                                ) || 'Ã¢â‚¬â€'}
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                      </Box>
                    ) : null}
                  </Box>
)}
                  </Box>
                </TabPanel>

             <TabPanel value={tabValue} index={0}>
               <Box sx={{ mb: 3 }}>
                 <Box
                   sx={{
                     display: 'flex',
                     justifyContent: 'space-between',
                     alignItems: 'center',
                     mb: 2,
                   }}
                 >
                  <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>{t('tasks')}
                  </Typography>
                  {canEditActivity && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AddRoundedIcon />}
                      onClick={() => {
                        setTaskEditingId(null);
                        setNewTask({ title: '', status: 'pending', startDate: '', endDate: '', notes: '', assignees: [] });
                        setTaskDialogOpen(true);
                      }}
                    >
                      {t('add_task')}
                    </Button>
                  )}
                </Box>
                {(() => {
                  const tasks = Array.isArray(activity.schedule?.tasks) ? activity.schedule.tasks : [];
                  const sortedTasks = [...tasks].sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
                    const getValue = (task: Record<string, unknown>) => {
                      switch (tasksOrderBy) {
                        case 'title': return String(task.title || '').toLowerCase();
                        case 'assignees': return String(Array.isArray(task.assignees) ? (task.assignees as unknown[]).join(',') : '').toLowerCase();
                        case 'startDate': return String(task.start_date || task.startDate || '');
                        case 'endDate': return String(task.end_date || task.endDate || '');
                        case 'status': return String(task.status || '').toLowerCase();
                        case 'notes': return String(task.notes || '').toLowerCase();
                        default: return '';
                      }
                    };
                    const av = getValue(a);
                    const bv = getValue(b);
                    if (av < bv) return tasksOrderDirection === 'asc' ? -1 : 1;
                    if (av > bv) return tasksOrderDirection === 'asc' ? 1 : -1;
                    return 0;
                  });
                  if (tasks.length === 0) {
                    return (
                      <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                        {t('no_tasks')}
                      </Typography>
                    );
                  }
                  return (
                    <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
                      <Table size="small">
                         <TableHead>
                           <TableRow>
                              <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'title'} direction={tasksOrderBy === 'title' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('title')}>
                                  {t('task_table_header')}
                                </TableSortLabel>
                              </TableCell>
                              <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'assignees'} direction={tasksOrderBy === 'assignees' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('assignees')}>
                                  {t('assignees')}
                                </TableSortLabel>
                              </TableCell>
                              <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'startDate'} direction={tasksOrderBy === 'startDate' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('startDate')}>
                                  {t('start_date')}
                                </TableSortLabel>
                              </TableCell>
                              <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'endDate'} direction={tasksOrderBy === 'endDate' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('endDate')}>
                                  {t('end_date')}
                                </TableSortLabel>
                              </TableCell>
                              <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'status'} direction={tasksOrderBy === 'status' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('status')}>
                                  {t('table_status')}
                                </TableSortLabel>
                              </TableCell>
                               <TableCell>
                                <TableSortLabel active={tasksOrderBy === 'notes'} direction={tasksOrderBy === 'notes' ? tasksOrderDirection : 'asc'} onClick={() => handleTasksSort('notes')}>
                                  {t('notes')}
                                </TableSortLabel>
                               </TableCell>
                               <TableCell align="right">{t('documents_table_actions')}</TableCell>
                           </TableRow>
                         </TableHead>
                         <TableBody>
                             {sortedTasks.map((task: Record<string, unknown>, index: number) => {
                                const isEditingRow = editingTaskRowId === String(task.id);
                                const isTitleEditing = isEditingRow && editingTaskField === 'title';
                                const isStartDateEditing = isEditingRow && editingTaskField === 'startDate';
                                const isEndDateEditing = isEditingRow && editingTaskField === 'endDate';
                                const isStatusEditing = isEditingRow && editingTaskField === 'status';
                                const isNotesEditing = isEditingRow && editingTaskField === 'notes';
                                const isAssigneesEditing = isEditingRow && editingTaskField === 'assignees';
                                const assigneeIds = Array.isArray(task.assignees) ? task.assignees : [];
                                const assigneeUsers = assigneeIds.map((aid: string) => userLookup.get(String(aid))).filter((u): u is UserProfile => !!u);
                                const assigneeNames = assigneeUsers.map((u: UserProfile) => getUserDisplayName(u, String(u.id || ''))).join(', ');
                               return (
                                 <TableRow key={String(task.id || index)} ref={isEditingRow ? editingTaskRowRef : undefined}>
                                   <TableCell sx={{ fontWeight: 500, minWidth: 180 }}>
                                      {isTitleEditing ? (
                                        <TextField
                                          size="small"
                                          value={inlineTaskDraft.title}
                                          onChange={(e) => setInlineTaskDraft((prev) => ({ ...prev, title: e.target.value }))}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleSaveInlineTask();
                                            if (e.key === 'Escape') handleCancelInlineEdit();
                                          }}
                                          autoFocus
                                          fullWidth
                                          id={`task-title-${task.id}`}
                                          name={`task-title-${task.id}`}
                                        />
                                      ) : (
                                      <Box
                                        sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                        onClick={() => handleStartInlineEdit(task, 'title')}
                                      >
                                        {String(task.title || task.name || 'Ã¢â‚¬â€')}
                                      </Box>
                                    )}
                                  </TableCell>
                                    <TableCell sx={{ minWidth: 180 }}>
                                       {isAssigneesEditing ? (
                                          <Autocomplete
                                            multiple
                                            fullWidth
                                            options={allUsers}
                                            slotProps={{ paper: { sx: { minWidth: { xs: 220, sm: 260 }, maxWidth: 'calc(100vw - 32px)' } } }}
                                            getOptionLabel={(user) => getUserDisplayName(user, String(user.id || ''))}
                                            value={inlineTaskDraft.assignees}
                                            onChange={(_, value) => setInlineTaskDraft((prev) => ({ ...prev, assignees: value || [] }))}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') handleSaveInlineTask();
                                              if (e.key === 'Escape') handleCancelInlineEdit();
                                            }}
                                            renderInput={(params) => <TextField {...params} size="small" fullWidth autoFocus id={`task-assignees-${task.id}`} name={`task-assignees-${task.id}`} inputProps={{ ...params.inputProps, autoComplete: 'off' }} />}
                                            renderTags={(value, getTagProps) =>
                                              value.map((user, index) => {
                                                const tagProps = getTagProps({ index });
                                                const { key: tagKey, ...rest } = tagProps;
                                                return (
                                                  <Chip
                                                    key={tagKey || user.id || index}
                                                    label={getUserDisplayName(user, String(user.id || ''))}
                                                    {...rest}
                                                    size="small"
                                                  />
                                                );
                                              })
                                            }
                                         />
                                       ) : (
                                      <Box
                                        sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                        onClick={() => handleStartInlineEdit(task, 'assignees')}
                                      >
                                        {assigneeNames || 'Ã¢â‚¬â€'}
                                      </Box>
                                    )}
                                  </TableCell>
                                  <TableCell sx={{ minWidth: 120 }}>
                                      {isStartDateEditing ? (
                                        <DateInputL10n
                                          value={inlineTaskDraft.startDate}
                                          onChange={(val) => setInlineTaskDraft((prev) => ({ ...prev, startDate: val || '' }))}
                                          size="small"
                                          showTopLabel={false}
                                          sx={{ minWidth: 120 }}
                                          inputProps={{
                                            id: `task-start-date-${task.id}`,
                                            name: `task-start-date-${task.id}`,
                                          }}
                                        />
                                      ) : (
                                      <Box
                                        sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                        onClick={() => handleStartInlineEdit(task, 'startDate')}
                                      >
                                        {task.startDate ? toDisplayDate(String(task.startDate), settings?.dateFormat) : 'Ã¢â‚¬â€'}
                                      </Box>
                                    )}
                                  </TableCell>
                                  <TableCell sx={{ minWidth: 120 }}>
                                      {isEndDateEditing ? (
                                        <DateInputL10n
                                          value={inlineTaskDraft.endDate}
                                          onChange={(val) => setInlineTaskDraft((prev) => ({ ...prev, endDate: val || '' }))}
                                          size="small"
                                          showTopLabel={false}
                                          sx={{ minWidth: 120 }}
                                          inputProps={{
                                            id: `task-end-date-${task.id}`,
                                            name: `task-end-date-${task.id}`,
                                          }}
                                        />
                                      ) : (
                                      <Box
                                        sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                        onClick={() => handleStartInlineEdit(task, 'endDate')}
                                      >
                                        {task.endDate ? toDisplayDate(String(task.endDate), settings?.dateFormat) : 'Ã¢â‚¬â€'}
                                      </Box>
                                    )}
                                  </TableCell>
                                  <TableCell sx={{ minWidth: 120 }}>
                                     {isStatusEditing ? (
                                         <FormControl size="small" fullWidth>
                                           <Select
                                             value={inlineTaskDraft.status}
                                             onChange={(e) => setInlineTaskDraft((prev) => ({ ...prev, status: e.target.value }))}
                                             onClose={handleSaveInlineTask}
                                             onKeyDown={(e) => {
                                               if (e.key === 'Enter') handleSaveInlineTask();
                                               if (e.key === 'Escape') handleCancelInlineEdit();
                                             }}
                                             autoFocus
                                             displayEmpty
                                             inputProps={{ 'aria-label': 'Without label' }}
                                             id={`task-status-${task.id}`}
                                             name={`task-status-${task.id}`}
                                           >
                                            <MenuItem value="pending">{t('status_pending')}</MenuItem>
                                           <MenuItem value="in_progress">{t('status_in_progress')}</MenuItem>
                                           <MenuItem value="completed">{t('status_done')}</MenuItem>
                                           <MenuItem value="blocked">{t('status_blocked')}</MenuItem>
                                        </Select>
                                      </FormControl>
                                    ) : (
                                      <Box
                                        sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                        onClick={() => handleStartInlineEdit(task, 'status')}
                                      >
                                         {Boolean(task.status) && <Chip label={String(t('status_' + String(task.status)) || task.status)} size="small" variant="outlined" />}
                                       </Box>
                                      )}
                                       </TableCell>
                                      <TableCell sx={{ minWidth: 200 }}>
                                      {isNotesEditing ? (
                                        <TextField
                                          size="small"
                                          value={inlineTaskDraft.notes}
                                          onChange={(e) => setInlineTaskDraft((prev) => ({ ...prev, notes: e.target.value }))}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleSaveInlineTask();
                                            if (e.key === 'Escape') handleCancelInlineEdit();
                                          }}
                                          autoFocus
                                          fullWidth
                                          multiline
                                          minRows={1}
                                          id={`task-notes-${task.id}`}
                                          name={`task-notes-${task.id}`}
                                        />
                                      ) : (
                                        <Box
                                          sx={{ cursor: canEditActivity ? 'pointer' : 'default', '&:hover': canEditActivity ? { textDecoration: 'underline' } : {} }}
                                          onClick={() => handleStartInlineEdit(task, 'notes')}
                                        >
                                          {task.notes ? (
                                            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                              {String(task.notes)}
                                            </Typography>
                                          ) : (
                                            <Typography variant="body2" color="text.disabled">Ã¢â‚¬â€</Typography>
                                          )}
                                        </Box>
                                      )}
                                    </TableCell>
                                      <TableCell align="right">
                                        <IconButton size="small" color="primary" onClick={() => handleOpenTaskConversation(String(task.id))} title={t('task_chat')} disabled={!activity?.id}>
                                          <CommentIcon fontSize="small" />
                                        </IconButton>
                                         {canEditActivity && (
                                           <>
                                            {isEditingRow ? (
                                              <>
                                                 <IconButton size="small" color="primary" onClick={handleSaveInlineTask} disabled={savingTask} aria-label="Save task">
                                                  <CheckIcon fontSize="small" />
                                                </IconButton>
                                                 <IconButton size="small" color="error" onClick={handleCancelInlineEdit} disabled={savingTask} aria-label="Cancel edit">
                                                  <CloseRoundedIcon fontSize="small" />
                                                </IconButton>
                                              </>
                                            ) : (
                                                <IconButton size="small" color="error" onClick={() => handleDeleteTask(String(task.id))} disabled={!activity?.id} aria-label="DeleteRounded task">
                                                 <DeleteRoundedIcon fontSize="small" />
                                               </IconButton>
                                            )}
                                          </>
                                        )}
                                     </TableCell>
                                  </TableRow>
                             );
                           })}
                         </TableBody>
                      </Table>
                    </TableContainer>
                  );
                })()}
                  </Box>
                </TabPanel>

             <TabPanel value={tabValue} index={5}>
                <Box sx={{ mb: 3 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      mb: 2,
                    }}
                  >
                    <Box>
                       <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                         {t('deliverables')}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t('deliverablesDescription')}
                      </Typography>
                    </Box>
                   {canEditActivity && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<AddRoundedIcon />}
                        onClick={() => {
                          setAddResourceSource('deliverables');
                          setIsAddResourceModalOpen(true);
                        }}
                      >
                        {t('deliverables_add')}
                      </Button>
                    )}
                 </Box>
                 {deliverablesLoading ? (
                   <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                     <CircularProgress />
                   </Box>
                 ) : activityDeliverables.length === 0 ? (
                   <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                     {t('noDeliverables')}
                   </Typography>
                  ) : (
                     <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
                       <Table size="small">
                         <TableHead>
                           <TableRow>
                             <TableCell>
                               <TableSortLabel active={deliverablesOrderBy === 'name'} direction={deliverablesOrderBy === 'name' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('name')}>
                                 {t('name')}
                               </TableSortLabel>
                             </TableCell>
                             <TableCell>
                               <TableSortLabel active={deliverablesOrderBy === 'type'} direction={deliverablesOrderBy === 'type' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('type')}>
                                 {t('type')}
                               </TableSortLabel>
                             </TableCell>
                             <TableCell>
                               <TableSortLabel active={deliverablesOrderBy === 'provider'} direction={deliverablesOrderBy === 'provider' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('provider')}>
                                 {t('provider')}
                               </TableSortLabel>
                             </TableCell>
                             <TableCell>
                               <TableSortLabel active={deliverablesOrderBy === 'status'} direction={deliverablesOrderBy === 'status' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('status')}>
                                 {t('status')}
                               </TableSortLabel>
                             </TableCell>
                             <TableCell align="right">{t('actions')}</TableCell>
                           </TableRow>
                         </TableHead>
                          <TableBody>
                            {sortedActivityDeliverables.map((resource: Resource) => (
                              <TableRow key={resource.id}>
                                <TableCell sx={{ fontWeight: 500 }}>{resource.title || resource.name || 'Ã¢â‚¬â€'}</TableCell>
                                <TableCell>
                                 <Chip label={t(`resource_type_${resource.type}`) || 'resource'} size="small" variant="outlined" />
                               </TableCell>
                               <TableCell>{resource.provider || 'Ã¢â‚¬â€'}</TableCell>
                               <TableCell>
                                 {resource.status && <Chip label={t(`status_${resource.status}`) || resource.status} size="small" variant="outlined" />}
                               </TableCell>
                               <TableCell align="right">
                                 <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                                    {!['for_sale', 'reserved', 'sold'].includes(resource.listing_status || '') && canEditActivity && (
                                     <IconButton
                                       size="small"
                                       color="secondary"
                                       onClick={() => handleOpenMarketplaceDialog(resource)}
                                       title={t('marketplace_list_for_sale')}
                                     >
                                       <MarketplaceIcon fontSize="small" />
                                     </IconButton>
                                   )}
                                   <IconButton size="small" component={Link} to={`/resources/${resource.id}`} aria-label="View resource">
                                     <LinkIcon fontSize="small" />
                                   </IconButton>
                                 </Box>
                               </TableCell>
                             </TableRow>
                           ))}
                         </TableBody>
                       </Table>
                     </TableContainer>
)}
                   </Box>
                   <Divider sx={{ my: 3 }} />
                   <Box sx={{ mb: 3 }}>
                     <Box
                       sx={{
                         display: 'flex',
                         justifyContent: 'space-between',
                         alignItems: 'center',
                         mb: 2,
                       }}
                     >
                       <Box>
                          <Typography variant="h6" sx={{ fontSize: { xs: '1.125rem', sm: '1.25rem' } }}>
                            {t('resources')}
                         </Typography>
                         <Typography variant="body2" color="text.secondary">
                           {t('resourcesDescription')}
                         </Typography>
                       </Box>
                       {canEditActivity && (
                         <Button
                           size="small"
                           variant="outlined"
                           startIcon={<AddRoundedIcon />}
                           onClick={() => {
                             setAddResourceSource('consumed');
                             setIsAddResourceModalOpen(true);
                           }}
                         >
                           {t('addResource')}
                         </Button>
                       )}
                     </Box>
                     {resourcesLoading ? (
                       <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                         <CircularProgress />
                       </Box>
                     ) : activityResources.length === 0 ? (
                       <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                         {t('noResourcesInput')}
                       </Typography>
                     ) : (
                        <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
                          <Table size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell>
                                  <TableSortLabel active={inputResourcesOrderBy === 'name'} direction={inputResourcesOrderBy === 'name' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('name')}>
                                    {t('name')}
                                  </TableSortLabel>
                                </TableCell>
                                <TableCell>
                                  <TableSortLabel active={inputResourcesOrderBy === 'type'} direction={inputResourcesOrderBy === 'type' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('type')}>
                                    {t('type')}
                                  </TableSortLabel>
                                </TableCell>
                                <TableCell>
                                  <TableSortLabel active={inputResourcesOrderBy === 'provider'} direction={inputResourcesOrderBy === 'provider' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('provider')}>
                                    {t('provider')}
                                  </TableSortLabel>
                                </TableCell>
                                 <TableCell>
                                  <TableSortLabel active={inputResourcesOrderBy === 'status'} direction={inputResourcesOrderBy === 'status' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('status')}>
                                    {t('activities_status')}
                                  </TableSortLabel>
                                 </TableCell>
                                <TableCell align="right">{t('actions')}</TableCell>
                              </TableRow>
                            </TableHead>
                             <TableBody>
                               {sortedActivityResources.map((resource: Resource) => (
                                 <TableRow key={resource.id}>
                                   <TableCell sx={{ fontWeight: 500 }}>{resource.title || resource.name || 'Ã¢â‚¬â€'}</TableCell>
                                   <TableCell>
                                    <Chip label={t(`resource_type_${resource.type}`) || 'resource'} size="small" variant="outlined" />
                                  </TableCell>
                                  <TableCell>{resource.provider || 'Ã¢â‚¬â€'}</TableCell>
                                    <TableCell>
                                      {resource.status && <Chip label={t(`status_${resource.status}`) || resource.status} size="small" variant="outlined" />}
                                    </TableCell>
                                    <TableCell align="right">
                                        <IconButton size="small" component={Link} to={`/resources/${resource.id}`} aria-label="View resource">
                                        <LinkIcon fontSize="small" />
                                      </IconButton>
                                    </TableCell>
                                 </TableRow>
                               ))}
                             </TableBody>
                           </Table>
                         </TableContainer>
                     )}
                   </Box>
                 </TabPanel>
           </Card>

        {/* TaskAltRounded Dialog */}
                <StandardDialog
          open={assignmentDialogOpen}
          onClose={() => { setAssignmentDialogOpen(false); setError(''); }}
          size="sm"
          fullScreenOnMobile
          title={t('project_detail_add_team_member')}
          actions={
            <>
              <Button onClick={() => setAssignmentDialogOpen(false)} disabled={savingAssignment}>{t('cancel')}</Button>
              <Button onClick={handleAddAssignment} variant="contained" disabled={savingAssignment || !selectedAssignmentUser || !newAssignmentRole.trim() || (newAssignmentRole.trim() === 'other' && !newAssignmentCustomRole.trim()) || newAssignmentCustomRoleForbidden}>{savingAssignment ? t('addingEllipsis') : t('add')}</Button>
            </>
          }
        >
          <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <EntityAutocomplete
              entityType="user"
              onSelect={(user) => { setSelectedAssignmentUser(user); }}
              onValueChange={() => { setSelectedAssignmentUser(null); }}
              inputName="no-autofill-activity-assignment"
              placeholder={t('searchUserPlaceholder')}
              showAllOnFocus={true}
              allowCreate={true}
              roleLabel={t('role')}
              allUsers={allUsers}
              createEndpoint="/users/create-placeholder"
              createPayload={{ role: 'user', entityType: t('activity'), entityName: activity.title || activity.name || '', roleLabel: newAssignmentRole === 'other' ? newAssignmentCustomRole : getRoleLabelForDisplay(newAssignmentRole, '') }}
              label={t('name')}
              variant="outlined"
            />
            <FormControl size="small" fullWidth>
              <InputLabel shrink>{t('role')}</InputLabel>
              <Select
                value={newAssignmentRole}
                label={t('role')}
                onChange={(e) => { setNewAssignmentRole(e.target.value as string); if (e.target.value !== 'other') { setNewAssignmentCustomRole(''); } }}
              >
                {activityRoleOptions
                  .filter((role) => !isForbiddenRole(role.value, 'activity'))
                  .map((role) => (
                    <MenuItem key={role.value} value={role.value}>{t(role.labelKey) || role.labelEn}</MenuItem>
                  ))}
                <MenuItem value="other">{t('other')}</MenuItem>
              </Select>
            </FormControl>
            {newAssignmentRole === 'other' && (
              <TextField margin="dense" label={t('customRole')} size="small" fullWidth InputLabelProps={{ shrink: true }} value={newAssignmentCustomRole} onChange={(e) => setNewAssignmentCustomRole(e.target.value)} placeholder={t('customRolePlaceholder')} />
            )}
            {newAssignmentRole === 'other' && newAssignmentCustomRoleForbidden && (
              <Typography color="error" variant="caption" display="block" sx={{ mt: 0.5 }}>{t('roleNotAllowed')}</Typography>
            )}
            <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', sm: 'row' } }}>
              <TextField size="small" type="date" label={t('role_start_date') || 'Role start date'} fullWidth InputLabelProps={{ shrink: true }} value={newAssignmentRoleStartDate} onChange={(e) => setNewAssignmentRoleStartDate(e.target.value)} />
              <TextField size="small" type="date" label={t('role_end_date') || 'Role end date'} fullWidth InputLabelProps={{ shrink: true }} value={newAssignmentRoleEndDate} onChange={(e) => setNewAssignmentRoleEndDate(e.target.value)} />
            </Box>
            <TextField size="small" label={t('achievements_description') || 'Achievements / Description'} fullWidth multiline minRows={3} InputLabelProps={{ shrink: true }} value={newAssignmentDescription} onChange={(e) => setNewAssignmentDescription(e.target.value)} placeholder={t('achievements_description_placeholder') || ''} />
          </Box>
        </StandardDialog>

        <TeamMemberDetailsDialog
          open={Boolean(editAssignmentDetailsTarget)}
          onClose={() => setEditAssignmentDetailsTarget(null)}
          onSave={handleSaveAssignmentDetails}
          saving={savingAssignmentDetails}
          startDate={editAssignmentRoleStartDate}
          endDate={editAssignmentRoleEndDate}
          description={editAssignmentDescription}
          onStartDateChange={setEditAssignmentRoleStartDate}
          onEndDateChange={setEditAssignmentRoleEndDate}
          onDescriptionChange={setEditAssignmentDescription}
        />

        <DirectChatDialog
          open={Boolean(chatTarget)}
          onClose={() => setChatTarget(null)}
          targetUserId={chatTarget?.userId || ''}
          targetUserName={chatTarget?.name}
          targetAvatar={chatTarget?.avatar}
        />

        {/* Task Dialog */}
        <TaskEditDialog
          open={taskDialogOpen}
          onClose={() => { setTaskDialogOpen(false); setTaskEditingId(null); }}
          title={t('task_dialog_title')}
          value={newTask}
          onChange={(patch) => setNewTask((prev) => ({ ...prev, ...patch }))}
          onSave={handleAddTask}
          saving={savingTask}
          assigneeOptions={allUsers}
          showAssignees
          submitLabel={taskEditingId ? (t('save') || 'Save') : (t('add') || 'Add')}
        />

        {/* AddRounded Document Dialog */}
        <Dialog open={showAddDocumentDialog} onClose={() => { setShowAddDocumentDialog(false); setEditingDocumentId(null); setDocumentTitle(''); setDocumentDescription(''); setDocumentFile(null); setDocumentFileName(''); setDocumentVisibility('public'); }} maxWidth="sm" fullWidth>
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
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={documentTitle || ''}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  placeholder={t('document_title_placeholder')}
                  id="activity-document-title"
                  name="activity-document-title"
                />
              </Box>
              <Box sx={{ mb: 2 }}>
                <TextField
                  label={t('document_description')}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  multiline
                  rows={2}
                  value={documentDescription || ''}
                  onChange={(e) => setDocumentDescription(e.target.value)}
                  placeholder={t('document_description_placeholder')}
                  id="activity-document-description"
                  name="activity-document-description"
                />
               </Box>
               <Box sx={{ mb: 2 }}>
                 <FormControl fullWidth size="small">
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
                   id="activity-document-file-input"
                   type="file"
                   style={{ display: 'none' }}
                   disabled={!!editingDocumentId}
                   onChange={(e) => {
                     const file = e.target.files?.[0] || null;
                     setDocumentFile(file);
                     setDocumentFileName(file ? file.name : '');
                   }}
                 />
                 <label htmlFor="activity-document-file-input">
                   <Button
                     variant="outlined"
                     component="span"
                     fullWidth
                     startIcon={<AddRoundedIcon />}
                     disabled={!!editingDocumentId}
                   >
                     {documentFileName || t('select_file')}
                   </Button>
                 </label>
               </Box>
            </Box>
          </DialogContent>
          <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
              <Button
                onClick={() => {
                  setShowAddDocumentDialog(false);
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
            <Button onClick={handleAddDocument} variant="contained" disabled={savingDocument}>
              {savingDocument ? t('savingEllipsis') : t('save')}
            </Button>
          </DialogActions>
        </Dialog>


        <AddResourceModal
          open={isAddResourceModalOpen}
          onClose={() => setIsAddResourceModalOpen(false)}
          source={addResourceSource}
          activityId={activity?.id?.toString()}
          onSuccess={(resource) => {
            if (!resource?.id) return;
            navigate('/posts/create', {
              state: {
                entityId: resource.id,
                entityType: 'resource',
                entityName: resource.title || resource.servicename || '',
                returnTo: activity?.id ? `/activities/${activity.id}` : '/activities',
              },
            });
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
              case 'task':
                await handleDeleteTaskConfirm();
                break;
              case 'document':
                await handleDeleteDocumentConfirm();
                break;
            }
          }}
          title={t('confirmDeleteTitle')}
          message={
            deleteTarget?.type === 'task'
              ? t('confirmDelete')
              : deleteTarget?.type === 'document'
                ? t('confirmDelete')
                : t('confirmDelete')
          }
          loading={deleteLoading}
          entityName={deleteTarget?.name}
        />

        <Dialog open={showMarketplaceDialog} onClose={handleCloseMarketplaceDialog} maxWidth="sm" fullWidth>
          <DialogTitle>{t('marketplace_list_dialog_title')}</DialogTitle>
          <DialogContent>
            <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label={t('marketplace_price_label')}
                size="small"
                type="number"
                value={marketplacePrice}
                onChange={(e) => setMarketplacePrice(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: 0, step: '0.01' }}
              />
              <FormControl fullWidth>
                <InputLabel shrink>{t('marketplace_currency_label')}</InputLabel>
                <Select
                  value={marketplaceCurrency}
                  label={t('marketplace_currency_label')}
                  onChange={(e) => setMarketplaceCurrency(e.target.value)}
                >
                  <MenuItem value="USD">{t('marketplace_currency_usd')}</MenuItem>
                  <MenuItem value="EUR">{t('marketplace_currency_eur')}</MenuItem>
                  <MenuItem value="GBP">{t('marketplace_currency_gbp')}</MenuItem>
                </Select>
              </FormControl>
              <TextField
                label={t('marketplace_listing_notes_label')}
                size="small"
                value={marketplaceNotes}
                onChange={(e) => setMarketplaceNotes(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
                multiline
                minRows={3}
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
        {showListingConfirmDialog && (
          <StandardDialog
            open={showListingConfirmDialog}
            onClose={() => setShowListingConfirmDialog(false)}
            size="xs"
            title={t('marketplace_confirm_list_title')}
            actions={
              <>
                <Button onClick={() => setShowListingConfirmDialog(false)} disabled={marketplaceLoading}>
                  {t('common_cancel')}
                </Button>
                <Button onClick={handleConfirmListing} variant="contained" disabled={marketplaceLoading}>
                  {marketplaceLoading ? <CircularProgress size={20} /> : (t('marketplace_confirm_list'))}
                </Button>
              </>
            }
          >
            <Typography variant="body2" color="text.secondary">
              {t('marketplace_confirm_list_message')}
            </Typography>
          </StandardDialog>
        )}

        <Dialog open={showTransferDialog} onClose={() => setShowTransferDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ pb: 1 }}>{t('transfer_activity_coordinator')}</DialogTitle>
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
                inputName="no-autofill-transfer-activity"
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
        <CreatePost
          open={createPostOpen}
          onClose={() => setCreatePostOpen(false)}
          entityId={id}
          entityType="activity"
          entityCoverImage={activity?.cover_image_url || coverPreview}
          entityMediaUrls={activity?.image_album || []}
          defaultContent={activity?.title}
        />
      </Box>
    </Container>
  );
};

export default ActivityDetails;

