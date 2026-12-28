import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  alpha,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  AddRounded as AddRoundedIcon,
  Schedule as PendingIcon,
  LocalOffer as MarketplaceIcon,
  WorkspacesRounded as WorkspacesRoundedIcon,
  DateRange as DateRangeIcon,
  Flag as FlagIcon,
  TaskAltRounded as TaskAltRoundedIcon,
  AccessTimeRounded as AccessTimeRoundedIcon,
  ArrowForwardRounded as ArrowForwardRoundedIcon,
  BookmarkBorder as BookmarkBorderIcon,
  ChatBubbleOutlineRounded as ChatIcon,
} from '@mui/icons-material';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import projectService from '../../services/project.service';
import { Project, ProjectSchedule, ProjectTeamMember } from '../../types/project.types';
import { Activity } from '../../../activities/types/activity.types';
import { UserProfile } from '../../../users/types/user.types';
import { Resource } from '../../../resources/types/resource.types';
import DocumentsTable, { type DocumentRow } from '../../../../components/common/DocumentsTable';
import Timeline from '../Timeline';
import ProjectWBS from '../ProjectWBS';
import ScheduleEditor from '../ScheduleEditor';
import ContentAccessTab from '../../../shared/components/ContentAccessTab';
import MapAddressPicker from '../../../../components/common/MapAddressPicker';
import { toDisplayDate } from '../../../../utils/date';
import ExpandableText from '../../../../components/common/ExpandableText';
import { formatNumber } from '../../../../utils/number';
import { getUserDisplayName } from '../../../../utils/userDisplayName';
import { useUserStore } from '../../../users/store/user.store';
import AddActivityDialog from '../../../../components/common/AddActivityDialog';
import TeamMemberDetailsDialog from '../../../shared/components/TeamMemberDetailsDialog';
import TeamMaskingValue from '../../../shared/components/TeamMaskingValue';
import TeamMemberIdentity from '../../../shared/components/TeamMemberIdentity';
import TeamMemberRoleEditor from '../../../shared/components/TeamMemberRoleEditor';
import { TeamMemberDescriptionRow } from '../../../shared/components/TeamMemberDescriptionRow';
import { TeamMemberMobileCard } from '../../../shared/components/TeamMemberMobileCard';
import { TeamMemberTableShell } from '../../../shared/components/TeamMemberTableShell';
import DirectChatDialog from '../../../messaging/components/DirectChatDialog';
import { getDomainRoles, getRoleLabelForDisplay } from '../../../../constants/projectDomainRoles';
import { isForbiddenRole } from '@a1/role-rules';
import { useRTL } from '../../../../contexts/RTLContext';
import { getTeamMemberMasking } from '../../../shared/utils/teamMember';
import {
  detailEditActionsSx,
  detailEditCancelButtonSx,
  detailEditHeadingSx,
  detailEditSaveButtonSx,
  detailEditSectionSx,
  detailEditTriggerButtonSx,
} from '../../../../components/common/detailEditStyles';

export interface ProjectDocument {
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

  const roleColorMap: Record<
    string,
    'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'
  > = { owner: 'success', 'project owner': 'success' };

const normalizeAcl = (acl: Record<string, string[]>) => ({
    view: Array.isArray(acl?.view) ? acl.view : [],
    edit: Array.isArray(acl?.edit) ? acl.edit : [],
    delete: Array.isArray(acl?.delete) ? acl.delete : [],
  });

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

type TabPanelSkeletonVariant = 'table' | 'grid' | 'map' | 'cards' | 'list';

export const TabPanelSkeleton: React.FC<{ variant?: TabPanelSkeletonVariant }> = ({ variant = 'table' }) => (
  <Box aria-busy="true">
    <Skeleton variant="text" width="30%" height={32} sx={{ mb: 2 }} />
    {variant === 'grid' && (
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} variant="rectangular" height={150} sx={{ borderRadius: 1 }} />
        ))}
      </Box>
    )}
    {variant === 'map' && (
      <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 1 }} />
    )}
    {variant === 'cards' && (
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 1.5 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rectangular" height={110} sx={{ borderRadius: 2 }} />
        ))}
      </Box>
    )}
    {variant === 'list' && (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rectangular" height={56} sx={{ borderRadius: 1 }} />
        ))}
      </Box>
    )}
    {variant === 'table' && (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} variant="rectangular" height={48} sx={{ borderRadius: 1 }} />
        ))}
      </Box>
    )}
  </Box>
);

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
  loading?: boolean;
  skeletonVariant?: TabPanelSkeletonVariant;
}
function TabPanel(props: TabPanelProps) {
  const { children, value, index, loading, skeletonVariant, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`project-tabpanel-${index}`}
      aria-labelledby={`project-tab-${index}`}
      aria-busy={value === index ? loading || undefined : undefined}
      {...other}
    >
      {value === index && (
        <Box sx={{ px: { xs: 1, sm: 2 }, py: 1.5 }}>
          {loading ? <TabPanelSkeleton variant={skeletonVariant} /> : children}
        </Box>
      )}
    </div>
  );
}

interface PmpKpiCardProps {
  icon: React.ElementType;
  iconColor: string;
  title: string;
  children: React.ReactNode;
}

const PmpKpiCard: React.FC<PmpKpiCardProps> = ({ icon: Icon, iconColor, title, children }) => (
  <Box
    sx={{
      border: '1px solid',
      borderColor: 'divider',
      borderRadius: 2,
      bgcolor: 'background.paper',
      p: 2,
      display: 'flex',
      flexDirection: 'column',
      gap: 0.75,
      minWidth: 0,
    }}
  >
    <Stack direction="row" alignItems="center" spacing={1}>
      <Box
        sx={{
          width: 30,
          height: 30,
          borderRadius: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: alpha(iconColor, 0.12),
          flexShrink: 0,
        }}
      >
        <Icon sx={{ fontSize: 17, color: iconColor }} />
      </Box>
      <Typography variant="caption" fontWeight={600} color="text.secondary">
        {title}
      </Typography>
    </Stack>
    {children}
  </Box>
);

const PmpOverview: React.FC<{ schedule?: ProjectSchedule | null; activities: Activity[] }> = ({
  schedule,
  activities,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isRTL } = useRTL();
  const dateFormat = useUserStore.getState().settings?.dateFormat;

  const DAY_MS = 1000 * 60 * 60 * 24;
  const parseDate = (v?: string | null): Date | null => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };
  const dayOnly = (d: Date): Date => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  const fmtDate = (d: Date | null): string => (d ? toDisplayDate(d, dateFormat) || '-' : '-');
  const fmtNum = (n: number) => formatNumber(n);

  const plannedStart = parseDate(schedule?.plannedStartDate);
  const plannedFinish = parseDate(schedule?.plannedFinishDate);
  const actualStart = parseDate(schedule?.actualStartDate);
  const actualFinish = parseDate(schedule?.actualFinishDate);
  const today = dayOnly(new Date());

  const durationDays =
    plannedStart && plannedFinish
      ? Math.max(
          0,
          Math.round((dayOnly(plannedFinish).getTime() - dayOnly(plannedStart).getTime()) / DAY_MS)
        ) + 1
      : null;
  const elapsedDays =
    plannedStart && durationDays !== null
      ? today.getTime() < dayOnly(plannedStart).getTime()
        ? 0
        : Math.min(
            durationDays,
            Math.round((today.getTime() - dayOnly(plannedStart).getTime()) / DAY_MS) + 1
          )
      : null;
  const remainingDays =
    durationDays !== null && elapsedDays !== null ? Math.max(0, durationDays - elapsedDays) : null;
  const timeProgressPct =
    durationDays && elapsedDays !== null ? (elapsedDays / durationDays) * 100 : 0;

  const milestoneList = (Array.isArray(schedule?.milestones) ? schedule.milestones : [])
    .map((m: Record<string, unknown>) => ({
      name: String(m?.name || m?.title || ''),
      date: parseDate(String(m?.plannedDate || m?.endDate || m?.date || '')),
    }))
    .filter((m: { date: Date | null }) => m.date !== null);
  const nextMilestone = milestoneList
    .filter((m) => dayOnly(m.date as Date).getTime() >= today.getTime())
    .sort((a, b) => (a.date as Date).getTime() - (b.date as Date).getTime())[0];
  const daysToNextMilestone = nextMilestone
    ? Math.round((dayOnly(nextMilestone.date as Date).getTime() - today.getTime()) / DAY_MS)
    : null;

  const actStart = (a: Activity): Date | null =>
    parseDate(
      a.schedule?.plannedStartDate ||
        a.schedule?.actualStartDate ||
        a.startDate ||
        a.planned_start_date ||
        a.start_date ||
        a.date ||
        a.createdAt ||
        null
    );
  const actFinish = (a: Activity): Date | null =>
    parseDate(
      a.schedule?.plannedFinishDate ||
        a.planned_finish_date ||
        a.finishDate ||
        a.endDate ||
        a.finish_date ||
        a.dueDate ||
        null
    );
  const actCompleted = (a: Activity): boolean =>
    a.status === 'completed' ||
    (a.progress ?? a.schedule?.percentComplete ?? -1) >= 100 ||
    !!a.schedule?.actualFinishDate ||
    !!a.actual_finish_date;

  const overdueCount = activities.filter((a) => {
    const f = actFinish(a);
    return f !== null && dayOnly(f).getTime() < today.getTime() && !actCompleted(a);
  }).length;
  const undatedCount = activities.filter((a) => actStart(a) === null && actFinish(a) === null).length;

  const valueSx = { fontSize: '1.2rem', fontWeight: 700, lineHeight: 1.25 };

  const varianceChip = (planned: Date | null, actual: Date | null): React.ReactNode => {
    if (!planned || !actual) return null;
    const diff = Math.round((dayOnly(actual).getTime() - dayOnly(planned).getTime()) / DAY_MS);
    if (diff > 0) {
      return (
        <Chip
          size="small"
          color="error"
          variant="outlined"
          label={t('pmp_days_late', { count: diff })}
          sx={{ height: 20, fontSize: '0.68rem' }}
        />
      );
    }
    if (diff < 0) {
      return (
        <Chip
          size="small"
          color="success"
          variant="outlined"
          label={t('pmp_days_early', { count: -diff })}
          sx={{ height: 20, fontSize: '0.68rem' }}
        />
      );
    }
    return (
      <Chip
        size="small"
        variant="outlined"
        label={t('pmp_on_time')}
        sx={{ height: 20, fontSize: '0.68rem' }}
      />
    );
  };

  const comparisons = [
    { label: t('schedule_editor_planned_start_date'), planned: plannedStart, actual: actualStart },
    { label: t('schedule_editor_planned_finish_date'), planned: plannedFinish, actual: actualFinish },
  ].filter((r) => r.actual !== null);

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 1.5,
        }}
      >
        <PmpKpiCard
          icon={DateRangeIcon}
          iconColor={theme.palette.primary.main}
          title={t('pmp_planned_duration')}
        >
          <Typography sx={valueSx}>
            {durationDays !== null ? t('pmp_days', { count: durationDays }) : '-'}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {fmtDate(plannedStart)} â€” {fmtDate(plannedFinish)}
          </Typography>
        </PmpKpiCard>

        <PmpKpiCard
          icon={AccessTimeRoundedIcon}
          iconColor={theme.palette.info.main}
          title={t('pmp_time_progress')}
        >
          <Typography sx={valueSx}>{fmtNum(Math.round(timeProgressPct))}%</Typography>
          <LinearProgress
            variant="determinate"
            value={timeProgressPct}
            sx={{
              height: 7,
              borderRadius: 4,
              bgcolor: alpha(theme.palette.info.main, 0.12),
              '& .MuiLinearProgress-bar': { borderRadius: 4 },
            }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {elapsedDays !== null && remainingDays !== null
              ? t('pmp_days_elapsed_remaining', { elapsed: elapsedDays, remaining: remainingDays })
              : '-'}
          </Typography>
        </PmpKpiCard>

        <PmpKpiCard
          icon={FlagIcon}
          iconColor={theme.palette.warning.main}
          title={t('pmp_next_milestone')}
        >
          <Typography
            sx={valueSx}
            noWrap
            title={nextMilestone ? nextMilestone.name || undefined : undefined}
          >
            {nextMilestone
              ? nextMilestone.name || t('milestone')
              : milestoneList.length > 0
                ? t('pmp_all_milestones_done')
                : '-'}
          </Typography>
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="caption" color="text.secondary">
              {nextMilestone ? fmtDate(nextMilestone.date) : fmtDate(plannedFinish)}
            </Typography>
            {nextMilestone && daysToNextMilestone !== null && daysToNextMilestone > 0 && (
              <Chip
                size="small"
                variant="outlined"
                color="info"
                label={t('pmp_days_remaining', { count: daysToNextMilestone })}
                sx={{ height: 20, fontSize: '0.68rem' }}
              />
            )}
            {nextMilestone && daysToNextMilestone === 0 && (
              <Chip
                size="small"
                color="warning"
                label={t('date_today') || t('now')}
                sx={{ height: 20, fontSize: '0.68rem' }}
              />
            )}
          </Stack>
        </PmpKpiCard>

        <PmpKpiCard
          icon={TaskAltRoundedIcon}
          iconColor={theme.palette.success.main}
          title={t('pmp_activities_count', { count: activities.length })}
        >
          <Typography sx={valueSx}>{fmtNum(activities.length)}</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {overdueCount > 0 && (
              <Chip
                size="small"
                color="error"
                variant="outlined"
                label={t('pmp_overdue_activities', { count: overdueCount })}
                sx={{ height: 20, fontSize: '0.68rem' }}
              />
            )}
            {undatedCount > 0 && (
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                label={t('pmp_undated_activities', { count: undatedCount })}
                sx={{ height: 20, fontSize: '0.68rem' }}
              />
            )}
            {overdueCount === 0 && undatedCount === 0 && (
              <Typography variant="caption" color="text.secondary">
                {t('pmp_on_time')}
              </Typography>
            )}
          </Stack>
        </PmpKpiCard>
      </Box>

      {comparisons.length > 0 && (
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            bgcolor: 'background.paper',
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          {comparisons.map((row) => (
            <Stack key={row.label} direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap>
              <Typography
                variant="caption"
                color="text.secondary"
                fontWeight={600}
                sx={{ minWidth: { xs: 130, sm: 180 } }}
              >
                {row.label}
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {fmtDate(row.planned)}
              </Typography>
              <ArrowForwardRoundedIcon
                sx={{
                  fontSize: 16,
                  color: 'text.disabled',
                  transform: isRTL ? 'scaleX(-1)' : 'none',
                }}
              />
              <Typography variant="body2" fontWeight={600}>
                {fmtDate(row.actual)}
              </Typography>
              {varianceChip(row.planned, row.actual)}
            </Stack>
          ))}
        </Box>
      )}
    </>
  );
};

interface ProjectDetailTabsProps {
  tabValue: number;
  setTabValue: React.Dispatch<React.SetStateAction<number>>;
  canEditProject: boolean;
  currentProject: Project;
  id: string | undefined;
  activities: Activity[];
  loadingActivities: boolean;
  loadingProject: boolean;
  teamMembers: ProjectTeamMember[];
  allUsers: UserProfile[];
  userLookup: Map<string, UserProfile>;
  currentUser: { id?: string; role?: string; email?: string } | null;
  currentUserId: string;
  isAdmin: boolean;
  error: string;
  albumFiles: File[];
  albumPreviews: string[];
  savingAlbum: boolean;
  handleAlbumFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handleAddAlbumImage: () => Promise<void>;
  handleRemoveAlbumImage: (src: string) => Promise<void>;
  setAlbumFiles: React.Dispatch<React.SetStateAction<File[]>>;
  setAlbumPreviews: React.Dispatch<React.SetStateAction<string[]>>;
  editingLocation: boolean;
  locationDraft: { address: string; location: { lat: number | null; lng: number | null } } | null;
  savingLocation: boolean;
  setEditingLocation: React.Dispatch<React.SetStateAction<boolean>>;
  setLocationDraft: React.Dispatch<
    React.SetStateAction<{ address: string; location: { lat: number | null; lng: number | null } } | null>
  >;
  setSavingLocation: React.Dispatch<React.SetStateAction<boolean>>;
  setCurrentProject: (project: Project | null | ((prev: Project | null) => Project | null)) => void;
  setError: React.Dispatch<React.SetStateAction<string>>;
  editingRoleMemberId: string | null;
  editingRoleValue: string;
  editingRoleCustomValue: string;
  setEditingRoleValue: React.Dispatch<React.SetStateAction<string>>;
  setEditingRoleCustomValue: React.Dispatch<React.SetStateAction<string>>;
  handleSaveRole: (member: ProjectTeamMember, newRole?: string) => Promise<void>;
  handleCancelRole: () => void;
  handleStartEditRole: (member: ProjectTeamMember) => void;
  handleUpdateTeamMemberMasking: (
    member: ProjectTeamMember & { user?: { id?: string } },
    newMasking: string
  ) => Promise<void>;
  handleDeleteTeamMember: (memberId: string) => Promise<void>;
  setShowTransferDialog: React.Dispatch<React.SetStateAction<boolean>>;
  setShowAddTeamMember: React.Dispatch<React.SetStateAction<boolean>>;
  editingOtherRef: React.MutableRefObject<boolean>;
  handleVisibilityChange: (newVisibility: string) => Promise<void>;
  handleStatusChange: (newStatus: string) => Promise<void>;
  projectResourcesError: string;
  setProjectResourcesError: React.Dispatch<React.SetStateAction<string>>;
  loadingProjectResources: boolean;
  projectDeliverables: Resource[];
  loadingProjectInputResources: boolean;
  projectInputResources: Resource[];
  setAddResourceSource: React.Dispatch<React.SetStateAction<string>>;
  setIsAddResourceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleResourceVisibilityChange: (resourceId: string, newVisibility: string) => Promise<void>;
  handleResourceStatusChange: (resourceId: string, newStatus: string) => Promise<void>;
  handleOpenMarketplaceDialog: (resource: Resource) => void;
  handleDeleteResource: (resourceId: string) => Promise<void>;
  normalizedDocuments: DocumentRow[];
  setShowAddDocument: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingDocumentId: React.Dispatch<React.SetStateAction<string | null>>;
  handleEditDocument: (doc: ProjectDocument) => void;
  handleDeleteDocument: (doc: ProjectDocument) => Promise<void>;
  handleDocumentVisibilityChange: (doc: ProjectDocument, newVisibility: string) => Promise<void>;
  editingSchedule: boolean;
  setEditingSchedule: React.Dispatch<React.SetStateAction<boolean>>;
  handleScheduleSave: (data: { schedule: ProjectSchedule }) => Promise<void>;
  handleScheduleCancel: () => void;
  showAddActivity: boolean;
  savingActivity: boolean;
  setShowAddActivity: React.Dispatch<React.SetStateAction<boolean>>;
  handleAddActivity: (data: {
    title: string;
    projectId?: string;
    coordinatorId?: string;
    coordinatorName?: string;
    startDate?: string;
    endDate?: string;
    milestoneId?: string;
    milestoneIndex?: number;
    milestone?: Record<string, unknown>;
  }) => Promise<void>;
  handleDeleteActivity: (activityId: string) => Promise<void>;
  highlightedActivityId: string | null;
  setHighlightedActivityId: React.Dispatch<React.SetStateAction<string | null>>;
  savingBaseline: boolean;
  baselineMessage: { text: string; isError: boolean } | null;
  handleCaptureBaseline: () => Promise<void>;
  handleActivityDatesChange: (activityId: string, start: Date, finish: Date | null) => Promise<void>;
  handleLinkCreate: (predecessorId: string, successorId: string) => Promise<void>;
  handleLinkDelete: (successorId: string, predecessorId: string) => Promise<void>;
}

const ProjectDetailTabs: React.FC<ProjectDetailTabsProps> = ({
  tabValue,
  setTabValue,
  canEditProject,
  currentProject,
  id,
  activities,
  loadingActivities,
  loadingProject,
  teamMembers,
  allUsers,
  userLookup,
  currentUser,
  currentUserId,
  isAdmin,
  error,
  albumFiles,
  albumPreviews,
  savingAlbum,
  handleAlbumFileChange,
  handleAddAlbumImage,
  handleRemoveAlbumImage,
  setAlbumFiles,
  setAlbumPreviews,
  editingLocation,
  locationDraft,
  savingLocation,
  setEditingLocation,
  setLocationDraft,
  setSavingLocation,
  setCurrentProject,
  setError,
  editingRoleMemberId,
  editingRoleValue,
  editingRoleCustomValue,
  setEditingRoleValue,
  setEditingRoleCustomValue,
  handleSaveRole,
  handleCancelRole,
  handleStartEditRole,
  handleUpdateTeamMemberMasking,
  handleDeleteTeamMember,
  setShowTransferDialog,
  setShowAddTeamMember,
  editingOtherRef,
  handleVisibilityChange,
  handleStatusChange,
  projectResourcesError,
  setProjectResourcesError,
  loadingProjectResources,
  projectDeliverables,
  loadingProjectInputResources,
  projectInputResources,
  setAddResourceSource,
  setIsAddResourceModalOpen,
  handleResourceVisibilityChange,
  handleResourceStatusChange,
  handleOpenMarketplaceDialog,
  handleDeleteResource,
  normalizedDocuments,
  setShowAddDocument,
  setEditingDocumentId,
  handleEditDocument,
  handleDeleteDocument,
  handleDocumentVisibilityChange,
  editingSchedule,
  setEditingSchedule,
  handleScheduleSave,
  handleScheduleCancel,
  showAddActivity,
  savingActivity,
  setShowAddActivity,
  handleAddActivity,
  handleDeleteActivity,
  highlightedActivityId,
  setHighlightedActivityId,
  savingBaseline,
  baselineMessage,
  handleCaptureBaseline,
  handleActivityDatesChange,
  handleLinkCreate,
  handleLinkDelete,
}) => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');
  const navigate = useNavigate();
  const theme = useTheme();
  const isXs = useMediaQuery(theme.breakpoints.down('sm'));
  const [chatTarget, setChatTarget] = useState<{ userId: string; name?: string; avatar?: string } | null>(null);

  const getMemberDisplayName = useCallback((member: ProjectTeamMember): string => {
    if (!member) return '';
    if (member.user) {
      return getUserDisplayName(member.user, member.name || member.userId || '');
    }
    const userId = String(member.userId || '');
    if (userId) {
      const user = userLookup.get(userId);
      if (user) {
        return getUserDisplayName(user, member.name || userId);
      }
    }
    if (member.name) return member.name;
    return member.userId || '';
  }, [userLookup]);

  const getMemberAvatarUser = (member: ProjectTeamMember) => {
    const lookup = member.userId ? userLookup.get(String(member.userId)) : undefined;
    const src = member.user as any;
    const fb = lookup as any;
    return {
      id: member.userId,
      name: getMemberDisplayName(member),
      username: src?.username ?? fb?.username,
      email: src?.email ?? fb?.email,
      avatar: src?.avatar ?? src?.avatarUrl ?? src?.avatar_url ?? fb?.avatar ?? fb?.avatarUrl ?? fb?.avatar_url,
      avatarThumb: src?.avatarThumb ?? src?.avatar_thumb ?? src?.avatarThumbUrl ?? fb?.avatarThumb ?? fb?.avatar_thumb ?? fb?.avatarThumbUrl,
    };
  };

  const [teamOrderBy, setTeamOrderBy] = useState<string>('name');
  const [teamOrderDirection, setTeamOrderDirection] = useState<'asc' | 'desc'>('asc');
  const [editTeamDetailsTarget, setEditTeamDetailsTarget] = useState<ProjectTeamMember | null>(null);
  const [editTeamRoleStartDate, setEditTeamRoleStartDate] = useState('');
  const [editTeamRoleEndDate, setEditTeamRoleEndDate] = useState('');
  const [editTeamDescription, setEditTeamDescription] = useState('');
  const [savingTeamDetails, setSavingTeamDetails] = useState(false);
  const handleTeamSort = (property: string) => {
    const isAsc = teamOrderBy === property && teamOrderDirection === 'asc';
    setTeamOrderDirection(isAsc ? 'desc' : 'asc');
    setTeamOrderBy(property);
  };
  const sortedTeamMembers = useMemo(() => {
    const getValue = (m: ProjectTeamMember): string => {
      switch (teamOrderBy) {
        case 'name': return getMemberDisplayName(m).toLowerCase();
        case 'role': return String(m.role || m.displayRole || '').toLowerCase();
        case 'roleStartDate': return String(m.roleStartDate || '');
        case 'roleEndDate': return String(m.roleEndDate || '');
        case 'description': return String(m.description || '').toLowerCase();
        case 'masking': return getTeamMemberMasking(m);
        default: return '';
      }
    };
    return [...(teamMembers || [])].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return teamOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return teamOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [teamMembers, teamOrderBy, teamOrderDirection, getMemberDisplayName]);
  const showTeamActionsCol = canEditProject || sortedTeamMembers.some((m) => m.userId && String(m.userId) !== String(currentUserId || ''));

  const canEditOwnTeamDetails = (member: ProjectTeamMember) =>
    String(member.userId || member.id || '') === String(currentUserId || '');

  const handleOpenTeamDetailsEdit = (member: ProjectTeamMember) => {
    if (!canEditProject && !canEditOwnTeamDetails(member)) return;
    setEditTeamDetailsTarget(member);
    setEditTeamRoleStartDate(member.roleStartDate ? String(member.roleStartDate).slice(0, 10) : '');
    setEditTeamRoleEndDate(member.roleEndDate ? String(member.roleEndDate).slice(0, 10) : '');
    setEditTeamDescription(member.description || '');
  };

  const handleSaveTeamDetails = async () => {
    if (!editTeamDetailsTarget?.id || !currentProject?.id) return;
    setSavingTeamDetails(true);
    try {
      await projectService.updateTeamMember(currentProject.id, editTeamDetailsTarget.id, {
        roleStartDate: editTeamRoleStartDate || null,
        roleEndDate: editTeamRoleEndDate || null,
        description: editTeamDescription.trim() || null,
      } as any);
      const refreshed = await projectService.getProject(currentProject.id);
      setCurrentProject(refreshed);
      setEditTeamDetailsTarget(null);
    } catch (err) {
      console.error('Failed to update team member details:', err);
    } finally {
      setSavingTeamDetails(false);
    }
  };

  const [deliverablesOrderBy, setDeliverablesOrderBy] = useState<string>('title');
  const [deliverablesOrderDirection, setDeliverablesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleDeliverablesSort = (property: string) => {
    const isAsc = deliverablesOrderBy === property && deliverablesOrderDirection === 'asc';
    setDeliverablesOrderDirection(isAsc ? 'desc' : 'asc');
    setDeliverablesOrderBy(property);
  };
  const sortedProjectDeliverables = useMemo(() => {
    const getValue = (r: Resource): string => {
      switch (deliverablesOrderBy) {
        case 'title': return String(r.title || '').toLowerCase();
        case 'type': return String((r as any).type || '').toLowerCase();
        case 'visibility': return String((r as any).visibility || '').toLowerCase();
        case 'status': return String((r as any).status || r.listing_status || '').toLowerCase();
        default: return '';
      }
    };
    return [...(projectDeliverables || [])].sort((a: Resource, b: Resource) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return deliverablesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return deliverablesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [projectDeliverables, deliverablesOrderBy, deliverablesOrderDirection]);

  const [inputResourcesOrderBy, setInputResourcesOrderBy] = useState<string>('title');
  const [inputResourcesOrderDirection, setInputResourcesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleInputResourcesSort = (property: string) => {
    const isAsc = inputResourcesOrderBy === property && inputResourcesOrderDirection === 'asc';
    setInputResourcesOrderDirection(isAsc ? 'desc' : 'asc');
    setInputResourcesOrderBy(property);
  };
  const sortedProjectInputResources = useMemo(() => {
    const getValue = (r: Resource): string => {
      switch (inputResourcesOrderBy) {
        case 'title': return String(r.title || '').toLowerCase();
        case 'type': return String((r as any).type || '').toLowerCase();
        case 'visibility': return String((r as any).visibility || '').toLowerCase();
        case 'status': return String((r as any).status || r.listing_status || '').toLowerCase();
        default: return '';
      }
    };
    return [...(projectInputResources || [])].sort((a: Resource, b: Resource) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return inputResourcesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return inputResourcesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [projectInputResources, inputResourcesOrderBy, inputResourcesOrderDirection]);

  const getCoordinatorDisplayName = useCallback((activity: Activity | Record<string, unknown>): string => {
    if (!activity) return '';
    if (activity.coordinator_id) {
      const user = userLookup.get(String(activity.coordinator_id));
      if (user) {
        return getUserDisplayName(user, '');
      }
    }
    if (activity.coordinator) {
      const str = String(activity.coordinator);
      const match = (allUsers || []).find((u: UserProfile) => u.username === str || u.email === str);
      if (match) return getUserDisplayName(match, str);
    }
    return '';
  }, [userLookup, allUsers]);

  const [activitiesOrderBy, setActivitiesOrderBy] = useState<string>('name');
  const [activitiesOrderDirection, setActivitiesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleActivitiesSort = (property: string) => {
    const isAsc = activitiesOrderBy === property && activitiesOrderDirection === 'asc';
    setActivitiesOrderDirection(isAsc ? 'desc' : 'asc');
    setActivitiesOrderBy(property);
  };
  const sortedActivities = useMemo(() => {
    const list = Array.isArray(activities) ? activities : [];
    const getValue = (a: Activity): string => {
      switch (activitiesOrderBy) {
        case 'name': return String((a as any).name || a.title || '').toLowerCase();
        case 'start': return String((a as any).schedule?.plannedStartDate || (a as any).start_date || (a as any).planned_start_date || '');
        case 'end': return String((a as any).schedule?.plannedFinishDate || (a as any).finish_date || (a as any).planned_finish_date || '');
        case 'coordinator': return getCoordinatorDisplayName(a as any).toLowerCase();
        default: return '';
      }
    };
    return [...list].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return activitiesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return activitiesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activities, activitiesOrderBy, activitiesOrderDirection, getCoordinatorDisplayName]);

  const getImplementationMilestoneId = (): string => {
    const milestones = Array.isArray(currentProject?.schedule?.milestones)
      ? currentProject.schedule.milestones
      : [];
    const implementationNames = ['Implementation', 'Ø§Ø¬Ø±Ø§'];
    const milestone = milestones.find((m: Record<string, unknown>) =>
      implementationNames.includes(String(m?.name || m?.title || ''))
    );
    return milestone?.id || '';
  };

  return (
    <Card>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => {
                setTabValue(newValue);
                const tabNames = ['activities', 'schedule', 'team', 'documents', 'media', 'inout'];
                navigate(`/projects/${id}?tab=${tabNames[newValue] || 'activities'}`, { replace: true });
              }}
              variant="scrollable"
              allowScrollButtonsMobile
            >
              <Tab label={t('project_detail_activities_tab')} />
              <Tab label={t('schedulePmp')} />
              <Tab label={t('project_detail_team_tab')} />
              <Tab label={t('documents_section')} />
              <Tab label={t('project_detail_media_tab')} />
               <Tab label={t('in_and_out')} />
              <Tab label={t('project_detail_location')} />
              {canEditProject && (
                <Tab label={t('content_access_tab')} />
              )}
            </Tabs>
            <Divider />
            <TabPanel value={tabValue} index={4} loading={loadingProjectResources}>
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
                {Array.isArray(currentProject.imageAlbum) &&
                currentProject.imageAlbum.length > 0 ? (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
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
                               width: '100%',
                               borderRadius: 1,
                               objectFit: 'cover',
                               cursor: 'pointer',
                             }}
                             loading="lazy"
                            onClick={() => window.open(mediaSrc, '_blank')}
                          />
                        )}
                        {canEditProject && (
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
<TabPanel value={tabValue} index={6} loading={false}>
                {/* Location */}
                <Box>
                  <Box
                   sx={{
                     display: 'flex',
                     justifyContent: 'space-between',
                     alignItems: 'center',
                     flexWrap: 'wrap',
                     gap: 1.5,
                     mb: { xs: 2, sm: 3 },
                   }}
                 >
                   <Typography variant="h6" sx={[detailEditHeadingSx, { mb: 0 }]}>
                     {t('project_detail_location')}
                   </Typography>
                  {canEditProject && !editingLocation && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditRoundedIcon />}
                      sx={detailEditTriggerButtonSx}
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
                  <Box sx={detailEditSectionSx}>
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
                  <Box sx={detailEditActionsSx}>
                      <Button size="small" variant="outlined" sx={detailEditCancelButtonSx} disabled={savingLocation} onClick={() => setEditingLocation(false)}>
                        {t('cancel')}
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        sx={detailEditSaveButtonSx}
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
                              (typeof data !== 'undefined' ? data : undefined) || (error?.message as string | undefined) || t('saveFailed');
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
            <TabPanel value={tabValue} index={2} loading={false}>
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
                  count: teamMembers.length,
                  })}
                </Typography>
                {(canEditProject || Boolean(currentUserId)) && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRoundedIcon />}
                    onClick={() => setShowAddTeamMember(true)}
                  >
                    {canEditProject ? t('project_detail_add_member') : (t('legal_assign_role_to_self') || 'Assign role to myself')}
                  </Button>
                )}
              </Box>
              {sortedTeamMembers.length > 0 ? isXs ? (
                  <Grid container spacing={2}>
                    {sortedTeamMembers.map((member: ProjectTeamMember, idx: number) => {
                      const masking = getTeamMemberMasking(member);
                      const canChangeMasking =
                        String(member.role || '').toLowerCase() === 'project owner'
                          ? ((currentUser?.role || '').toString().trim().toLowerCase() === 'admin' ||
                             canEditProject ||
                             String(member.userId || '') === currentUserId)
                          : (canEditProject || String(member.userId || '') === currentUserId);
                      const roleLabel = getRoleLabelForDisplay(
                        member.role || member.displayRole || '',
                        currentProject.projectDomain || currentProject.project_domain
                      );
                      return (
                        <Grid item xs={12} key={member.id || idx}>
                          <TeamMemberMobileCard
                            variant="elevation"
                            cardSx={{ mb: 2 }}
                            bodySx={{ mt: 0, gap: 0, display: 'block' }}
                            identity={(
                              <TeamMemberIdentity
                                user={getMemberAvatarUser(member)}
                                name={getMemberDisplayName(member)}
                                to={member.userId ? `/users/${member.userId}` : undefined}
                                avatarSize={36}
                                nameVariant="body2"
                                nameFontWeight={600}
                                direction={isFa ? 'ltr' : undefined}
                                textAlign={isFa ? 'right' : undefined}
                              />
                            )}
                          >
                              {editingRoleMemberId === member.id ? (
                                <TeamMemberRoleEditor
                                  value={editingRoleValue}
                                  customValue={editingRoleCustomValue}
                                  options={getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                                    .filter((role) => role.value.toLowerCase() !== 'owner' && !isForbiddenRole(role.value, 'project'))
                                    .map((role) => ({ value: role.value, label: t(role.labelKey) || role.labelEn }))}
                                  onChange={setEditingRoleValue}
                                  onCustomChange={setEditingRoleCustomValue}
                                  onCommit={(val) => handleSaveRole(member, val)}
                                  onCancel={handleCancelRole}
                                  onOtherSelected={() => { editingOtherRef.current = true; }}
                                  allowCloseCancel={() => !editingOtherRef.current}
                                  minWidth={{ xs: 130, sm: 150 }}
                                  formControlVariant="standard"
                                  customLabel={t('customRole')}
                                  placeholder={t('customRolePlaceholder')}
                                  textFieldFullWidth
                                />
                              ) : (
                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
                                  <Chip label={roleLabel} size="small" color={roleColorMap[String(member.role || member.displayRole || '').toLowerCase()]} />
                                  {member.userId && String(member.userId) !== String(currentUserId || '') && (
                                    <IconButton
                                      size="small"
                                      color="primary"
                                      onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(member.userId), name: getMemberDisplayName(member), avatar: (member as any).avatar || (member as any).avatarUrl }); }}
                                      aria-label={t('message_button') || 'Message'}
                                      title={t('message_button') || 'Message'}
                                    >
                                      <ChatIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                  {canEditProject && (
                                    <IconButton
                                      size="small"
                                      onClick={() => handleStartEditRole(member)}
                                      aria-label={t('admin_users_edit_role')}
                                    >
                                      <EditRoundedIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                  {canEditProject && String(member.role || '').toLowerCase() === 'project owner' && (String(currentUserId || '') === String(member.userId || '') || isAdmin) && (
                                    <IconButton
                                      size="small"
                                      color="warning"
                                      onClick={() => setShowTransferDialog(true)}
                                      title={t('transfer_ownership')}
                                    >
                                      <WorkspacesRoundedIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                  {canEditProject && (
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => handleDeleteTeamMember(member.id || member.userId)}
                                      aria-label={t('delete')}
                                    >
                                      <DeleteRoundedIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                </Box>
                              )}
                              <TeamMaskingValue
                                masking={masking}
                                canChange={canChangeMasking}
                                onChange={(value) => handleUpdateTeamMemberMasking(member, value)}
                                allowedValues={(canEditProject || (currentUser?.role || '').toString().trim().toLowerCase() === 'admin') ? ['public', 'private', 'rejected'] : ['public', 'private']}
                                minWidth={140}
                                controlVariant="standard"
                                controlSx={{ mt: 1 }}
                                chipVariant="outlined"
                                chipSx={{ mt: 1 }}
                              />
                              {(member.roleStartDate || member.roleEndDate) && (
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                  {(member.roleStartDate ? String(member.roleStartDate).slice(0,10) : '-') + ' - ' + (member.roleEndDate ? String(member.roleEndDate).slice(0,10) : '-')}
                                </Typography>
                              )}
                              {member.description?.trim() ? (
                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mt: 0.5, minWidth: 0 }}>
                                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0, lineHeight: 1.6 }}>
                                    {t('achievements_description') || 'Achievements / Description'}:
                                  </Typography>
                                  <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <ExpandableText text={member.description} variant="body2" />
                                  </Box>
                                </Box>
                              ) : null}
                          </TeamMemberMobileCard>
                        </Grid>
                      );
                    })}
                  </Grid>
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
                        <TableCell>
                          <TableSortLabel active={teamOrderBy === 'roleStartDate'} direction={teamOrderBy === 'roleStartDate' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('roleStartDate')}>
                            {t('role_start_date') || 'Start'}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>
                          <TableSortLabel active={teamOrderBy === 'roleEndDate'} direction={teamOrderBy === 'roleEndDate' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('roleEndDate')}>
                            {t('role_end_date') || 'End'}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>
                          <TableSortLabel active={teamOrderBy === 'masking'} direction={teamOrderBy === 'masking' ? teamOrderDirection : 'asc'} onClick={() => handleTeamSort('masking')}>
                            {t('masking_status')}
                          </TableSortLabel>
                        </TableCell>
                        {showTeamActionsCol && (
                          <TableCell align="right">{t('actions_label')}</TableCell>
                        )}
                      </>
                    )}
                  >
                      {sortedTeamMembers.map(
                        (member: ProjectTeamMember, idx: number) => {
                          const masking = getTeamMemberMasking(member);
                            const canChangeMasking =
                             String(member.role || '').toLowerCase() === 'project owner'
                               ? ((currentUser?.role || '').toString().trim().toLowerCase() === 'admin' ||
                                  canEditProject ||
                                  String(member.userId || '') === currentUserId)
                               : (canEditProject || String(member.userId || '') === currentUserId);
                          return (
                            <React.Fragment key={member.id || idx}>
                              <TableRow sx={member.description?.trim() ? { '& > td': { borderBottom: 0 } } : undefined}>
                              <TableCell sx={isFa ? { textAlign: 'right' } : undefined}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <TeamMemberIdentity
                                    user={getMemberAvatarUser(member)}
                                    name={getMemberDisplayName(member)}
                                    onClick={member.userId ? () => navigate(`/users/${member.userId}`) : undefined}
                                    avatarSize={32}
                                    nameVariant="body2"
                                    nameFontWeight={500}
                                    direction={isFa ? 'ltr' : undefined}
                                    textAlign={isFa ? 'right' : undefined}
                                  />
                                </Box>
                              </TableCell>
                               <TableCell>
                                 {editingRoleMemberId === member.id ? (
                                   <TeamMemberRoleEditor
                                     value={editingRoleValue}
                                     customValue={editingRoleCustomValue}
                                     options={getDomainRoles(currentProject.projectDomain || currentProject.project_domain)
                                       .filter((role) => role.value.toLowerCase() !== 'owner' && !isForbiddenRole(role.value, 'project'))
                                       .map((role) => ({ value: role.value, label: t(role.labelKey) || role.labelEn }))}
                                     onChange={setEditingRoleValue}
                                     onCustomChange={setEditingRoleCustomValue}
                                     onCommit={(val) => handleSaveRole(member, val)}
                                     onCancel={handleCancelRole}
                                     onOtherSelected={() => { editingOtherRef.current = true; }}
                                     allowCloseCancel={() => !editingOtherRef.current}
                                     minWidth={{ xs: 130, sm: 150 }}
                                     formControlVariant="standard"
                                     customLabel={t('customRole')}
                                     placeholder={t('customRolePlaceholder')}
                                     textFieldFullWidth
                                   />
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
                              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                <Typography variant="body2">{member.roleStartDate ? String(member.roleStartDate).slice(0, 10) : '-'}</Typography>
                              </TableCell>
                              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                <Typography variant="body2">{member.roleEndDate ? String(member.roleEndDate).slice(0, 10) : '-'}</Typography>
                              </TableCell>
                              <TableCell>
                                <TeamMaskingValue
                                  masking={masking}
                                  canChange={canChangeMasking}
                                  onChange={(value) => handleUpdateTeamMemberMasking(member, value)}
                                  allowedValues={(canEditProject || (currentUser?.role || '').toString().trim().toLowerCase() === 'admin') ? ['public', 'private', 'rejected'] : ['public', 'private']}
                                  controlVariant="standard"
                                  chipVariant="outlined"
                                />
</TableCell>
                               {showTeamActionsCol && (
                                 <TableCell align="right">
                                   {member.userId && String(member.userId) !== String(currentUserId || '') && (
                                     <IconButton
                                       size="small"
                                       color="primary"
                                       onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(member.userId), name: getMemberDisplayName(member), avatar: (member as any).avatar || (member as any).avatarUrl }); }}
                                       aria-label={t('message_button') || 'Message'}
                                       title={t('message_button') || 'Message'}
                                     >
                                       <ChatIcon fontSize="small" />
                                     </IconButton>
                                   )}
                                   {canEditProject && (
                                     <>
                                       {String(member.role || '').toLowerCase() === 'project owner' && (String(currentUserId || '') === String(member.userId || '') || isAdmin) && (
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
                                         onClick={() => handleOpenTeamDetailsEdit(member)}
                                         aria-label={t('edit') || 'Edit'}
                                       >
                                         <EditRoundedIcon fontSize="small" />
                                       </IconButton>
                                       <IconButton
                                         size="small"
                                         color="error"
                                         onClick={() => handleDeleteTeamMember(member.id || member.userId)}
                                         aria-label={t('delete')}
                                       >
                                         <DeleteRoundedIcon fontSize="small" />
                                       </IconButton>
                                     </>
                                   )}
                                 </TableCell>
                               )}
                            </TableRow>
                            <TeamMemberDescriptionRow description={member.description} colSpan={5 + (showTeamActionsCol ? 1 : 0)} />
                          </React.Fragment>
                          );
                        }
                      )}
                  </TeamMemberTableShell>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {t('project_detail_no_team_members')}
                </Typography>
              )}

              <TeamMemberDetailsDialog
                open={Boolean(editTeamDetailsTarget)}
                onClose={() => setEditTeamDetailsTarget(null)}
                onSave={handleSaveTeamDetails}
                saving={savingTeamDetails}
                startDate={editTeamRoleStartDate}
                endDate={editTeamRoleEndDate}
                description={editTeamDescription}
                onStartDateChange={setEditTeamRoleStartDate}
                onEndDateChange={setEditTeamRoleEndDate}
                onDescriptionChange={setEditTeamDescription}
              />
            </TabPanel>
{canEditProject && (
                  <TabPanel value={tabValue} index={7} loading={false}>
                   <ContentAccessTab
                 contentType="project"
                 contentId={currentProject.id}
                 contentName={currentProject.projectname || ''}
                 heading={t('content_access_tab')}
                  acl={normalizeAcl(currentProject.acl as unknown as Record<string, string[]>)}
                 canEdit={!!canEditProject}
                 allUsers={allUsers}
                 assignments={
                   Array.isArray(currentProject.team)
                      ? currentProject.team.map((member: ProjectTeamMember) => ({
                          id: member.id || member.userId || `team-${member.userId}`,
                          userId: member.userId,
                          targetUserId: member.userId,
                          targetEmail: member.user?.email || member.email || '',
                          role: member.displayRole || member.role,
                          masking: getTeamMemberMasking(member),
                          displayName: getUserDisplayName(member.user, '') || member.name || 'Unknown',
                          isCreator: String(member.role || '').toLowerCase() === 'project owner',
                          status: (member.assignment?.status as string | undefined) || 'pending',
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
              <TabPanel value={tabValue} index={5} loading={loadingProjectResources || loadingProjectInputResources}>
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
                    {t('projectDetailDeliverablesDescription')}
                  </Typography>
                </Box>
                    {canEditProject && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<AddRoundedIcon />}
                        onClick={() => { setAddResourceSource('deliverables'); setIsAddResourceModalOpen(true); }}
                      >
                         {t('deliverables_add')}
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
              ) : Array.isArray(projectDeliverables) && projectDeliverables.length > 0 ? isXs ? (
                  <Grid container spacing={2}>
                    {projectDeliverables.map((resource: Resource) => (
                      <Grid item xs={12} key={resource.id}>
                        <Card sx={{ mb: 2 }}>
                          <CardContent>
                            <Link
                              to={`/resources/${resource.id}`}
                              style={{ textDecoration: 'none', color: 'inherit' }}
                            >
                              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem', mb: 1 }}>
                                {resource.title || t('resources_untitled')}
                              </Typography>
                            </Link>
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
                              sx={{ mb: 1 }}
                            />
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('visibility_header')}
                              </Typography>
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
                                  {resource.visibility || 'â€”'}
                                </Typography>
                              )}
                            </Box>
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('status_header')}
                              </Typography>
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
                                  {resource.status || 'â€”'}
                                </Typography>
                              )}
                            </Box>
                            {canEditProject && (
                              <Box sx={{ display: 'flex', gap: 0.5 }}>
                                {!['for_sale', 'reserved', 'sold'].includes(resource.listing_status || '') && (
                                  <IconButton
                                    size="small"
                                    color="secondary"
                                    onClick={() => handleOpenMarketplaceDialog(resource)}
                                    title={t('marketplace_list_for_sale')}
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
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                 <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ overflowX: 'auto' }}>
                   <Table size="small">
                     <TableHead>
                       <TableRow sx={{ bgcolor: 'action.hover' }}>
                         <TableCell sx={{ fontWeight: 700 }}>
                           <TableSortLabel active={deliverablesOrderBy === 'title'} direction={deliverablesOrderBy === 'title' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('title')}>
                             {t('resources_title')}
                           </TableSortLabel>
                         </TableCell>
                         <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>
                           <TableSortLabel active={deliverablesOrderBy === 'type'} direction={deliverablesOrderBy === 'type' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('type')}>
                             {t('resources_type')}
                           </TableSortLabel>
                         </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>
                           <TableSortLabel active={deliverablesOrderBy === 'visibility'} direction={deliverablesOrderBy === 'visibility' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('visibility')}>
                             {t('visibility_header')}
                           </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>
                           <TableSortLabel active={deliverablesOrderBy === 'status'} direction={deliverablesOrderBy === 'status' ? deliverablesOrderDirection : 'asc'} onClick={() => handleDeliverablesSort('status')}>
                             {t('status_header')}
                           </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }} align="right">{t('action_header')}</TableCell>
                       </TableRow>
                     </TableHead>
                    <TableBody>
                      {sortedProjectDeliverables.map((resource: Resource) => (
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
                                label={t(`resource_type_${resource.type}`) || 'resource'}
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
                                {t(`visibility_${resource.visibility}`) || 'â€”'}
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
                                  {t(`status_${resource.status}`) || 'â€”'}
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
                                    title={t('marketplace_list_for_sale')}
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
                  {t('projectDetailNoDeliverables')}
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
                      {t('resources')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('projectDetailResourcesDescription')}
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
                ) : Array.isArray(projectInputResources) && projectInputResources.length > 0 ? isXs ? (
                  <Grid container spacing={2}>
                    {sortedProjectInputResources.map((resource: Resource) => (
                      <Grid item xs={12} key={resource.id}>
                        <Card sx={{ mb: 2 }}>
                          <CardContent>
                            <Link
                              to={`/resources/${resource.id}`}
                              style={{ textDecoration: 'none', color: 'inherit' }}
                            >
                              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem', mb: 1 }}>
                                {resource.resourcename || resource.name || resource.title || t('resources_untitled')}
                              </Typography>
                            </Link>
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
                              sx={{ mb: 1 }}
                            />
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('visibility_header')}
                              </Typography>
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
                                  {resource.visibility || 'â€”'}
                                </Typography>
                              )}
                            </Box>
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('status_header')}
                              </Typography>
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
                                  {resource.status || 'â€”'}
                                </Typography>
                              )}
                            </Box>
                            {canEditProject && (
                              <Box sx={{ display: 'flex', gap: 0.5 }}>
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
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ overflowX: 'auto' }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: 'action.hover' }}>
                          <TableCell sx={{ fontWeight: 700 }}>
                            <TableSortLabel active={inputResourcesOrderBy === 'title'} direction={inputResourcesOrderBy === 'title' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('title')}>
                              {t('resources_title')}
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 120 }}>
                            <TableSortLabel active={inputResourcesOrderBy === 'type'} direction={inputResourcesOrderBy === 'type' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('type')}>
                              {t('resources_type')}
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>
                            <TableSortLabel active={inputResourcesOrderBy === 'visibility'} direction={inputResourcesOrderBy === 'visibility' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('visibility')}>
                              {t('visibility_header')}
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }}>
                            <TableSortLabel active={inputResourcesOrderBy === 'status'} direction={inputResourcesOrderBy === 'status' ? inputResourcesOrderDirection : 'asc'} onClick={() => handleInputResourcesSort('status')}>
                              {t('status_header')}
                            </TableSortLabel>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, minWidth: 100 }} align="right">{t('action_header')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {sortedProjectInputResources.map((resource: Resource) => (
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
                                label={t(`resource_type_${resource.type}`) || 'resource'}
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
                                  {resource.visibility || 'â€”'}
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
                                  {resource.status || 'â€”'}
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
                    {t('projectDetailNoResourcesInput')}
                  </Typography>
                )}
              </Box>
            </TabPanel>
            <TabPanel value={tabValue} index={3} loading={false}>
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
                loading={loadingProject}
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
                emptyMessage={t('no_documents_yet')}
              />
              </TabPanel>
              <TabPanel value={tabValue} index={1} loading={loadingActivities}>
               {/* PMP Schedule */}
               <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                 {editingSchedule ? (
                   <ScheduleEditor
                     project={currentProject}
                     activities={activities}
                       onSave={(data) => handleScheduleSave({ schedule: data.schedule as unknown as ProjectSchedule })}
                      onCancel={handleScheduleCancel}
                   />
                 ) : (
                  <>
                    {/* Header */}
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: 1.5,
                      }}
                    >
                      <Box>
                        <Stack direction="row" alignItems="center" spacing={1.25}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 36,
                              height: 36,
                              borderRadius: 2,
                              bgcolor: alpha(theme.palette.primary.main, 0.1),
                            }}
                          >
                            <PendingIcon color="primary" sx={{ fontSize: 21 }} />
                          </Box>
                          <Typography variant="h6" sx={detailEditHeadingSx}>{t('schedulePmp')}</Typography>
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                          {t('pmp_milestones_count', {
                            count: Array.isArray(currentProject?.schedule?.milestones)
                              ? currentProject.schedule.milestones.length
                              : 0,
                          })}
                          {' Â· '}
                          {t('pmp_activities_count', { count: activities.length })}
                        </Typography>
                        {baselineMessage && (
                          <Typography
                            variant="caption"
                            color={baselineMessage.isError ? 'error.main' : 'success.main'}
                            sx={{ display: 'block', mt: 0.5 }}
                          >
                            {baselineMessage.text}
                          </Typography>
                        )}
                      </Box>
                      {canEditProject && (
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<BookmarkBorderIcon />}
                            sx={detailEditTriggerButtonSx}
                            disabled={savingBaseline || activities.length === 0}
                            onClick={handleCaptureBaseline}
                          >
                            {t('pmp_set_baseline')}
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EditRoundedIcon />}
                            sx={detailEditTriggerButtonSx}
                            onClick={() => setEditingSchedule(true)}
                          >
                            {t('edit')}
                          </Button>
                        </Stack>
                      )}
                    </Box>

                    {/* Summary: planned duration, time progress, next milestone, activity health */}
                    <PmpOverview schedule={currentProject?.schedule} activities={activities} />

                    {/* Gantt timeline */}
                    <Timeline
                      title={t('schedule_editor_project_timeline')}
                      items={
                        Array.isArray(activities)
                          ? activities
                              .map((a: Activity, i: number) => {
                                const s =
                                  a.schedule?.plannedStartDate || a.startDate || a.date || a.createdAt;
                                const f =
                                  a.schedule?.plannedFinishDate || a.finishDate || a.endDate || null;
                                const actualF =
                                  a.schedule?.actualFinishDate || a.actual_finish_date || null;
                                const startD = s ? new Date(s) : null;
                                const finishD = f ? new Date(f) : null;
                                if (!startD || isNaN(startD.getTime())) return null;
                                const rawProgress =
                                  typeof a.progress === 'number'
                                    ? a.progress
                                    : a.schedule?.percentComplete;
                                const baseRaw = (a.schedule?.baseline || null) as Record<string, unknown> | null;
                                const baseStartRaw = baseRaw?.plannedStartDate || baseRaw?.startDate || baseRaw?.plannedStart;
                                const baseFinishRaw = baseRaw?.plannedFinishDate || baseRaw?.finishDate || baseRaw?.plannedFinish;
                                const baseStartD = baseStartRaw ? new Date(String(baseStartRaw)) : null;
                                const baseFinishD = baseFinishRaw ? new Date(String(baseFinishRaw)) : null;
                                return {
                                  key: String(a.id || a.title || `act-${i}`),
                                  title: a.title || 'Activity',
                                  start: startD,
                                  finish:
                                    finishD && !isNaN(finishD.getTime()) && finishD.getTime() >= startD.getTime()
                                      ? finishD
                                      : null,
                                  status: a.status,
                                  progress:
                                    typeof rawProgress === 'number' ? rawProgress : undefined,
                                  actualFinish: actualF ? new Date(actualF) : null,
                                  meta: getCoordinatorDisplayName(a) || undefined,
                                  baselineStart:
                                    baseStartD && !isNaN(baseStartD.getTime()) ? baseStartD : null,
                                  baselineFinish:
                                    baseFinishD && !isNaN(baseFinishD.getTime()) ? baseFinishD : null,
                                  dependencies: Array.isArray(a.schedule?.dependencies)
                                    ? a.schedule.dependencies
                                        .filter((d) => d && d.predecessorId)
                                        .map((d) => ({
                                          predecessorId: String(d.predecessorId),
                                          type: d.type ? String(d.type) : 'FS',
                                          lagDays: typeof d.lagDays === 'number' ? d.lagDays : 0,
                                        }))
                                    : undefined,
                                };
                              })
                              .filter((x): x is NonNullable<typeof x> => x !== null)
                          : []
                      }
                      milestones={
                        Array.isArray(currentProject?.schedule?.milestones)
                          ? currentProject.schedule.milestones
                              .filter((m: Record<string, unknown>) => m && typeof m === 'object')
                              .map((m: Record<string, unknown>, i: number) => ({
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
                      dateFormat={useUserStore.getState().settings?.dateFormat}
                      onItemClick={(item) => {
                        if (activities.some((a) => String(a.id) === item.key)) {
                          navigate('/activities/' + item.key);
                        }
                      }}
                      highlightedKey={highlightedActivityId}
                      onItemHover={setHighlightedActivityId}
                      onItemDateChange={
                        canEditProject
                          ? (item, start, finish) => handleActivityDatesChange(item.key, start, finish)
                          : undefined
                      }
                      onLinkCreate={canEditProject ? handleLinkCreate : undefined}
                      onLinkDelete={canEditProject ? handleLinkDelete : undefined}
                    />

                    {/* Project structure (WBS) */}
                    <ProjectWBS
                      project={currentProject}
                      activities={activities}
                      highlightedId={highlightedActivityId}
                      onActivityHover={setHighlightedActivityId}
                    />
                  </>
                )}
               </Box>
              </TabPanel>
              <TabPanel value={tabValue} index={0} loading={loadingActivities}>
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
                        setError(t('project_detail_schedule_not_ready'));
                        return;
                      }
                      setShowAddActivity(true);
                    }}
                  >
                    {t('project_detail_add_activity')}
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
              {Array.isArray(activities) && activities.length > 0 ? isXs ? (
                <Grid container spacing={2}>
                  {(Array.isArray(activities) ? activities : []).map(
                    (activity: Activity, idx: number) => (
                      <Grid item xs={12} key={activity.id || idx}>
                        <Card sx={{ mb: 2 }}>
                          <CardContent>
                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                                {idx + 1}
                              </Typography>
                              <Link
                                to={`/activities/${activity.id}`}
                                style={{ textDecoration: 'none', color: 'inherit' }}
                              >
                                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.3, fontSize: '1rem' }}>
                                  {activity.title || ''}
                                </Typography>
                              </Link>
                            </Box>
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('project_detail_activity_start')}
                              </Typography>
                              <Typography variant="body2">
                                {toDisplayDate(
                                  activity.schedule?.plannedStartDate ||
                                    activity.start_date ||
                                    activity.planned_start_date ||
                                    '',
                                  useUserStore.getState().settings?.dateFormat
                                ) || 'â€”'}
                              </Typography>
                            </Box>
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('project_detail_activity_end')}
                              </Typography>
                              <Typography variant="body2">
                                {toDisplayDate(
                                  activity.schedule?.plannedFinishDate ||
                                    activity.finish_date ||
                                    activity.planned_finish_date ||
                                    '',
                                  useUserStore.getState().settings?.dateFormat
                                ) || 'â€”'}
                              </Typography>
                            </Box>
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block' }}>
                                {t('activity_coordinator')}
                              </Typography>
                              <Typography variant="body2">
                                {getCoordinatorDisplayName(activity)}
                              </Typography>
                            </Box>
                            {canEditProject && (
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDeleteActivity(activity.id)}
                                aria-label={t('delete')}
                              >
                                <DeleteRoundedIcon fontSize="small" />
                              </IconButton>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    )
                  )}
                </Grid>
              ) : (
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>
                          <TableSortLabel active={activitiesOrderBy === 'name'} direction={activitiesOrderBy === 'name' ? activitiesOrderDirection : 'asc'} onClick={() => handleActivitiesSort('name')}>
                            {t('project_detail_activity_name')}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>
                          <TableSortLabel active={activitiesOrderBy === 'start'} direction={activitiesOrderBy === 'start' ? activitiesOrderDirection : 'asc'} onClick={() => handleActivitiesSort('start')}>
                            {t('project_detail_activity_start')}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>
                          <TableSortLabel active={activitiesOrderBy === 'end'} direction={activitiesOrderBy === 'end' ? activitiesOrderDirection : 'asc'} onClick={() => handleActivitiesSort('end')}>
                            {t('project_detail_activity_end')}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>
                          <TableSortLabel active={activitiesOrderBy === 'coordinator'} direction={activitiesOrderBy === 'coordinator' ? activitiesOrderDirection : 'asc'} onClick={() => handleActivitiesSort('coordinator')}>
                            {t('activity_coordinator')}
                          </TableSortLabel>
                        </TableCell>
                        <TableCell>{t('actions')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                       {sortedActivities.map(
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
                                ) || 'â€”'}
                              </TableCell>
                              <TableCell>
                                {toDisplayDate(
                                  activity.schedule?.plannedFinishDate ||
                                    activity.finish_date ||
                                    activity.planned_finish_date ||
                                    '',
                                  useUserStore.getState().settings?.dateFormat
                                ) || 'â€”'}
                              </TableCell>
                              <TableCell> {getCoordinatorDisplayName(activity)} </TableCell>
                              <TableCell>
                                {canEditProject && (
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDeleteActivity(activity.id)}
                                    aria-label={t('delete')}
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
                  {t('project_detail_no_activities')}
                </Typography>
              )}
            </TabPanel>
          <DirectChatDialog
            open={Boolean(chatTarget)}
            onClose={() => setChatTarget(null)}
            targetUserId={chatTarget?.userId || ''}
            targetUserName={chatTarget?.name}
            targetAvatar={chatTarget?.avatar}
          />
          </Card>
  );
};

export default ProjectDetailTabs;
