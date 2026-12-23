import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link as RouterLink, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Container,
  Paper,
  Typography,
  Avatar,
  Button,
  TextField,
  Grid,
  Divider,
  CircularProgress,
  Alert,
  MenuItem,
  Tabs,
  Tab,
  Card,
  CardContent,
  CardActions,
  Chip,
  Link,
  IconButton,
  Menu,
  Switch,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormHelperText,
  Select,
  InputLabel,
} from '@mui/material';
import {
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  LinkedIn as LinkedInIcon,
  Twitter as TwitterIcon,
  Instagram as InstagramIcon,
  Facebook as FacebookIcon,
  YouTube as YouTubeIcon,
  GitHub as GitHubIcon,
  Telegram as TelegramIcon,
  AddRounded as AddRoundedIcon,
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  OpenInNew as ViewIcon,
  Download as DownloadIcon,
  Link as LinkIcon,
  Public as PublicIcon,
} from '@mui/icons-material';
import userService from '../services/user.service';
import projectService from '../../projects/services/project.service';
import activityService from '../../activities/services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { useUserStore } from '../store/user.store';
import { useNetworkStore } from '../../network/store/network.store';
import { UpdateProfileData } from '../types/user.types';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import DateInputL10n from '../../projects/components/DateInputL10n';
import LegalEntityTeamTab from '../components/LegalEntityTeamTab';
import CoverUploadDialog from '../components/CoverUploadDialog';
import ProfileHeader from '../components/ProfileHeader';
import DocumentsTable from '../../../components/common/DocumentsTable';
import SampleTextField from '../../../components/common/SampleTextField';
import PhoneDisplay from '../../../components/common/PhoneDisplay';
import { DocumentRow } from '../../../components/common/DocumentsTable';
import documentService from '../../../features/documents/services/document.service';
import { Document } from '../../../features/documents/types/document.types';
import { toDisplayDate, formatRelativeToNow } from '../../../utils/date';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import authService from '../../auth/services/auth.service';

import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import TaskEditDialog from '../../../components/common/TaskEditDialog';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import ExpandableText from '../../../components/common/ExpandableText';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { apiFetch, normalizeAvatarUrl } from '../../../utils/api';
import type { ResumeData } from '../../../utils/resumePdf';
import planService from '../services/plan.service';
import type { UserProfile, Education, Course, Certification, License } from '../types/user.types';
import type { Project, ProjectTask } from '../../projects/types/project.types';
import type { Activity } from '../../activities/types/activity.types';
import type { Resource } from '../../resources/types/resource.types';

const profileSchema = yup.object().shape({
  firstName: yup.string().optional(),
  lastName: yup.string().optional(),
  companyName: yup.string().optional(),
  phone: yup.string().matches(/^[\d\s\-()]+$/, 'Invalid phone number').optional(),
  email: yup.string().email('Invalid email').optional(),
  username: yup.string().min(2, 'Username must be at least 2 characters').optional(),
  website: yup.string().url('Invalid website URL').optional(),
  linkedIn: yup.string().url('Invalid LinkedIn URL').optional(),
  twitter: yup.string().url('Invalid Twitter URL').optional(),
  instagram: yup.string().url('Invalid Instagram URL').optional(),
  facebook: yup.string().url('Invalid Facebook URL').optional(),
  youtube: yup.string().url('Invalid YouTube URL').optional(),
  github: yup.string().url('Invalid GitHub URL').optional(),
  telegram: yup.string().url('Invalid Telegram URL').optional(),
  links: yup.array().of(
    yup.object().shape({
      id: yup.string().optional(),
      platform: yup.string().optional(),
      url: yup.string().url('Invalid URL').optional(),
    })
  ).optional(),
  socialLinks: yup.array().of(
    yup.object().shape({
      id: yup.string().optional(),
      platform: yup.string().optional(),
      url: yup.string().url('Invalid URL').optional(),
    })
  ).optional(),
  bio: yup.string().max(500, 'Bio must not exceed 500 characters'),
  dateOfBirth: yup.string().optional(),
  address: yup.string().optional(),
  city: yup.string().optional(),
  country: yup.string().optional(),
  postalCode: yup.string().optional(),
  gender: yup.string().oneOf(['male', 'female', 'other', 'prefer_not_to_say'], 'Invalid gender').optional(),
  type: yup.string().oneOf(['individual', 'legal'], 'Invalid type').optional(),
  legalName: yup.string().optional(),
  registrationNumber: yup.string().optional(),
  taxId: yup.string().optional(),
  nationalId: yup.string().optional(),
  organizationId: yup.string().optional(),
  isLegalRepresentative: yup.boolean().optional(),
  legalRepresentativeId: yup.string().optional(),
  displayName: yup.string().optional(),
  avatar: yup.string().optional(),
  avatarThumb: yup.string().optional(),
  avatarUrl: yup.string().url('Invalid avatar URL').optional(),
  workExperiences: yup.array().optional(),
  education: yup.array().optional(),
  courses: yup.array().optional(),
  certifications: yup.array().optional(),
});

const toIsoDate = (displayDate: string) => {
  if (!displayDate) return undefined;
  const raw = String(displayDate).trim();
  const dateOnly = raw.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return dateOnly;
  const parts = raw.split(/[/-]/);
  if (parts.length === 3) {
    const [y, m, d] = parts;
    const normalized = `${y}-${String(m).padStart(2, '0')}-${String(d).slice(0, 2).padStart(2, '0')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return normalized;
  }
  return undefined;
};

const SOCIAL_FIELDS = ['website', 'linkedIn', 'twitter', 'instagram', 'facebook', 'youtube', 'github', 'telegram'] as const;
const SOCIAL_FIELDS_LOWER = new Set(SOCIAL_FIELDS.map(f => f.toLowerCase()));

interface SocialItem {
  id?: string;
  key?: string;
  name?: string;
  platform?: string;
  url?: string;
  value?: string;
}

const normalizeSocials = (socials: SocialItem[] | Record<string, string> | null | undefined): Array<{ id?: string; platform: string; url: string }> => {
  if (!socials) return [];
  if (Array.isArray(socials)) {
    return socials
      .map((item: SocialItem, index: number) => ({
        id: item.id || item.key || String(index),
        platform: item.platform || item.key || item.name || '',
        url: item.url || item.value || '',
      }))
      .filter(link => link.platform && link.url);
  }
  return Object.entries(socials)
    .map(([platform, url]) => ({ id: platform, platform, url: String(url) }))
    .filter(link => link.platform && link.url);
};

const TabPanel = (props: { children?: React.ReactNode; index: number; value: number }) => {
  const { children, value, index } = props;
  return (
    <div role="tabpanel" hidden={value !== index} id={`profile-tabpanel-${index}`} aria-labelledby={`profile-tab-${index}`}>
      <Box sx={{ p: { xs: 2, sm: 3 }, display: value === index ? 'block' : 'none' }}>{children}</Box>
    </div>
  );
};

const UserProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser, isLoading: authLoading, setUser } = useAuth();
  const { profile, setProfile, settings, plan, setPlan } = useUserStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();

  const isOwnProfile = Boolean(!id || (!authLoading && currentUser?.id && id === currentUser.id));
  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';
  const canEditProfile = isOwnProfile || isAdmin;

  const prevAvatarRef = React.useRef<string | undefined>(currentUser?.avatar);
  const prevAvatarThumbRef = React.useRef<string | undefined>(currentUser?.avatarThumb);

  useEffect(() => {
    if (isOwnProfile && profile && currentUser) {
      const newAvatar = profile.avatar;
      const newAvatarThumb = profile.avatarThumb;
      if (newAvatar !== prevAvatarRef.current || newAvatarThumb !== prevAvatarThumbRef.current) {
        const updatedUser = {
          ...currentUser,
          avatar: newAvatar,
          avatarThumb: newAvatarThumb,
        };
        prevAvatarRef.current = newAvatar;
        prevAvatarThumbRef.current = newAvatarThumb;
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
      }
    }
  }, [isOwnProfile, profile, currentUser, setUser]);

  const [editingTab, setEditingTab] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const [tabValue, setTabValue] = useState<number>(() => {
    if (searchParams.get('tab') === 'documents') return 4;
    const stored = sessionStorage.getItem('user-profile-tab');
    if (stored !== null) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return 0;
  });
  const [makingCv, setMakingCv] = useState(false);
  const [showCvDialog, setShowCvDialog] = useState(false);
  const [cvFormat, setCvFormat] = useState<'pdf' | 'word'>('pdf');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+98');
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [userActivities, setUserActivities] = useState<Activity[]>([]);
  const [userLegalMemberships, setUserLegalMemberships] = useState<any[]>([]);
  const [userResources, setUserResources] = useState<Resource[]>([]);
  const [userTasks, setUserTasks] = useState<ProjectTask[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [, setFollowing] = useState<UserProfile[]>([]);
  const [, setFollowers] = useState<UserProfile[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [showAddDocument, setShowAddDocument] = useState(false);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentFileName, setDocumentFileName] = useState('');
  const [documentVisibility, setDocumentVisibility] = useState('public');
  const [savingDocument, setSavingDocument] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<DocumentRow | null>(null);
  const [resourceDialogOpen, setResourceDialogOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [resourceForm, setResourceForm] = useState({ title: '', description: '', type: '', status: '' });
  const [savingResource, setSavingResource] = useState(false);
  const [resourceToDelete, setResourceToDelete] = useState<Resource | null>(null);
  const [resourceDeleteConfirmOpen, setResourceDeleteConfirmOpen] = useState(false);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Project | Activity | null>(null);
  const [taskForm, setTaskForm] = useState<{ title: string; status: string; notes: string; startDate: string; endDate: string; assignees: UserProfile[] }>({ title: '', status: '', notes: '', startDate: '', endDate: '', assignees: [] });
  const [savingTask, setSavingTask] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<Project | Activity | null>(null);
  const [taskDeleteConfirmOpen, setTaskDeleteConfirmOpen] = useState(false);
  const [resourcesOrderBy, setResourcesOrderBy] = useState<string>('title');
  const [resourcesOrderDirection, setResourcesOrderDirection] = useState<'asc' | 'desc'>('asc');
  const tasksOrderBy: string = 'title';
  const tasksOrderDirection: 'asc' | 'desc' = 'asc';
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>('all');
  const [eduSort, setEduSort] = useState<Record<string, { orderBy: string; direction: 'asc' | 'desc' }>>({
    education: { orderBy: 'institution', direction: 'asc' },
    course: { orderBy: 'name', direction: 'asc' },
    certification: { orderBy: 'name', direction: 'asc' },
    license: { orderBy: 'name', direction: 'asc' },
  });
  const handleEduSort = (type: string, property: string) => {
    setEduSort((prev) => {
      const cur = prev[type] || { orderBy: property, direction: 'asc' as const };
      const isAsc = cur.orderBy === property && cur.direction === 'asc';
      return { ...prev, [type]: { orderBy: property, direction: isAsc ? 'desc' : 'asc' } };
    });
  };
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
  const userLookup = useMemo(() => {
    const map = new Map<string, UserProfile>();
    (allUsers || []).forEach((user) => {
      const id = user?.id || user?._id;
      if (id) {
        map.set(String(id), user);
      }
      if (user?.username) {
        map.set(String(user.username), user);
      }
      if (user?.email) {
        map.set(String(user.email), user);
      }
    });
    return map;
  }, [allUsers]);
  const [experienceEditId, setExperienceEditId] = useState<string | null>(null);
  const [experienceEditText, setExperienceEditText] = useState('');
  const [experienceEditStartDate, setExperienceEditStartDate] = useState('');
  const [experienceEditEndDate, setExperienceEditEndDate] = useState('');
  const [experienceSaving, setExperienceSaving] = useState(false);
  const experienceEditTextRef = useRef(experienceEditText);
  experienceEditTextRef.current = experienceEditText;
  const experienceInputRef = useRef<HTMLInputElement>(null);

  const [educationTabValue, setEducationTabValue] = useState(0);
  const [showEducationDialog, setShowEducationDialog] = useState(false);
  const [editingEducationItem, setEditingEducationItem] = useState<Education | Course | Certification | License | null>(null);
  const [editingEducationType, setEditingEducationType] = useState<'education' | 'course' | 'certification' | 'license'>('education');
  const [educationForm, setEducationForm] = useState({
    degree: '',
    fieldOfStudy: '',
    institution: '',
    startDate: '',
    endDate: '',
    current: false,
    description: '',
    name: '',
    completionDate: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
    credentialId: '',
    credentialUrl: '',
    visibility: 'private',
  });
  const [savingEducation, setSavingEducation] = useState(false);
  const [educationDeleteItem, setEducationDeleteItem] = useState<Education | Course | Certification | License | null>(null);
  const [educationDeleteConfirmOpen, setEducationDeleteConfirmOpen] = useState(false);
  const [educationFile, setEducationFile] = useState<File | null>(null);
  const [educationFileName, setEducationFileName] = useState('');
  const [educationFileUrl, setEducationFileUrl] = useState('');
  const [educationVisibilityAnchor, setEducationVisibilityAnchor] = useState<null | HTMLElement>(null);
  const [educationVisibilityItem, setEducationVisibilityItem] = useState<Education | Course | Certification | License | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
    setValue,
    getValues,
    trigger,
    control,
  } = useForm<UpdateProfileData>({
    resolver: yupResolver(profileSchema as any),
    defaultValues: {},
  });

  const { fields: linkFields, append: appendLink, remove: removeLink } = useFieldArray({
    control,
    name: 'links',
  });

  const { fields: socialLinksFields, append: appendSocialLink, remove: removeSocialLink } = useFieldArray({
    control,
    name: 'socialLinks',
  });

  const stableT = useCallback((key: string, options?: Record<string, unknown>) => t(key, options), [t]);

  const serializeSocials = (links: Array<{ id?: string; platform: string; url: string }> | undefined) => {
    if (!links || !Array.isArray(links)) return undefined;
    return links
      .filter(link => link.platform && link.url)
      .map(link => ({
        platform: link.platform,
        url: link.url,
      }));
  };

  const getProfileLinks = () => {
    const socials = profile?.socials;
    const links = profile?.links;
    const source = Array.isArray(socials) ? socials : Array.isArray(links) ? links : [];
    return source.map((item: any, index: number) => ({
      id: item.id || item.key || String(index),
      platform: item.platform || item.key || item.name || '',
      url: item.url || item.value || '',
    }));
  };

  const getFamousFieldValue = (key: string) => {
    const directValue = profile?.[key as keyof UserProfile];
    if (directValue) return directValue;
    const socialsArray = Array.isArray(profile?.socials) ? profile.socials : [];
    const socialItem = socialsArray.find((item) => {
      const platform = (item.platform || item.key || item.name || '').toLowerCase();
      return platform === key.toLowerCase();
    });
    return socialItem?.url || socialItem?.value || '';
  };

  const getCustomLinks = () => {
    return getProfileLinks().filter(link => {
      const platform = (link.platform || '').toLowerCase();
      return link.url && !SOCIAL_FIELDS_LOWER.has(platform);
    });
  };

  const extractCountryCode = (phone?: string): string => {
    if (!phone) return '+98';
    const match = phone.match(/^(\+\d{1,3})/);
    if (match) {
      const code = match[1];
      if (code === '+989') return '+98';
      return code;
    }
    return '+98';
  };

  const getNationalPhoneNumber = (phone?: string): string => {
    if (!phone) return '';
    if (phone.startsWith('+989')) {
      let national = phone.slice(3);
      if (national.startsWith('0')) national = national.slice(1);
      return national;
    }
    const match = phone.match(/^\+\d{1,3}(.+)$/);
    if (match) {
      let national = match[1];
      if (national.startsWith('0')) national = national.slice(1);
      return national;
    }
    if (phone.startsWith('0')) return phone.slice(1);
    return phone;
  };

  const _bilingualSelectFile = useCallback((key: string, fallback?: string) => {
    const activeText = t(key);
    const otherLang = i18n.language?.toLowerCase().startsWith('fa') ? 'en' : 'fa';
    const otherText = i18n.getFixedT(otherLang)(key);
    const active = activeText || fallback || key;
    const other = otherText || fallback || key;
    if (active !== key || other !== key) {
      return `${active} | ${other}`;
    }
    return key;
  }, [t]);

  useEffect(() => {
    if (isOwnProfile) {
      loadOwnProfile();
    } else if (id) {
      loadUserProfile(id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isOwnProfile]);

  useEffect(() => {
    if (profile?.id || (isOwnProfile && profile)) {
      loadUserContent();
      loadDocuments();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, isOwnProfile]);

  useEffect(() => {
    const loadPlan = async () => {
      try {
        const data = await planService.getMyPlan();
        setPlan(data);
      } catch {
        // ignore plan load failure
      }
    };
    if (isOwnProfile && profile?.id) {
      loadPlan();
    }
  }, [isOwnProfile, profile?.id, setPlan]);

  useEffect(() => {
    if (searchParams.get('tab') === 'documents') {
      setTabValue(4);
    }
  }, [searchParams]);
  useEffect(() => {
    sessionStorage.setItem('user-profile-tab', String(tabValue));
  }, [tabValue]);
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const users = await userService.getAllUsers();
        setAllUsers(Array.isArray(users) ? users : []);
      } catch (error) {
        console.error('Failed to fetch users:', error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  const loadOwnProfile = async () => {
    setIsLoading(true);
    try {
      const data = await userService.getProfile();
      const mappedData = data?.type === 'legal' && !data.companyName
        ? { ...data, companyName: data.name }
        : data;
      setProfile(mappedData);
      setPhoneCountryCode(extractCountryCode(mappedData.phone));
      reset({ ...mappedData, gender: mappedData.gender || '', socialLinks: normalizeSocials(mappedData.socials), links: normalizeSocials(mappedData.links).filter((l) => !SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase())) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to load profile');
    } finally {
      setIsLoading(false);
    }
  };

  const loadUserProfile = async (userId: string) => {
    setIsLoading(true);
    try {
      const data = await userService.getUserById(userId);
      const mappedData = data?.type === 'legal' && !data.companyName
        ? { ...data, companyName: data.name }
        : data;
      setProfile(mappedData);
      setPhoneCountryCode(extractCountryCode(mappedData.phone));
      reset({ ...mappedData, gender: mappedData.gender || '', socialLinks: normalizeSocials(mappedData.socials), links: normalizeSocials(mappedData.links).filter((l) => !SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase())) });
      if (mappedData.id) {
        const [followingData, followersData] = await Promise.all([
          userService.getFollowing(mappedData.id),
          userService.getFollowers(mappedData.id)
        ]);
        setFollowing(followingData || []);
        setFollowers(followersData || []);
        try {
          const followStatus = await userService.isFollowing(mappedData.id);
          setIsFollowing(!!followStatus);
        } catch {
          setIsFollowing(false);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to load user profile');
    } finally {
      setIsLoading(false);
    }
  };

  const loadUserContent = async () => {
    setLoadingContent(true);
    try {
      const userId = profile?.id;
      const userEmail = profile?.email;
      const projectsData = await projectService.getProjects();
      const projects = projectsData?.data || projectsData || [];
      const userProjectsFiltered = projects.filter((p: any) => {
        if (p.creator_id === userId) return true;
        if (p.assignments?.some((a: any) => a.targetUserId === userId || a.targetEmail === userEmail)) return true;
        return false;
      });
      setUserProjects(userProjectsFiltered);
      const resourcesData = await resourceService.getResources();
      const resources = resourcesData || [];
      const userResourcesFiltered = resources.filter((r: any) => {
        if (r.assignments?.some((a: any) => a.targetUserId === userId || a.targetEmail === userEmail)) return true;
        if (r.users?.some((u: any) => u.userId === userId || u.email === userEmail)) return true;
        return false;
      });
      setUserResources(userResourcesFiltered);
      const activitiesData = await activityService.getActivities();
      const activities = Array.isArray(activitiesData?.data) ? activitiesData.data : Array.isArray(activitiesData) ? activitiesData : [];
      const userActivitiesFiltered = activities.filter((a: any) => {
        if (a.creator_id === userId) return true;
        if (a.assignments?.some((a2: any) => a2.targetUserId === userId || a2.targetEmail === userEmail)) return true;
        return false;
      });
      setUserActivities(userActivitiesFiltered);
      try {
        if (userId) {
          const membershipsRes = await userService.getUserLegalTeamMemberships(String(userId));
          const memberships = membershipsRes?.data || membershipsRes || [];
          setUserLegalMemberships(Array.isArray(memberships) ? memberships : []);
        } else {
          setUserLegalMemberships([]);
        }
      } catch {
        setUserLegalMemberships([]);
      }
      const projectTasks = projects.flatMap((p: any) =>
        (Array.isArray(p.schedule?.tasks) ? p.schedule.tasks : []).map((t: any) => ({ ...t, project_id: p.id, _taskSource: 'project' as const, _sourceId: String(p.id) }))
      );
      const activityTasks = userActivitiesFiltered.flatMap((a: any) =>
        (Array.isArray(a.schedule?.tasks) ? a.schedule.tasks : []).map((t: any) => ({ ...t, project_id: a.projectID || a.project_id || undefined, _taskSource: 'activity' as const, _sourceId: String(a.id), _activityId: String(a.id) }))
      );
      const allTasks = [...projectTasks, ...activityTasks];
      const userTasksFiltered = allTasks.filter((t: any) => {
        const assignees = Array.isArray(t.assignees) ? t.assignees : [];
        if (assignees.includes(userId) || assignees.includes(userEmail)) return true;
        return false;
      });
      setUserTasks(userTasksFiltered);
      if (userId && !isOwnProfile) {
        try {
          const [followingData, followersData] = await Promise.all([
            userService.getFollowing(userId),
            userService.getFollowers(userId)
          ]);
          setFollowing(followingData || []);
          setFollowers(followersData || []);
        } catch (err) {
          console.error('Failed to load following/followers:', err);
          setFollowing([]);
          setFollowers([]);
        }
      }
    } catch (err) {
      console.error('Failed to load user content:', err);
    } finally {
      setLoadingContent(false);
    }
  };

  const loadDocuments = async () => {
    if (!profile?.id) return;
    setDocumentsLoading(true);
    try {
      const docs = await documentService.getDocuments('user', profile.id);
      setDocuments(Array.isArray(docs) ? docs : []);
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const saveProfile = (data: UpdateProfileData) => {
    if (!isOwnProfile && !profile?.id) {
      throw new Error('User profile ID is required');
    }
    return userService.updateProfile(data, isOwnProfile ? undefined : profile?.id);
  };

  const onSubmit = async (data: UpdateProfileData, _tab: string) => {
    setError('');
    setSuccess(false);
    setIsLoading(true);
    try {
      const payload = { ...data };
      if (payload.phone !== undefined && payload.phone !== null && payload.phone !== '') {
        const digits = String(payload.phone).replace(/[^\d]/g, '');
        payload.phone = `${phoneCountryCode}${digits}`;
      }
      const socialLinks = serializeSocials(payload.socialLinks) || [];
      const customLinks = serializeSocials(payload.links) || [];
      const socials = [...socialLinks, ...customLinks];
      if (socials.length > 0) {
        payload.socials = socials;
      }
      delete payload.links;
      delete payload.socialLinks;
      SOCIAL_FIELDS.forEach((key) => delete (payload as any)[key]);
      const updated = await saveProfile(payload);
      setProfile(updated);
      setSuccess(true);
      setEditingTab(null);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const getPersonalInfoFormValues = useCallback(() => {
    if (!profile) return {};
    const socials = normalizeSocials(profile?.socials);
    const links = normalizeSocials(profile?.links);
    const socialLinks = socials.filter((l) => SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase()));
    const customLinks = links.filter((l) => !SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase()));
    return {
      username: profile.username || '',
      type: profile.type || 'individual',
      firstName: profile.firstName || '',
      lastName: profile.lastName || '',
      companyName: profile.companyName || '',
      legalName: profile?.legalName || '',
      registrationNumber: profile?.registrationNumber || '',
      taxId: profile?.taxId || '',
      nationalId: profile?.nationalId || '',
      dateOfBirth: profile?.dateOfBirth || '',
      gender: profile?.gender,
      displayName: profile?.displayName || '',
      email: profile.email || '',
      phone: getNationalPhoneNumber(profile.phone || ''),
      socialLinks,
      links: customLinks,
    };
  }, [profile, SOCIAL_FIELDS_LOWER, normalizeSocials]);

  const _getLinksFormValues = useCallback(() => {
    if (!profile) return {};
    const socials = normalizeSocials(profile?.socials);
    const links = normalizeSocials(profile?.links);
    const socialLinks = socials.filter((l) => SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase()));
    const customLinks = links.filter((l) => !SOCIAL_FIELDS_LOWER.has(l.platform.toLowerCase()));
    return {
      socialLinks,
      links: customLinks,
    };
  }, [profile, SOCIAL_FIELDS_LOWER, normalizeSocials]);

  const _getLocationFormValues = useCallback(() => {
    if (!profile) return {};
    return {
      address: profile.address || '',
      city: profile.city || '',
      country: profile.country || '',
      postalCode: profile.postalCode || '',
    };
  }, [profile]);

  const handleCancel = (_tab: string) => {
    if (_tab === 'personal') {
      reset(getPersonalInfoFormValues());
    } else {
      reset({});
    }
    setEditingTab(null);
    setError('');
  };

  const submitAbout = async () => {
    const isValid = await trigger('bio');
    if (!isValid) return;
    const currentBio = getValues('bio');
    if (currentBio === profile?.bio) return;
    await onSubmit({ bio: currentBio } as any, 'experience-about');
  };

  const startEditExperience = useCallback((exp: any) => {
    setExperienceEditId(exp.id);
    setExperienceEditText(String(exp.description || ''));
    setExperienceEditStartDate(exp.startDateRaw || '');
    setExperienceEditEndDate(exp.endDateRaw || '');
  }, []);

  const cancelEditExperience = useCallback(() => {
    setExperienceEditId(null);
    setExperienceEditText('');
    setExperienceEditStartDate('');
    setExperienceEditEndDate('');
  }, []);

  const saveExperienceText = useCallback(async (exp: any) => {
    setExperienceSaving(true);
    try {
      const newText = experienceEditTextRef.current.trim();
      const desc = exp.entity?.description;
      const updatedDescription = (typeof desc === 'object' && desc !== null)
        ? { ...desc, experienceNote: newText }
        : (typeof desc === 'string' && desc.trim()
          ? { legacyDescription: desc, experienceNote: newText }
          : { experienceNote: newText });
      const roleStartDate = experienceEditStartDate ? (toIsoDate(experienceEditStartDate) || null) : null;
      const roleEndDate = experienceEditEndDate ? (toIsoDate(experienceEditEndDate) || null) : null;
      if (exp.type === 'project') {
        // Update member role dates/description first (user-owned data)
        const matchingMembers = (profile?.id && Array.isArray(exp.entity?.team))
          ? exp.entity.team.filter((m: any) => String(m?.userId || '') === String(profile.id))
          : [];
        await Promise.all(matchingMembers.map((member: any) => {
          const memberId = member?.id || member?.userId;
          if (!memberId) return Promise.resolve();
          return projectService.updateTeamMember(exp.entity.id, String(memberId), {
            description: newText,
            roleStartDate,
            roleEndDate,
          });
        }));
        // Best-effort: keep legacy project note in sync (may fail if user can't edit project)
        try {
          await projectService.updateProject(exp.entity.id, { description: updatedDescription });
        } catch (projectUpdateErr) {
          console.warn('Could not update project experience note:', projectUpdateErr);
        }
        setUserProjects((prev) => prev.map((p: any) => {
          if (p.id !== exp.entity.id) return p;
          const next = { ...p, description: updatedDescription };
          if (Array.isArray(next.team) && profile?.id) {
            next.team = next.team.map((m: any) => {
              if (String(m?.userId || '') !== String(profile.id)) return m;
              return { ...m, description: newText, roleStartDate, roleEndDate };
            });
          }
          return next;
        }));
      } else {
        const hasMatchingAssignment = Array.isArray(exp.entity?.assignments)
          ? exp.entity.assignments.some((a: any) => String(a?.targetUserId || '') === String(profile?.id || '') || String(a?.targetEmail || '').toLowerCase() === String(profile?.email || '').toLowerCase())
          : false;
        if (hasMatchingAssignment && profile?.id) {
          await activityService.updateAssignment(exp.entity.id, {
            targetUserId: profile.id,
            description: newText,
            roleStartDate,
            roleEndDate,
          });
        }
        // Best-effort: keep legacy activity note in sync (may fail if user can't edit activity)
        try {
          await activityService.updateActivity(exp.entity.id, { description: updatedDescription });
        } catch (activityUpdateErr) {
          console.warn('Could not update activity experience note:', activityUpdateErr);
        }
        setUserActivities((prev) => prev.map((a: any) => {
          if (a.id !== exp.entity.id) return a;
          const next = { ...a, description: updatedDescription };
          if (Array.isArray(next.assignments) && (profile?.id || profile?.email)) {
            next.assignments = next.assignments.map((as: any) => {
              const match = (profile?.id && String(as?.targetUserId || '') === String(profile.id))
                || (profile?.email && String(as?.targetEmail || '').toLowerCase() === String(profile.email).toLowerCase());
              if (!match) return as;
              return { ...as, description: newText, roleStartDate, roleEndDate };
            });
          }
          return next;
        }));
      }
      setExperienceEditId(null);
      setExperienceEditText('');
      setExperienceEditStartDate('');
      setExperienceEditEndDate('');
    } catch (err) {
      console.error('Failed to update experience:', err);
    } finally {
      setExperienceSaving(false);
    }
  }, [experienceEditStartDate, experienceEditEndDate, profile?.id, profile?.email]);

  const handleFollow = async () => {
    if (!profile?.id) return;
    try {
      if (isFollowing) {
        await userService.unfollowUser(profile.id);
        setIsFollowing(false);
      } else {
        await userService.followUser(profile.id);
        setIsFollowing(true);
      }
      if (currentUser?.id) {
        await useNetworkStore.getState().fetchNetworkData(currentUser.id);
      }
      loadUserContent();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Follow action failed:', err);
      setError(message || 'Failed to update follow status');
    }
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleCoverUpload = async (file: File) => {
    if (!profile?.id) return;
    const updated = await userService.uploadCover(file, profile.id);
    setProfile(updated);
  };

  const handleCoverDelete = async () => {
    if (!profile?.id) return;
    await userService.deleteCover(profile.id);
    setProfile({ ...(profile || {}), coverImageUrl: undefined });
  };

  const resetDocumentDialog = () => {
    setShowAddDocument(false);
    setEditingDocumentId(null);
    setDocumentTitle('');
    setDocumentDescription('');
    setDocumentFile(null);
    setDocumentFileName('');
    setDocumentVisibility('public');
  };

  const handleEditDocument = (doc: DocumentRow) => {
    if (!canEditProfile || !doc?.id) return;
    setEditingDocumentId(doc.id);
    setDocumentTitle(doc.name || '');
    setDocumentDescription(doc.description || '');
    setDocumentFileName(doc.fileName || doc.name || '');
    setDocumentFile(null);
    setDocumentVisibility(doc.visibility || 'public');
    setShowAddDocument(true);
  };

  const handleAddDocument = async () => {
    if (!canEditProfile || !profile?.id) return;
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
        resp = await apiFetch(`/api/v1/users/${profile.id}/documents`, {
          method: 'POST',
          body: formData,
        });
      }
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        let err: Record<string, unknown> = {};
        try { err = JSON.parse(text); } catch { /* ignore non-JSON error body */ }
        const backendMessage = (err.message as string | undefined) || text;
        if (resp.status === 401) setError(t('unauthorized'));
        else setError((t('saveFailed')) + (backendMessage ? ': ' + backendMessage : ''));
        console.error('save user document failed:', { status: resp.status, body: text || err });
        return;
      }
      resetDocumentDialog();
      await loadDocuments();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Failed to save document:', err);
      setError(message || 'Failed to save document');
    } finally {
      setSavingDocument(false);
    }
  };

  const handleDeleteDocument = async (doc: DocumentRow) => {
    setDocumentToDelete(doc as any);
    setDeleteConfirmOpen(true);
  };

  const handleDocumentVisibilityChange = async (doc: DocumentRow, newVisibility: string) => {
    if (!canEditProfile || !doc?.id) return;
    try {
      await documentService.updateDocument(doc.id, { visibility: newVisibility });
      await loadDocuments();
    } catch (err) {
      console.error('Failed to update document visibility:', err);
      setError(err instanceof Error ? err.message : 'Failed to update document visibility');
    }
  };

  const handleDeleteDocumentConfirm = async () => {
    if (!documentToDelete || !canEditProfile) return;
    setDeleteLoading(true);
    try {
      await documentService.deleteDocument(documentToDelete.id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentToDelete.id));
    } catch (err) {
      console.error('Failed to delete document:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDocumentToDelete(null);
    }
  };

  const handleEditResource = (resource: any) => {
    if (!isOwnProfile) return;
    setEditingResource(resource);
    setResourceForm({
      title: resource.title || resource.resourcename || resource.name || '',
      description: resource.description || '',
      type: resource.type || '',
      status: resource.status || '',
    });
    setResourceDialogOpen(true);
  };

  const handleSaveResource = async () => {
    if (!editingResource || !isOwnProfile) return;
    setSavingResource(true);
    try {
      const updated = await resourceService.updateResource(editingResource.id, {
        title: resourceForm.title,
        description: resourceForm.description,
        type: resourceForm.type,
        status: resourceForm.status,
      });
      setUserResources((prev) => prev.map((r: any) => r.id === editingResource.id ? { ...r, ...updated } : r));
      setResourceDialogOpen(false);
      setEditingResource(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to update resource');
    } finally {
      setSavingResource(false);
    }
  };

  const handleDeleteResource = (resource: any) => {
    if (!isOwnProfile) return;
    setResourceToDelete(resource);
    setResourceDeleteConfirmOpen(true);
  };

  const handleDeleteResourceConfirm = async () => {
    if (!resourceToDelete) return;
    setSavingResource(true);
    try {
      await resourceService.deleteResource(resourceToDelete.id);
      setUserResources((prev) => prev.filter((r: any) => r.id !== resourceToDelete.id));
      setResourceDeleteConfirmOpen(false);
      setResourceToDelete(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to delete resource');
    } finally {
      setSavingResource(false);
    }
  };

  const handleEditTask = (task: any) => {
    if (!isOwnProfile) return;
    const assignees = Array.isArray(task.assignees) ? task.assignees : [];
    const assigneeUsers = assignees
      .map((aid: any) => (typeof aid === 'object' && aid ? aid as UserProfile : userLookup.get(String(aid))))
      .filter((u: UserProfile | undefined): u is UserProfile => !!u && !!(u as any).id);
    setEditingTask(task);
    setTaskForm({
      title: task.title || task.name || '',
      status: task.status || '',
      notes: task.notes || '',
      startDate: task.startDate || task.start_date || '',
      endDate: task.endDate || task.end_date || task.dueDate || task.due_date || '',
      assignees: assigneeUsers,
    });
    setTaskDialogOpen(true);
  };

  const handleSaveTask = async () => {
    if (!editingTask || !isOwnProfile) return;
    setSavingTask(true);
    try {
      const editingTaskId = String((editingTask as any).id || '');
      const assigneeIds = Array.isArray(taskForm.assignees) ? taskForm.assignees.map((u: any) => u?.id).filter(Boolean) : [];
      const payload: any = {
        name: taskForm.title,
        title: taskForm.title,
        status: taskForm.status || 'pending',
        notes: taskForm.notes || '',
        startDate: taskForm.startDate || null,
        endDate: taskForm.endDate || null,
        assignees: assigneeIds,
      };

      const sourceType = String((editingTask as any)._taskSource || '');
      const sourceId = String((editingTask as any)._sourceId || (editingTask as any)._activityId || '');
      const ownerActivity = sourceType === 'activity'
        ? userActivities.find((a: any) => String(a.id) === sourceId)
        : (!sourceType ? userActivities.find((a: any) => {
            const tasks = Array.isArray(a.schedule?.tasks) ? a.schedule.tasks : [];
            return tasks.some((t: any) => String(t.id) === editingTaskId);
          }) : null);
      const projectId = (editingTask as any).project_id ? String((editingTask as any).project_id) : '';
      const ownerProject = !ownerActivity
        ? (sourceType === 'project'
          ? userProjects.find((p: any) => String(p.id) === (sourceId || projectId))
          : (projectId ? userProjects.find((p: any) => String(p.id) === projectId) : null))
        : null;

      if (ownerProject) {
        await projectService.updateTask(String(ownerProject.id), editingTaskId, payload);
        const schedule = { ...((ownerProject as any).schedule || {}) };
        const tasks = Array.isArray(schedule.tasks)
          ? schedule.tasks.map((t: any) => (String(t.id) === editingTaskId ? { ...t, ...payload } : t))
          : [{ ...(editingTask as any), ...payload }];
        schedule.tasks = tasks;
        setUserProjects((prev) => prev.map((p: any) => String(p.id) === String(ownerProject.id) ? { ...p, schedule } : p));
      } else if (ownerActivity) {
        await activityService.updateTask(String((ownerActivity as any).id), editingTaskId, payload);
        const schedule = { ...((ownerActivity as any).schedule || {}) };
        const tasks = Array.isArray(schedule.tasks)
          ? schedule.tasks.map((t: any) => (String(t.id) === editingTaskId ? { ...t, ...payload } : t))
          : [{ ...(editingTask as any), ...payload }];
        schedule.tasks = tasks;
        setUserActivities((prev) => prev.map((a: any) => String(a.id) === String((ownerActivity as any).id) ? { ...a, schedule } : a));
      } else {
        // Fallback: keep previous behavior if owner cannot be resolved
        const updatedTask = { ...(editingTask as any), ...payload };
        const activity = userActivities.find((a: any) => {
          const tasks = Array.isArray(a.schedule?.tasks) ? a.schedule.tasks : [];
          return tasks.some((t: any) => String(t.id) === editingTaskId);
        });
        if (activity) {
          const schedule = { ...((activity as any).schedule || {}) };
          const tasks = Array.isArray(schedule.tasks) ? schedule.tasks.map((t: any) => String(t.id) === editingTaskId ? updatedTask : t) : [updatedTask];
          schedule.tasks = tasks;
          await activityService.updateActivity((activity as any).id, { schedule });
          setUserActivities((prev) => prev.map((a: any) => String(a.id) === String((activity as any).id) ? { ...a, schedule } : a));
        }
      }

      setUserTasks((prev) => prev.map((t: any) => String(t.id) === editingTaskId ? { ...t, ...payload } : t));
      setTaskDialogOpen(false);
      setEditingTask(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to update task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = (task: any) => {
    if (!isOwnProfile) return;
    setTaskToDelete(task);
    setTaskDeleteConfirmOpen(true);
  };

  const handleDeleteTaskConfirm = async () => {
    if (!taskToDelete) return;
    setSavingTask(true);
    try {
      const taskId = String((taskToDelete as any).id || '');
      const sourceType = String((taskToDelete as any)._taskSource || '');
      const sourceId = String((taskToDelete as any)._sourceId || (taskToDelete as any)._activityId || '');
      const ownerActivity = sourceType === 'activity'
        ? userActivities.find((a: any) => String(a.id) === sourceId)
        : (!sourceType ? userActivities.find((a: any) => {
            const tasks = Array.isArray(a.schedule?.tasks) ? a.schedule.tasks : [];
            return tasks.some((t: any) => String(t.id) === taskId);
          }) : null);
      const projectId = (taskToDelete as any).project_id ? String((taskToDelete as any).project_id) : '';
      const ownerProject = !ownerActivity
        ? (sourceType === 'project'
          ? userProjects.find((p: any) => String(p.id) === (sourceId || projectId))
          : (projectId ? userProjects.find((p: any) => String(p.id) === projectId) : null))
        : null;

      if (ownerProject) {
        await projectService.deleteTask(String(ownerProject.id), taskId);
        const schedule = { ...((ownerProject as any).schedule || {}) };
        schedule.tasks = Array.isArray(schedule.tasks) ? schedule.tasks.filter((t: any) => String(t.id) !== taskId) : [];
        setUserProjects((prev) => prev.map((p: any) => String(p.id) === String(ownerProject.id) ? { ...p, schedule } : p));
      } else if (ownerActivity) {
        await activityService.deleteTask(String((ownerActivity as any).id), taskId);
        const schedule = { ...((ownerActivity as any).schedule || {}) };
        schedule.tasks = Array.isArray(schedule.tasks) ? schedule.tasks.filter((t: any) => String(t.id) !== taskId) : [];
        setUserActivities((prev) => prev.map((a: any) => String(a.id) === String((ownerActivity as any).id) ? { ...a, schedule } : a));
      } else {
        // Fallback: previous schedule-patch behavior
        const activity = userActivities.find((a: any) => {
          const tasks = Array.isArray(a.schedule?.tasks) ? a.schedule.tasks : [];
          return tasks.some((t: any) => String(t.id) === taskId);
        });
        if (activity) {
          const schedule = { ...((activity as any).schedule || {}) };
          schedule.tasks = Array.isArray(schedule.tasks) ? schedule.tasks.filter((t: any) => String(t.id) !== taskId) : [];
          await activityService.updateActivity((activity as any).id, { schedule });
          setUserActivities((prev) => prev.map((a: any) => String(a.id) === String((activity as any).id) ? { ...a, schedule } : a));
        }
      }

      setUserTasks((prev) => prev.filter((t: any) => String(t.id) !== taskId));
      setTaskDeleteConfirmOpen(false);
      setTaskToDelete(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to delete task');
    } finally {
      setSavingTask(false);
    }
  };

  const canDisplayExperienceRole = (assignment: any, entity: any): boolean => {
    const role = assignment?.displayRole || assignment?.role;
    if (!role) return false;
    if (String(role).toLowerCase() === 'creator') return false;
    if (isOwnProfile || isAdmin) return true;

    const masking = String(assignment?.assignment?.masking || assignment?.masking || 'private').toLowerCase();
    if (masking === 'public' || masking === 'visible') return true;
    if (masking === 'rejected') return false;

    const viewerId = String(currentUser?.id || '');
    const viewerEmail = String(currentUser?.email || '').toLowerCase();
    if (!viewerId && !viewerEmail) return false;

    const isOwner = String(entity?.creator_id || entity?.creatorId || entity?.coordinator_id || '') === viewerId ||
      (Array.isArray(entity?.team) && entity.team.some((member: any) =>
        String(member?.userId || '') === viewerId && String(member?.role || member?.displayRole || '').toLowerCase() === 'project owner'
      ));
    const acl = entity?.acl || {};
    const hasAcl = ['view', 'edit', 'delete'].some((permission) =>
      Array.isArray(acl[permission]) && acl[permission].some((entry: string) => {
        const normalized = String(entry).toLowerCase();
        return normalized === viewerId.toLowerCase() || normalized === viewerEmail;
      })
    );

    return isOwner || hasAcl;
  };

  const experiences = useMemo(() => {
    const items: any[] = [];
    userProjects.forEach((project: any) => {
      const userTeamMember = (project.team || []).find(
        (m: any) => m.userId === profile?.id
      );
      const userRole = canDisplayExperienceRole(userTeamMember, project)
        ? userTeamMember?.displayRole || userTeamMember?.role || ''
        : '';
      const visibleRole = userTeamMember
        ? userRole
        : '';
      if (!visibleRole) return;
      const memberDescription = typeof (userTeamMember as any)?.description === 'string' ? (userTeamMember as any).description.trim() : '';
      const description = memberDescription || (() => {
        if (typeof project.description === 'object' && project.description !== null) {
          return project.description.experienceNote || '';
        }
        return '';
      })();
      const memberStart = (userTeamMember as any)?.roleStartDate || '';
      const memberEnd = (userTeamMember as any)?.roleEndDate || '';
      const start = memberStart || project.actual_start_date || project.schedule?.actualStartDate || project.schedule?.plannedStartDate || project.createdAt;
      const end = memberEnd || project.actual_finish_date || project.schedule?.actualFinishDate || project.schedule?.plannedFinishDate || project.updatedAt;
      items.push({
        id: `project-${project.id}`,
        type: 'project',
        title: project.projectname || project.name,
        userRole: visibleRole,
        startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
        endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
        startDateRaw: start || '',
        endDateRaw: end || '',
        description,
        status: project.status,
        entity: project,
        sortDate: start || project.createdAt || project.updatedAt || '',
      });
    });
    userActivities.forEach((activity: any) => {
      const activityAssignment = activity.assignments?.find(
        (a: any) => a.targetUserId === profile?.id || a.targetEmail === profile?.email
      );
      const userRole = activityAssignment
        ? canDisplayExperienceRole(activityAssignment, activity)
          ? activityAssignment.displayRole || activityAssignment.role || ''
          : ''
        : '';
      if (!userRole) return;
      const assignmentDescription = typeof (activityAssignment as any)?.description === 'string' ? (activityAssignment as any).description.trim() : '';
      const description = assignmentDescription || ((typeof activity.description === 'object' && activity.description !== null)
        ? (activity.description.experienceNote || '')
        : '');
      const assignmentStart = (activityAssignment as any)?.roleStartDate || '';
      const assignmentEnd = (activityAssignment as any)?.roleEndDate || '';
      const start = assignmentStart || activity.actual_start_date || activity.schedule?.actualStartDate || activity.schedule?.plannedStartDate || activity.start_date || activity.createdAt;
      const end = assignmentEnd || activity.actual_finish_date || activity.schedule?.actualFinishDate || activity.schedule?.plannedFinishDate || activity.finish_date || activity.end_date || activity.dueDate || activity.updatedAt;
      items.push({
        id: `activity-${activity.id}`,
        type: 'activity',
        title: activity.title || activity.name || '',
        userRole,
        startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
        endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
        startDateRaw: start || '',
        endDateRaw: end || '',
        description,
        status: activity.status,
        entity: activity,
        sortDate: start || end || activity.createdAt || '',
      });
    });
    (userLegalMemberships || []).forEach((m: any) => {
      if (!m) return;
      const visibleRole = m.role || '';
      if (!visibleRole) return;
      if (String(visibleRole).toLowerCase() === 'creator') return;
      const description = typeof m.description === 'string' ? m.description : '';
      const start = m.roleStartDate || m.createdAt || '';
      const end = m.roleEndDate || '';
      items.push({
        id: `legal-${m.id || m.organizationId}`,
        type: 'legal',
        title: m.organizationName || m.organization_name || t('legal_team_tab_title') || 'Organization',
        userRole: visibleRole,
        startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
        endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
        startDateRaw: start || '',
        endDateRaw: end || '',
        description,
        status: '',
        entity: m,
        sortDate: start || m.createdAt || '',
      });
    });
    items.sort((a, b) => {
      const da = new Date(a.sortDate || 0).getTime();
      const db = new Date(b.sortDate || 0).getTime();
      return db - da;
    });
    return items;
  }, [userProjects, userActivities, userLegalMemberships, profile?.id, profile?.email, settings?.dateFormat, isOwnProfile, isAdmin, currentUser?.id, currentUser?.email, canDisplayExperienceRole, t]);

  const groupedExperiences = useMemo(() => {
    const groups: any[] = [];
    const activitiesByProject = new Map<string, any[]>();

    userActivities.forEach((activity: any) => {
      const projectId = activity.projectID || activity.project_id;
      if (projectId) {
        if (!activitiesByProject.has(projectId)) {
          activitiesByProject.set(projectId, []);
        }
        activitiesByProject.get(projectId)!.push(activity);
      }
    });

    const processedProjectIds = new Set<string>();

    userProjects.forEach((project: any) => {
      const userTeamMember = (project.team || []).find(
        (m: any) => m.userId === profile?.id
      );
      const userRole = canDisplayExperienceRole(userTeamMember, project)
        ? userTeamMember?.displayRole || userTeamMember?.role || ''
        : '';
      const projectRole = userTeamMember
        ? userRole
        : '';
      const hasProjectRole = !!projectRole;
      const projectActivities = activitiesByProject.get(project.id) || [];
      const userProjectActivities = projectActivities.filter((a: any) => {
        const assignment = a.assignments?.find(
          (a2: any) => a2.targetUserId === profile?.id || a2.targetEmail === profile?.email
        );
        return assignment
          ? canDisplayExperienceRole(assignment, a)
          : false;
      });

      if (hasProjectRole || userProjectActivities.length > 0) {
        groups.push({
          type: 'project',
          project,
          projectRole,
          activities: userProjectActivities,
        });
        processedProjectIds.add(project.id);
      }
    });

    activitiesByProject.forEach((activities: any[], projectId: string) => {
      if (processedProjectIds.has(projectId)) return;
      const project = userProjects.find((p: any) => p.id === projectId);
      if (!project) return;

      const userProjectActivities = activities.filter((a: any) => {
        const assignment = a.assignments?.find(
          (a2: any) => a2.targetUserId === profile?.id || a2.targetEmail === profile?.email
        );
        return assignment
          ? canDisplayExperienceRole(assignment, a)
          : false;
      });

      if (userProjectActivities.length > 0) {
        groups.push({
          type: 'project',
          project,
          projectRole: '',
          activities: userProjectActivities,
        });
      }
    });

    const standaloneActivities = userActivities.filter((a: any) => !a.projectID && !a.project_id);
    standaloneActivities.forEach((activity: any) => {
      const activityAssignment = activity.assignments?.find(
        (a: any) => a.targetUserId === profile?.id || a.targetEmail === profile?.email
      );
      const userRole = activityAssignment
        ? canDisplayExperienceRole(activityAssignment, activity)
          ? activityAssignment.displayRole || activityAssignment.role || ''
          : ''
        : '';
      if (userRole) {
        groups.push({
          type: 'standalone-activity',
          activity,
          userRole,
        });
      }
    });

    return groups;
  }, [userProjects, userActivities, profile?.id, profile?.email, isOwnProfile, isAdmin, currentUser?.id, currentUser?.email, canDisplayExperienceRole]);

  const handleMakeCv = useCallback(() => {
    if (!profile) return;
    setShowCvDialog(true);
  }, [profile]);

  const handleGenerateCv = useCallback(async () => {
    if (!profile) return;
    setMakingCv(true);
    setShowCvDialog(false);
    try {
      const data: ResumeData = {
        profile,
        experiences,
        dateFormat: settings?.dateFormat,
      };
      if (cvFormat === 'word') {
        const { generateResumeWord } = await import('../../../utils/resumeWord');
        await generateResumeWord(data);
      } else {
        const { generateResumePdf } = await import('../../../utils/resumePdf');
        await generateResumePdf(data);
      }
    } catch (err) {
      console.error('Failed to generate CV:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate CV');
    } finally {
      setMakingCv(false);
    }
  }, [profile, experiences, cvFormat, settings]);

  const renderPersonalInfoTab = () => {
    const isEditing = canEditProfile && editingTab === 'personal';
    const isLoadingThis = isLoading && editingTab === 'personal';
    const privacy = profile?.privacy || {
      showEmail: true,
      showPhone: true,
      showLocation: false,
      showOnlineStatus: true,
    };
    const showEmail = isEditing || privacy.showEmail;
    const showPhone = isEditing || privacy.showPhone;

    const famousFields = [
      { key: 'website', label: t('profile_website') || 'Website' },
      { key: 'linkedIn', label: t('profile_linkedin') || 'LinkedIn' },
      { key: 'twitter', label: t('profile_twitter') || 'Twitter' },
      { key: 'instagram', label: t('profile_instagram') || 'Instagram' },
      { key: 'facebook', label: t('profile_facebook') || 'Facebook' },
      { key: 'youtube', label: t('profile_youtube') || 'YouTube' },
      { key: 'github', label: t('profile_github') || 'GitHub' },
      { key: 'telegram', label: t('profile_telegram') || 'Telegram' },
    ];

    if (isEditing) {
      return (
        <Box component="form" onSubmit={handleSubmit((data) => onSubmit(data, 'personal'))}>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              {t('profile_personal_info') || 'Personal Information'}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_username') || 'Username'}
                  InputLabelProps={{ shrink: true }}
                  {...register('username')}
                  error={!!errors.username}
                  helperText={errors.username?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_type') || 'Type'}
                  InputLabelProps={{ shrink: true }}
                  select
                  value={watch('type') || ''}
                  onChange={(e) => setValue('type', e.target.value as 'individual' | 'legal')}
                >
                  <MenuItem value="individual">{t('profile_type_individual') || 'Individual'}</MenuItem>
                  <MenuItem value="legal">{t('profile_type_legal') || 'Legal'}</MenuItem>
                </TextField>
              </Grid>
              {watch('type') === 'legal' ? (
                <>
                  <Grid item xs={12}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_company_name') || 'Company Name'}
                      InputLabelProps={{ shrink: true }}
                      {...register('companyName')}
                      error={!!errors.companyName}
                      helperText={errors.companyName?.message}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_legal_name') || 'Legal Name'}
                      InputLabelProps={{ shrink: true }}
                      {...register('legalName')}
                      error={!!errors.legalName}
                      helperText={errors.legalName?.message}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_registration_number') || 'Registration Number'}
                      InputLabelProps={{ shrink: true }}
                      {...register('registrationNumber')}
                      error={!!errors.registrationNumber}
                      helperText={errors.registrationNumber?.message}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_tax_id') || 'Tax ID'}
                      InputLabelProps={{ shrink: true }}
                      {...register('taxId')}
                      error={!!errors.taxId}
                      helperText={errors.taxId?.message}
                    />
                  </Grid>
                </>
              ) : (
                <>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_first_name') || 'First Name'}
                      InputLabelProps={{ shrink: true }}
                      {...register('firstName')}
                      error={!!errors.firstName}
                      helperText={errors.firstName?.message}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_last_name') || 'Last Name'}
                      InputLabelProps={{ shrink: true }}
                      {...register('lastName')}
                      error={!!errors.lastName}
                      helperText={errors.lastName?.message}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_national_id') || 'National ID'}
                      InputLabelProps={{ shrink: true }}
                      {...register('nationalId')}
                      error={!!errors.nationalId}
                      helperText={errors.nationalId?.message}
                    />
                  </Grid>
                </>
              )}
              <Grid item xs={12} sm={6}>
                <DateInputL10n
                  label={t('profile_date_of_birth') || 'Date of Birth'}
                  value={watch('dateOfBirth') || ''}
                  onChange={(val) => setValue('dateOfBirth', val || undefined)}
                  showTopLabel={false}
                  sx={{ width: '100%' }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_gender') || 'Gender'}
                  InputLabelProps={{ shrink: true }}
                  select
                  value={watch('gender') || ''}
                  onChange={(e) => setValue('gender', e.target.value as 'prefer_not_to_say' | 'male' | 'female' | 'other')}
                >
                  <MenuItem value="prefer_not_to_say">{t('profile_gender_prefer_not_to_say') || 'Prefer not to say'}</MenuItem>
                  <MenuItem value="male">{t('profile_gender_male') || 'Male'}</MenuItem>
                  <MenuItem value="female">{t('profile_gender_female') || 'Female'}</MenuItem>
                  <MenuItem value="other">{t('profile_gender_other') || 'Other'}</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_display_name') || 'Display Name'}
                  InputLabelProps={{ shrink: true }}
                  {...register('displayName')}
                  error={!!errors.displayName}
                  helperText={errors.displayName?.message}
                />
              </Grid>
            </Grid>

          </Paper>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              {t('profile_contact_info') || 'Contact Information'}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_email') || 'Email'}
                  InputLabelProps={{ shrink: true }}
                  {...register('email')}
                  error={!!errors.email}
                  helperText={errors.email?.message || t('profile_email_editable') || 'Email can be changed'}
                />
              </Grid>
<Grid item xs={12} sm={12} md={6}>
                <Box sx={{ display: 'flex', gap: { xs: 0.5, sm: 1 }, flexDirection: { xs: 'column', sm: 'row' } }}>
                  <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 120 }, width: { xs: '100%', sm: 'auto' }, flex: '0 0 auto' }}>
                     <InputLabel id="profile-country-code-label">{t('country_code')}</InputLabel>
                    <Select
                      labelId="profile-country-code-label"
                      id="profile-country-code"
                      value={phoneCountryCode}
                       label={t('country_code')}
                      onChange={(e) => setPhoneCountryCode(e.target.value)}
                    >
                      <MenuItem value="+98">+98 (IR)</MenuItem>
                      <MenuItem value="+1">+1 (US)</MenuItem>
                      <MenuItem value="+44">+44 (UK)</MenuItem>
                      <MenuItem value="+90">+90 (TR)</MenuItem>
                      <MenuItem value="+964">+964 (IQ)</MenuItem>
                      <MenuItem value="+93">+93 (AF)</MenuItem>
                      <MenuItem value="+355">+355 (AL)</MenuItem>
                      <MenuItem value="+213">+213 (DZ)</MenuItem>
                      <MenuItem value="+684">+684 (AS)</MenuItem>
                      <MenuItem value="+376">+376 (AD)</MenuItem>
                      <MenuItem value="+244">+244 (AO)</MenuItem>
                      <MenuItem value="+1264">+1264 (AI)</MenuItem>
                      <MenuItem value="+672">+672 (AQ)</MenuItem>
                      <MenuItem value="+54">+54 (AR)</MenuItem>
                      <MenuItem value="+374">+374 (AM)</MenuItem>
                      <MenuItem value="+297">+297 (AW)</MenuItem>
                      <MenuItem value="+61">+61 (AU)</MenuItem>
                      <MenuItem value="+43">+43 (AT)</MenuItem>
                      <MenuItem value="+994">+994 (AZ)</MenuItem>
                      <MenuItem value="+1242">+1242 (BS)</MenuItem>
                      <MenuItem value="+973">+973 (BH)</MenuItem>
                      <MenuItem value="+880">+880 (BD)</MenuItem>
                      <MenuItem value="+1246">+1246 (BB)</MenuItem>
                      <MenuItem value="+375">+375 (BY)</MenuItem>
                      <MenuItem value="+32">+32 (BE)</MenuItem>
                      <MenuItem value="+501">+501 (BZ)</MenuItem>
                      <MenuItem value="+229">+229 (BJ)</MenuItem>
                      <MenuItem value="+1441">+1441 (BM)</MenuItem>
                      <MenuItem value="+975">+975 (BT)</MenuItem>
                      <MenuItem value="+591">+591 (BO)</MenuItem>
                      <MenuItem value="+387">+387 (BA)</MenuItem>
                      <MenuItem value="+267">+267 (BW)</MenuItem>
                      <MenuItem value="+55">+55 (BR)</MenuItem>
                      <MenuItem value="+246">+246 (IO)</MenuItem>
                      <MenuItem value="+673">+673 (BN)</MenuItem>
                      <MenuItem value="+359">+359 (BG)</MenuItem>
                      <MenuItem value="+226">+226 (BF)</MenuItem>
                      <MenuItem value="+257">+257 (BI)</MenuItem>
                      <MenuItem value="+855">+855 (KH)</MenuItem>
                      <MenuItem value="+237">+237 (CM)</MenuItem>
                      <MenuItem value="+238">+238 (CV)</MenuItem>
                      <MenuItem value="+1345">+1345 (KY)</MenuItem>
                      <MenuItem value="+236">+236 (CF)</MenuItem>
                      <MenuItem value="+235">+235 (TD)</MenuItem>
                      <MenuItem value="+56">+56 (CL)</MenuItem>
                      <MenuItem value="+86">+86 (CN)</MenuItem>
                      <MenuItem value="+57">+57 (CO)</MenuItem>
                      <MenuItem value="+269">+269 (KM)</MenuItem>
                      <MenuItem value="+242">+242 (CG)</MenuItem>
                      <MenuItem value="+243">+243 (CD)</MenuItem>
                      <MenuItem value="+682">+682 (CK)</MenuItem>
                      <MenuItem value="+506">+506 (CR)</MenuItem>
                      <MenuItem value="+385">+385 (HR)</MenuItem>
                      <MenuItem value="+53">+53 (CU)</MenuItem>
                      <MenuItem value="+357">+357 (CY)</MenuItem>
                      <MenuItem value="+420">+420 (CZ)</MenuItem>
                      <MenuItem value="+45">+45 (DK)</MenuItem>
                      <MenuItem value="+253">+253 (DJ)</MenuItem>
                      <MenuItem value="+1767">+1767 (DM)</MenuItem>
                      <MenuItem value="+1809">+1809 (DO)</MenuItem>
                      <MenuItem value="+593">+593 (EC)</MenuItem>
                      <MenuItem value="+20">+20 (EG)</MenuItem>
                      <MenuItem value="+503">+503 (SV)</MenuItem>
                      <MenuItem value="+240">+240 (GQ)</MenuItem>
                      <MenuItem value="+291">+291 (ER)</MenuItem>
                      <MenuItem value="+372">+372 (EE)</MenuItem>
                      <MenuItem value="+251">+251 (ET)</MenuItem>
                      <MenuItem value="+500">+500 (FK)</MenuItem>
                      <MenuItem value="+298">+298 (FO)</MenuItem>
                      <MenuItem value="+679">+679 (FJ)</MenuItem>
                      <MenuItem value="+358">+358 (FI)</MenuItem>
                      <MenuItem value="+33">+33 (FR)</MenuItem>
                      <MenuItem value="+594">+594 (GF)</MenuItem>
                      <MenuItem value="+689">+689 (PF)</MenuItem>
                      <MenuItem value="+262">+262 (RE)</MenuItem>
                      <MenuItem value="+241">+241 (GA)</MenuItem>
                      <MenuItem value="+220">+220 (GM)</MenuItem>
                      <MenuItem value="+995">+995 (GE)</MenuItem>
                      <MenuItem value="+49">+49 (DE)</MenuItem>
                      <MenuItem value="+233">+233 (GH)</MenuItem>
                      <MenuItem value="+350">+350 (GI)</MenuItem>
                      <MenuItem value="+30">+30 (GR)</MenuItem>
                      <MenuItem value="+299">+299 (GL)</MenuItem>
                      <MenuItem value="+1473">+1473 (GD)</MenuItem>
                      <MenuItem value="+590">+590 (GP)</MenuItem>
                      <MenuItem value="+1671">+1671 (GU)</MenuItem>
                      <MenuItem value="+502">+502 (GT)</MenuItem>
                      <MenuItem value="+224">+224 (GN)</MenuItem>
                      <MenuItem value="+245">+245 (GW)</MenuItem>
                      <MenuItem value="+592">+592 (GY)</MenuItem>
                      <MenuItem value="+509">+509 (HT)</MenuItem>
                      <MenuItem value="+504">+504 (HN)</MenuItem>
                      <MenuItem value="+852">+852 (HK)</MenuItem>
                      <MenuItem value="+36">+36 (HU)</MenuItem>
                      <MenuItem value="+354">+354 (IS)</MenuItem>
                      <MenuItem value="+91">+91 (IN)</MenuItem>
                      <MenuItem value="+62">+62 (ID)</MenuItem>
                      <MenuItem value="+98">+98 (IR)</MenuItem>
                      <MenuItem value="+964">+964 (IQ)</MenuItem>
                      <MenuItem value="+353">+353 (IE)</MenuItem>
                      <MenuItem value="+972">+972 (IL)</MenuItem>
                      <MenuItem value="+39">+39 (IT)</MenuItem>
                      <MenuItem value="+1876">+1876 (JM)</MenuItem>
                      <MenuItem value="+81">+81 (JP)</MenuItem>
                      <MenuItem value="+962">+962 (JO)</MenuItem>
                      <MenuItem value="+7">+7 (KZ)</MenuItem>
                      <MenuItem value="+254">+254 (KE)</MenuItem>
                      <MenuItem value="+686">+686 (KI)</MenuItem>
                      <MenuItem value="+965">+965 (KW)</MenuItem>
                      <MenuItem value="+996">+996 (KG)</MenuItem>
                      <MenuItem value="+856">+856 (LA)</MenuItem>
                      <MenuItem value="+371">+371 (LV)</MenuItem>
                      <MenuItem value="+961">+961 (LB)</MenuItem>
                      <MenuItem value="+266">+266 (LS)</MenuItem>
                      <MenuItem value="+231">+231 (LR)</MenuItem>
                      <MenuItem value="+218">+218 (LY)</MenuItem>
                      <MenuItem value="+423">+423 (LI)</MenuItem>
                      <MenuItem value="+370">+370 (LT)</MenuItem>
                      <MenuItem value="+352">+352 (LU)</MenuItem>
                      <MenuItem value="+261">+261 (MG)</MenuItem>
                      <MenuItem value="+265">+265 (MW)</MenuItem>
                      <MenuItem value="+60">+60 (MY)</MenuItem>
                      <MenuItem value="+960">+960 (MV)</MenuItem>
                      <MenuItem value="+223">+223 (ML)</MenuItem>
                      <MenuItem value="+356">+356 (MT)</MenuItem>
                      <MenuItem value="+692">+692 (MH)</MenuItem>
                      <MenuItem value="+596">+596 (MQ)</MenuItem>
                      <MenuItem value="+222">+222 (MR)</MenuItem>
                      <MenuItem value="+230">+230 (MU)</MenuItem>
                      <MenuItem value="+262">+262 (YT)</MenuItem>
                      <MenuItem value="+52">+52 (MX)</MenuItem>
                      <MenuItem value="+377">+377 (MC)</MenuItem>
                      <MenuItem value="+976">+976 (MN)</MenuItem>
                      <MenuItem value="+382">+382 (ME)</MenuItem>
                      <MenuItem value="+1664">+1664 (MS)</MenuItem>
                      <MenuItem value="+212">+212 (MA)</MenuItem>
                      <MenuItem value="+258">+258 (MZ)</MenuItem>
                      <MenuItem value="+95">+95 (MM)</MenuItem>
                      <MenuItem value="+264">+264 (NA)</MenuItem>
                      <MenuItem value="+674">+674 (NR)</MenuItem>
                      <MenuItem value="+977">+977 (NP)</MenuItem>
                      <MenuItem value="+31">+31 (NL)</MenuItem>
                      <MenuItem value="+687">+687 (NC)</MenuItem>
                      <MenuItem value="+64">+64 (NZ)</MenuItem>
                      <MenuItem value="+505">+505 (NI)</MenuItem>
                      <MenuItem value="+227">+227 (NE)</MenuItem>
                      <MenuItem value="+234">+234 (NG)</MenuItem>
                      <MenuItem value="+683">+683 (NU)</MenuItem>
                      <MenuItem value="+850">+850 (KP)</MenuItem>
                      <MenuItem value="+389">+389 (MK)</MenuItem>
                      <MenuItem value="+1670">+1670 (MP)</MenuItem>
                      <MenuItem value="+47">+47 (NO)</MenuItem>
                      <MenuItem value="+968">+968 (OM)</MenuItem>
                      <MenuItem value="+92">+92 (PK)</MenuItem>
                      <MenuItem value="+680">+680 (PW)</MenuItem>
                      <MenuItem value="+970">+970 (PS)</MenuItem>
                      <MenuItem value="+507">+507 (PA)</MenuItem>
                      <MenuItem value="+675">+675 (PG)</MenuItem>
                      <MenuItem value="+595">+595 (PY)</MenuItem>
                      <MenuItem value="+51">+51 (PE)</MenuItem>
                      <MenuItem value="+63">+63 (PH)</MenuItem>
                      <MenuItem value="+48">+48 (PL)</MenuItem>
                      <MenuItem value="+351">+351 (PT)</MenuItem>
                      <MenuItem value="+1787">+1787 (PR)</MenuItem>
                      <MenuItem value="+974">+974 (QA)</MenuItem>
                      <MenuItem value="+40">+40 (RO)</MenuItem>
                      <MenuItem value="+7">+7 (RU)</MenuItem>
                      <MenuItem value="+250">+250 (RW)</MenuItem>
                      <MenuItem value="+290">+290 (SH)</MenuItem>
                      <MenuItem value="+1869">+1869 (KN)</MenuItem>
                      <MenuItem value="+1758">+1758 (LC)</MenuItem>
                      <MenuItem value="+590">+590 (BL)</MenuItem>
                      <MenuItem value="+590">+590 (MF)</MenuItem>
                      <MenuItem value="+508">+508 (PM)</MenuItem>
                      <MenuItem value="+1784">+1784 (VC)</MenuItem>
                      <MenuItem value="+685">+685 (WS)</MenuItem>
                      <MenuItem value="+378">+378 (SM)</MenuItem>
                      <MenuItem value="+239">+239 (ST)</MenuItem>
                      <MenuItem value="+966">+966 (SA)</MenuItem>
                      <MenuItem value="+221">+221 (SN)</MenuItem>
                      <MenuItem value="+381">+381 (RS)</MenuItem>
                      <MenuItem value="+248">+248 (SC)</MenuItem>
                      <MenuItem value="+232">+232 (SL)</MenuItem>
                      <MenuItem value="+65">+65 (SG)</MenuItem>
                      <MenuItem value="+421">+421 (SK)</MenuItem>
                      <MenuItem value="+386">+386 (SI)</MenuItem>
                      <MenuItem value="+677">+677 (SB)</MenuItem>
                      <MenuItem value="+252">+252 (SO)</MenuItem>
                      <MenuItem value="+27">+27 (ZA)</MenuItem>
                      <MenuItem value="+82">+82 (KR)</MenuItem>
                      <MenuItem value="+211">+211 (SS)</MenuItem>
                      <MenuItem value="+34">+34 (ES)</MenuItem>
                      <MenuItem value="+94">+94 (LK)</MenuItem>
                      <MenuItem value="+249">+249 (SD)</MenuItem>
                      <MenuItem value="+597">+597 (SR)</MenuItem>
                      <MenuItem value="+268">+268 (SZ)</MenuItem>
                      <MenuItem value="+46">+46 (SE)</MenuItem>
                      <MenuItem value="+41">+41 (CH)</MenuItem>
                      <MenuItem value="+963">+963 (SY)</MenuItem>
                      <MenuItem value="+886">+886 (TW)</MenuItem>
                      <MenuItem value="+992">+992 (TJ)</MenuItem>
                      <MenuItem value="+255">+255 (TZ)</MenuItem>
                      <MenuItem value="+66">+66 (TH)</MenuItem>
                      <MenuItem value="+228">+228 (TG)</MenuItem>
                      <MenuItem value="+690">+690 (TK)</MenuItem>
                      <MenuItem value="+676">+676 (TO)</MenuItem>
                      <MenuItem value="+216">+216 (TN)</MenuItem>
                      <MenuItem value="+90">+90 (TR)</MenuItem>
                      <MenuItem value="+993">+993 (TM)</MenuItem>
                      <MenuItem value="+1649">+1649 (TC)</MenuItem>
                      <MenuItem value="+688">+688 (TV)</MenuItem>
                      <MenuItem value="+256">+256 (UG)</MenuItem>
                      <MenuItem value="+380">+380 (UA)</MenuItem>
                      <MenuItem value="+971">+971 (AE)</MenuItem>
                      <MenuItem value="+44">+44 (GB)</MenuItem>
                      <MenuItem value="+1">+1 (US)</MenuItem>
                      <MenuItem value="+598">+598 (UY)</MenuItem>
                      <MenuItem value="+998">+998 (UZ)</MenuItem>
                      <MenuItem value="+678">+678 (VU)</MenuItem>
                      <MenuItem value="+58">+58 (VE)</MenuItem>
                      <MenuItem value="+84">+84 (VN)</MenuItem>
                      <MenuItem value="+1284">+1284 (VG)</MenuItem>
                      <MenuItem value="+1340">+1340 (VI)</MenuItem>
                      <MenuItem value="+681">+681 (WF)</MenuItem>
                      <MenuItem value="+967">+967 (YE)</MenuItem>
                      <MenuItem value="+260">+260 (ZM)</MenuItem>
                      <MenuItem value="+263">+263 (ZW)</MenuItem>
                    </Select>
                  </FormControl>
                  <SampleTextField
                    size="small"
                    fullWidth
                    sx={{ flex: 1, minWidth: 0 }}
                    label={t('profile_phone') || 'Phone'}
                    InputLabelProps={{ shrink: true }}
                    sample="+98 912 345 6789"
                    {...register('phone')}
                    error={!!errors.phone}
                    helperText={errors.phone?.message}
                  />
                </Box>
              </Grid>
              </Grid>
            </Paper>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              {t('profile_location') || 'Location'}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_address') || 'Address'}
                  InputLabelProps={{ shrink: true }}
                  {...register('address')}
                  error={!!errors.address}
                  helperText={errors.address?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_city') || 'City'}
                  InputLabelProps={{ shrink: true }}
                  {...register('city')}
                  error={!!errors.city}
                  helperText={errors.city?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_country') || 'Country'}
                  InputLabelProps={{ shrink: true }}
                  {...register('country')}
                  error={!!errors.country}
                  helperText={errors.country?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_postal_code') || 'Postal Code'}
                  InputLabelProps={{ shrink: true }}
                  {...register('postalCode')}
                  error={!!errors.postalCode}
                  helperText={errors.postalCode?.message}
                />
              </Grid>
            </Grid>
          </Paper>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              {t('profile_social_links') || 'Social Links'}
            </Typography>
            <Grid container spacing={3}>
              {socialLinksFields.map((field, index) => {
                const platformOptions = famousFields.map((f) => ({
                  value: f.key,
                  label: f.label,
                }));
                return (
                  <Grid item xs={12} sm={6} key={field.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Controller
                        name={`socialLinks.${index}.platform`}
                        control={control}
                        render={({ field: selectField }) => (
                          <FormControl fullWidth error={!!errors.socialLinks?.[index]?.platform}>
                            <InputLabel shrink>{t('profile_link_platform') || 'Platform'}</InputLabel>
                            <Select<string>
                              size="small"
                              {...selectField}
                              displayEmpty
                            >
                              <MenuItem value="">
                                {t('profile_select_platform') || 'Select Platform'}
                              </MenuItem>
                              {platformOptions.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </MenuItem>
                              ))}
                            </Select>
                            <FormHelperText>{errors.socialLinks?.[index]?.platform?.message as string}</FormHelperText>
                          </FormControl>
                        )}
                      />
                      <Controller
                        name={`socialLinks.${index}.url`}
                        control={control}
                        render={({ field: urlField }) => (
                          <TextField
                            size="small"
                            fullWidth
                            label={t('profile_link_url') || 'URL'}
                            InputLabelProps={{ shrink: true }}
                            {...urlField}
                            error={!!errors.socialLinks?.[index]?.url}
                            helperText={errors.socialLinks?.[index]?.url?.message as string}
                          />
                        )}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
                        <IconButton color="error" onClick={() => removeSocialLink(index)} size="small">
                          <DeleteRoundedIcon />
                        </IconButton>
                      </Box>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
            <Box sx={{ mt: 2 }}>
              <Button
                variant="outlined"
                startIcon={<AddRoundedIcon />}
                onClick={() => appendSocialLink({ platform: '', url: '' })}
                size="small"
              >
                {t('profile_add_social_link') || 'Add Social Link'}
              </Button>
            </Box>

            <Box sx={{ mt: 4, mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                {t('profile_custom_links') || 'Other Links'}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {linkFields.map((field, index) => (
                  <Paper key={field.id} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider' }}>
                    <Grid container spacing={2} alignItems="flex-end">
                      <Grid item xs={12} sm={5}>
                        <Controller
                          name={`links.${index}.platform`}
                          control={control}
                          render={({ field: platformField }) => (
                            <TextField
                              size="small"
                              fullWidth
                              label={t('profile_link_platform') || 'Platform'}
                              InputLabelProps={{ shrink: true }}
                              {...platformField}
                              error={!!errors.links?.[index]?.platform}
                              helperText={errors.links?.[index]?.platform?.message as string}
                            />
                          )}
                        />
                      </Grid>
                      <Grid item xs={12} sm={5}>
                        <Controller
                          name={`links.${index}.url`}
                          control={control}
                          render={({ field: urlField }) => (
                            <TextField
                              size="small"
                              fullWidth
                              label={t('profile_link_url') || 'URL'}
                              InputLabelProps={{ shrink: true }}
                              {...urlField}
                              error={!!errors.links?.[index]?.url}
                              helperText={errors.links?.[index]?.url?.message as string}
                            />
                          )}
                        />
                      </Grid>
                      <Grid item xs={12} sm={2}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <IconButton color="error" onClick={() => removeLink(index)} size="small">
                            <DeleteRoundedIcon />
                          </IconButton>
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                ))}
                <Button
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => appendLink({ platform: '', url: '' })}
                  size="small"
                >
                  {t('profile_add_link') || 'Add Link'}
                </Button>
              </Box>
            </Box>
          </Paper>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
            <Button type="submit" variant="contained" disabled={isLoadingThis} size="small">
              {isLoadingThis ? <CircularProgress size={18} /> : t('profile_save_changes') || 'Save'}
            </Button>
            <Button variant="outlined" onClick={() => handleCancel('personal')} disabled={isLoadingThis} size="small">
              {t('profile_cancel') || 'Cancel'}
            </Button>
          </Box>
        </Box>
      );
    }

    return (
      <Box>
        {canEditProfile && (
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                onClick={() => {
                  reset(getPersonalInfoFormValues());
                  setEditingTab('personal');
                }}
                size="small"
              >
              {t('profile_edit_profile') || 'Edit Profile'}
            </Button>
          </Box>
        )}
        <Paper sx={{ mb: 2, borderTop: 3, borderTopColor: 'primary.main', p: { xs: 2, sm: 3 } }}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
            {t('profile_personal_info') || 'Personal Information'}
          </Typography>
          <Grid container spacing={3}>
            {profile?.username && (
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_username') || 'Username'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {profile?.username}
                  </Typography>
                </Box>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                  {t('profile_type') || 'Type'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {profile?.type === 'legal' ? (t('profile_type_legal') || 'Legal') : (t('profile_type_individual') || 'Individual')}
                </Typography>
              </Box>
            </Grid>
            {profile?.type === 'legal' ? (
              <>
                {(profile?.companyName || profile?.name) && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_company_name') || 'Company Name'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile?.companyName || profile?.name}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {(profile?.legal_name || profile?.legalName) && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_legal_name') || 'Legal Name'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {(profile?.legal_name || profile?.legalName)}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {(profile?.registration_number || profile?.registrationNumber) && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_registration_number') || 'Registration Number'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {(profile?.registration_number || profile?.registrationNumber)}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {(profile?.tax_id || profile?.taxId) && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_tax_id') || 'Tax ID'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {(profile?.tax_id || profile?.taxId)}
                      </Typography>
                    </Box>
                  </Grid>
                )}
              </>
            ) : (
              <>
                {profile?.firstName && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_first_name') || 'First Name'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile?.firstName}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {profile?.lastName && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_last_name') || 'Last Name'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile?.lastName}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {(profile?.national_id || profile?.nationalId) && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_national_id') || 'National ID'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {(profile?.national_id || profile?.nationalId)}
                      </Typography>
                    </Box>
                  </Grid>
                )}
              </>
            )}
            {profile?.dateOfBirth && (
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_date_of_birth') || 'Date of Birth'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {toDisplayDate(profile.dateOfBirth, settings?.dateFormat)}
                  </Typography>
                </Box>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                  {t('profile_gender') || 'Gender'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {profile?.gender ? t(`profile_gender_${profile.gender}`) || profile.gender : '-'}
                </Typography>
              </Box>
            </Grid>
            {(profile?.display_name || profile?.displayName) && (
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_display_name') || 'Display Name'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {(profile?.display_name || profile?.displayName)}
                  </Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </Paper>
        <Paper sx={{ mb: 2, borderTop: 3, borderTopColor: 'secondary.main', p: { xs: 2, sm: 3 } }}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
            {t('profile_contact_info') || 'Contact Information'}
          </Typography>
          <Grid container spacing={3}>
            {showEmail && profile?.email && (
              <Grid item xs={12}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_email') || 'Email'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {profile?.email}
                  </Typography>
                </Box>
              </Grid>
            )}
            {showPhone && profile?.phone && (
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_phone') || 'Phone'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    <PhoneDisplay phone={profile?.phone} variant="body2" />
                  </Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </Paper>
        {(() => {
          const privacy = profile?.privacy || { showLocation: false };
          const showLocation = privacy.showLocation;
          const hasLocation = showLocation && (profile?.address || profile?.city || profile?.country || profile?.postalCode);
          if (!hasLocation) return null;
          return (
            <Paper sx={{ mb: 2, borderTop: 3, borderTopColor: 'info.main', p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                {t('profile_location') || 'Location'}
              </Typography>
              <Grid container spacing={3}>
                {profile?.address && showLocation && (
                  <Grid item xs={12}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_address') || 'Address'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile.address}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {(profile?.city || profile?.country) && showLocation && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_city') || 'City'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile.city}{profile.city && profile.country ? ', ' : ''}{profile.country}
                      </Typography>
                    </Box>
                  </Grid>
                )}
                {profile?.postalCode && showLocation && (
                  <Grid item xs={12} sm={6}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                        {t('profile_postal_code') || 'Postal Code'}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {profile.postalCode}
                      </Typography>
                    </Box>
                  </Grid>
                )}
              </Grid>
            </Paper>
          );
        })()}
        {(() => {
          const famousFields = [
            { key: 'website', label: t('profile_website') || 'Website', icon: <LinkIcon /> },
            { key: 'linkedIn', label: t('profile_linkedin') || 'LinkedIn', icon: <LinkedInIcon /> },
            { key: 'twitter', label: t('profile_twitter') || 'Twitter', icon: <TwitterIcon /> },
            { key: 'instagram', label: t('profile_instagram') || 'Instagram', icon: <InstagramIcon /> },
            { key: 'facebook', label: t('profile_facebook') || 'Facebook', icon: <FacebookIcon /> },
            { key: 'youtube', label: t('profile_youtube') || 'YouTube', icon: <YouTubeIcon /> },
            { key: 'github', label: t('profile_github') || 'GitHub', icon: <GitHubIcon /> },
            { key: 'telegram', label: t('profile_telegram') || 'Telegram', icon: <TelegramIcon /> },
          ];
          const viewLinks = [
            ...famousFields
              .filter(f => getFamousFieldValue(f.key))
              .map(f => ({
                key: f.key,
                label: f.label,
                value: getFamousFieldValue(f.key),
                icon: f.icon,
              })),
            ...getCustomLinks().map(link => ({
              key: link.id || link.platform,
              label: link.platform,
              value: link.url,
              icon: <PublicIcon />,
            })),
          ];
          if (viewLinks.length === 0 && !canEditProfile) return null;
          return (
            <Paper sx={{ mb: 2, borderTop: 3, borderTopColor: 'purple.main', p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                {t('profile_social_links') || 'Social Links'}
              </Typography>
              {viewLinks.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('project_detail_no_social_links') || 'No social links provided'}
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {viewLinks.map((link) => (
                    <Paper key={String(link.key)} sx={{ borderTop: 3, borderTopColor: 'info.main', p: { xs: 2, sm: 3 } }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 1, bgcolor: 'action.hover' }}>
                          {link.icon}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                            {link.label}
                          </Typography>
                          <Link href={link.value as string} target="_blank" rel="noopener noreferrer" sx={{ textDecoration: 'none', color: 'text.primary', wordBreak: 'break-all' }}>
                            {link.value}
                          </Link>
                        </Box>
                      </Box>
                    </Paper>
                  ))}
                </Box>
              )}
            </Paper>
          );
        })()}
      </Box>
    );
  };

  const _renderLinksTab = () => {
    const isEditing = canEditProfile && editingTab === 'links';
    const isLoadingThis = isLoading && editingTab === 'links';

    const famousFields = [
      { key: 'website', label: t('profile_website') || 'Website', icon: <LinkIcon /> },
      { key: 'linkedIn', label: t('profile_linkedin') || 'LinkedIn', icon: <LinkedInIcon /> },
      { key: 'twitter', label: t('profile_twitter') || 'Twitter', icon: <TwitterIcon /> },
      { key: 'instagram', label: t('profile_instagram') || 'Instagram', icon: <InstagramIcon /> },
      { key: 'facebook', label: t('profile_facebook') || 'Facebook', icon: <FacebookIcon /> },
      { key: 'youtube', label: t('profile_youtube') || 'YouTube', icon: <YouTubeIcon /> },
      { key: 'github', label: t('profile_github') || 'GitHub', icon: <GitHubIcon /> },
      { key: 'telegram', label: t('profile_telegram') || 'Telegram', icon: <TelegramIcon /> },
    ];

    const viewLinks = [
      ...famousFields
        .filter(f => getFamousFieldValue(f.key))
        .map(f => ({
          key: f.key,
          label: f.label,
          value: getFamousFieldValue(f.key),
          icon: f.icon,
        })),
      ...getCustomLinks().map(link => ({
        key: link.id || link.platform,
        label: link.platform,
        value: link.url,
        icon: <PublicIcon />,
      })),
    ];

    if (isEditing) {
      return (
        <Box component="form" onSubmit={handleSubmit((data) => onSubmit(data, 'links'))}>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={600}>
                {t('profile_social_links') || 'Social Links'}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button type="submit" variant="contained" disabled={isLoadingThis} size="small">
                  {isLoadingThis ? <CircularProgress size={18} /> : t('profile_save_changes') || 'Save Changes'}
                </Button>
                <Button variant="outlined" onClick={() => handleCancel('links')} disabled={isLoadingThis} size="small">
                  {t('profile_cancel') || 'Cancel'}
                </Button>
              </Box>
            </Box>
            <Grid container spacing={3}>
              {socialLinksFields.map((field, index) => {
                const platformOptions = famousFields.map((f) => ({
                  value: f.key,
                  label: f.label,
                }));
                return (
                  <Grid item xs={12} sm={6} key={field.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Controller
                        name={`socialLinks.${index}.platform`}
                        control={control}
                        render={({ field: selectField }) => (
                          <FormControl fullWidth error={!!errors.socialLinks?.[index]?.platform}>
                            <InputLabel shrink>{t('profile_link_platform') || 'Platform'}</InputLabel>
                            <Select<string>
                              size="small"
                              {...selectField}
                              displayEmpty
                            >
                              <MenuItem value="">
                                {t('profile_select_platform') || 'Select Platform'}
                              </MenuItem>
                              {platformOptions.map((opt) => (
                                <MenuItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </MenuItem>
                              ))}
                            </Select>
                            <FormHelperText>{errors.socialLinks?.[index]?.platform?.message as string}</FormHelperText>
                          </FormControl>
                        )}
                      />
                      <Controller
                        name={`socialLinks.${index}.url`}
                        control={control}
                        render={({ field: urlField }) => (
                          <TextField
                            size="small"
                            fullWidth
                            label={t('profile_link_url') || 'URL'}
                            InputLabelProps={{ shrink: true }}
                            {...urlField}
                            error={!!errors.socialLinks?.[index]?.url}
                            helperText={errors.socialLinks?.[index]?.url?.message as string}
                          />
                        )}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
                        <IconButton color="error" onClick={() => removeSocialLink(index)} size="small">
                          <DeleteRoundedIcon />
                        </IconButton>
                      </Box>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
            <Box sx={{ mt: 2 }}>
              <Button
                variant="outlined"
                startIcon={<AddRoundedIcon />}
                onClick={() => appendSocialLink({ platform: '', url: '' })}
                size="small"
              >
                {t('profile_add_social_link') || 'Add Social Link'}
              </Button>
            </Box>

            <Box sx={{ mt: 4, mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                {t('profile_custom_links') || 'Other Links'}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {linkFields.map((field, index) => (
                  <Paper key={field.id} sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider' }}>
                    <Grid container spacing={2} alignItems="flex-end">
                      <Grid item xs={12} sm={5}>
                        <TextField
                          size="small"
                          fullWidth
                          label={t('profile_link_platform') || 'Platform'}
                          InputLabelProps={{ shrink: true }}
                          value={field.platform ?? ''}
                          onChange={(e) => setValue(`links.${index}.platform`, e.target.value)}
                          error={!!errors.links?.[index]?.platform}
                          helperText={errors.links?.[index]?.platform?.message as string}
                        />
                      </Grid>
                      <Grid item xs={12} sm={5}>
                        <TextField
                          size="small"
                          fullWidth
                          label={t('profile_link_url') || 'URL'}
                          InputLabelProps={{ shrink: true }}
                          value={field.url ?? ''}
                          onChange={(e) => setValue(`links.${index}.url`, e.target.value)}
                          error={!!errors.links?.[index]?.url}
                          helperText={errors.links?.[index]?.url?.message as string}
                        />
                      </Grid>
                      <Grid item xs={12} sm={2}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <IconButton color="error" onClick={() => removeLink(index)} size="small">
                            <DeleteRoundedIcon />
                          </IconButton>
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                ))}
                <Button
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => appendLink({ platform: '', url: '' })}
                  size="small"
                >
                  {t('profile_add_link') || 'Add Link'}
                </Button>
</Box>
              </Box>
            </Paper>
        </Box>
      );
    }

    if (viewLinks.length === 0 && !canEditProfile) {
      return (
        <Typography variant="body2" color="text.secondary">
          {t('project_detail_no_social_links') || 'No social links provided'}
        </Typography>
      );
    }

    return (
      <Box>
        {canEditProfile && (
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="contained" onClick={() => { reset(getPersonalInfoFormValues()); setEditingTab('personal'); }} size="small">
              {t('profile_edit_profile') || 'Edit Profile'}
            </Button>
          </Box>
        )}
        {viewLinks.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('project_detail_no_social_links') || 'No social links provided'}
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {viewLinks.map((link) => (
              <Paper key={String(link.key)} sx={{ borderTop: 3, borderTopColor: 'info.main', p: { xs: 2, sm: 3 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 1, bgcolor: 'action.hover' }}>
                    {link.icon}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                      {link.label}
                    </Typography>
                    <Link href={link.value as string} target="_blank" rel="noopener noreferrer" sx={{ textDecoration: 'none', color: 'text.primary', wordBreak: 'break-all' }}>
                      {link.value}
                    </Link>
                  </Box>
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      </Box>
    );
  };

  const _renderLocationTab = () => {
    const isEditing = canEditProfile && editingTab === 'location';
    const isLoadingThis = isLoading && editingTab === 'location';
    const privacy = profile?.privacy || {
      showEmail: true,
      showPhone: true,
      showLocation: false,
      showOnlineStatus: true,
    };
    const showLocation = isEditing || privacy.showLocation;

    if (isEditing) {
      return (
        <Box component="form" onSubmit={handleSubmit((data) => onSubmit(data, 'location'))}>
          <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={600}>
                {t('profile_location') || 'Location'}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button type="submit" variant="contained" disabled={isLoadingThis} size="small">
                  {isLoadingThis ? <CircularProgress size={18} /> : t('profile_save_changes') || 'Save Changes'}
                </Button>
                <Button variant="outlined" onClick={() => handleCancel('location')} disabled={isLoadingThis} size="small">
                  {t('profile_cancel') || 'Cancel'}
                </Button>
              </Box>
            </Box>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_address') || 'Address'}
                  InputLabelProps={{ shrink: true }}
                  {...register('address')}
                  error={!!errors.address}
                  helperText={errors.address?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_city') || 'City'}
                  InputLabelProps={{ shrink: true }}
                  {...register('city')}
                  error={!!errors.city}
                  helperText={errors.city?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_country') || 'Country'}
                  InputLabelProps={{ shrink: true }}
                  {...register('country')}
                  error={!!errors.country}
                  helperText={errors.country?.message}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('profile_postal_code') || 'Postal Code'}
                  InputLabelProps={{ shrink: true }}
                  {...register('postalCode')}
                  error={!!errors.postalCode}
                  helperText={errors.postalCode?.message}
                />
              </Grid>
              </Grid>

          </Paper>
        </Box>
      );
    }

    const hasLocation = showLocation && (profile?.address || profile?.city || profile?.country || profile?.postalCode);
    if (!hasLocation) {
return (
      <Box>
{canEditProfile && (
            <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="contained" onClick={() => { reset(getPersonalInfoFormValues()); setEditingTab('personal'); }} size="small">
                {t('profile_edit_profile') || 'Edit Profile'}
              </Button>
            </Box>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            {t('no_location_provided') || 'No location information provided'}
          </Typography>
        </Box>
      );
    }

    return (
      <Box>
        {canEditProfile && (
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="contained" onClick={() => { reset(getPersonalInfoFormValues()); setEditingTab('personal'); }} size="small">
              {t('profile_edit_profile') || 'Edit Profile'}
            </Button>
          </Box>
        )}
        <Paper sx={{ borderTop: 3, borderTopColor: 'info.main', p: { xs: 2, sm: 3 } }}>
        <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
          {t('profile_location') || 'Location'}
        </Typography>
        <Grid container spacing={3}>
          {profile?.address && showLocation && (
            <Grid item xs={12}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                  {t('profile_address') || 'Address'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {profile.address}
                </Typography>
              </Box>
            </Grid>
          )}
          {(profile?.city || profile?.country) && showLocation && (
            <Grid item xs={12} sm={6}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                  {t('profile_city') || 'City'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {profile.city}{profile.city && profile.country ? ', ' : ''}{profile.country}
                </Typography>
              </Box>
            </Grid>
          )}
          {profile?.postalCode && showLocation && (
            <Grid item xs={12} sm={6}>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                  {t('profile_postal_code') || 'Postal Code'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {profile.postalCode}
                </Typography>
              </Box>
            </Grid>
          )}
        </Grid>
      </Paper>
      </Box>
    );
  };

  const renderExperienceTab = () => {
    const isAboutEditing = canEditProfile && editingTab === 'experience-about';
    const aboutLoading = isLoading && editingTab === 'experience-about';

    if (loadingContent) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: { xs: 4, sm: 6 } }}>
          <CircularProgress />
        </Box>
      );
    }

    if (experiences.length === 0 && !isAboutEditing && !(profile?.bio || profile?.bio) && !isAdmin) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('no_experience') || 'No experience yet'}
        </Typography>
      );
    }

    return (
      <Box>
        {isAdmin && !profile?.bio && !isAboutEditing && (
          <Button
            variant="outlined"
            size="small"
            sx={{ mb: 2 }}
            onClick={() => {
              reset(getPersonalInfoFormValues());
              setEditingTab('experience-about');
            }}
          >
            {t('profile_about') || 'Edit About'}
          </Button>
        )}
        {isAboutEditing ? (
          <Box component="form" onSubmit={handleSubmit((data) => onSubmit(data, 'experience-about'))}>
            <Paper sx={{ mb: 3, p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  {t('profile_about') || 'About'}
                </Typography>
              </Box>
              <TextField
                size="small"
                fullWidth
                label={t('profile_bio') || 'Bio / Summary'}
                multiline
                rows={4}
                InputLabelProps={{ shrink: true }}
                {...register('bio')}
                error={!!errors.bio}
                helperText={errors.bio?.message}
                onBlur={() => {
                  if (!aboutLoading) {
                    submitAbout().catch(() => {});
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !aboutLoading) {
                    e.preventDefault();
                    submitAbout().catch(() => {});
                  }
                }}
              />
            </Paper>
          </Box>
        ) : (
          (profile?.bio || profile?.bio) && (
            <Paper sx={{ mb: 3, borderTop: 3, borderTopColor: 'warning.main', p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                {t('profile_about') || 'About'}
              </Typography>
                {canEditProfile ? (
                  <Box component="form" onSubmit={handleSubmit((data) => onSubmit(data, 'experience-about'))}>
                    <TextField
                      size="small"
                      fullWidth
                      label={t('profile_bio') || 'Bio / Summary'}
                      multiline
                      rows={4}
                      InputLabelProps={{ shrink: true }}
                      {...register('bio')}
                      error={!!errors.bio}
                      helperText={errors.bio?.message}
                       onBlur={() => {
                         if (!aboutLoading) {
                           submitAbout().catch(() => {});
                         }
                       }}
                       onKeyDown={(e) => {
                         if (e.key === 'Enter' && !e.shiftKey && !aboutLoading) {
                           e.preventDefault();
                           submitAbout().catch(() => {});
                         }
                       }}
                    />
                 </Box>
              ) : (
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', cursor: 'pointer' }}
                    onClick={() => setEditingTab('experience-about')}
                  >
                    {profile?.bio || profile?.bio}
                  </Typography>
              )}
            </Paper>
          )
        )}

        {profile?.organizationId || profile?.legalRepresentativeId || profile?.isLegalRepresentative ? (
          <Paper sx={{ mb: 3, borderTop: 3, borderTopColor: 'success.main', p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              {t('profile_organization') || 'Organization'}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_organization_id') || 'Organization ID'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    {profile?.organizationId || '-'}
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {t('profile_legal_representative_id') || 'Legal Representative ID'}
                  </Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {profile?.legalRepresentativeId || '-'}
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                      {t('profile_is_legal_representative') || 'Is Legal Representative'}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {profile?.isLegalRepresentative ? (t('profile_yes') || 'Yes') : (t('profile_no') || 'No')}
                    </Typography>
                  </Box>
                </Grid>
            </Grid>
          </Paper>
        ) : null}

        {experiences.length === 0 && !(profile?.bio || (profile as any)?.bio) ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            {t('no_experience') || 'No experience yet'}
          </Typography>
        ) : (
          <Box>
            {groupedExperiences.map((group) => {
              if (group.type === 'project') {
                const project = group.project;
                const projectMember = (project.team || []).find((m: any) => String(m?.userId || '') === String(profile?.id || ''));
                const memberDescription = typeof (projectMember as any)?.description === 'string' ? (projectMember as any).description.trim() : '';
                const description = memberDescription || (() => {
                  if (typeof project.description === 'object' && project.description !== null) {
                    return project.description.experienceNote || '';
                  }
                  return '';
                })();
                const memberStart = (projectMember as any)?.roleStartDate || '';
                const memberEnd = (projectMember as any)?.roleEndDate || '';
                const start = memberStart || project.actual_start_date || project.schedule?.actualStartDate || project.schedule?.plannedStartDate || project.createdAt;
                const end = memberEnd || project.actual_finish_date || project.schedule?.actualFinishDate || project.schedule?.plannedFinishDate || project.updatedAt;
                const projectExp = {
                  id: `project-${project.id}`,
                  type: 'project',
                  title: project.projectname || project.name,
                  userRole: group.projectRole,
                  startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
                  endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
                  startDateRaw: start || '',
                  endDateRaw: end || '',
                  description,
                  status: project.status,
                  entity: project,
                  sortDate: start || project.createdAt || project.updatedAt || '',
                };

                return (
                  <Box key={`project-${project.id}`} sx={{ mb: 3 }}>
                    {group.projectRole && (
                      <Box sx={{ ml: 0 }}>
                        <ExperienceItem
                          exp={projectExp}
                          editing={experienceEditId === projectExp.id}
                          editText={experienceEditText}
                          startDate={experienceEditStartDate}
                          endDate={experienceEditEndDate}
                          saving={experienceSaving}
                          onStartEdit={startEditExperience}
                          onChangeText={setExperienceEditText}
                          onStartDateChange={setExperienceEditStartDate}
                          onEndDateChange={setExperienceEditEndDate}
                          onSave={saveExperienceText}
                          onCancel={cancelEditExperience}
                          t={stableT}
                          inputRef={experienceInputRef}
                          isOwnProfile={canEditProfile}
                        />
                      </Box>
                    )}
                    <Box sx={{ ml: group.projectRole ? 4 : 0 }}>
                      {group.activities.map((activity: any) => {
                        const activityAssignment = activity.assignments?.find(
                          (a: any) => a.targetUserId === profile?.id || a.targetEmail === profile?.email
                        );
                        const userRole = activityAssignment
                          ? canDisplayExperienceRole(activityAssignment, activity)
                            ? activityAssignment.displayRole || activityAssignment.role || ''
                            : ''
                          : '';
                        const assignmentDescription = typeof (activityAssignment as any)?.description === 'string' ? (activityAssignment as any).description.trim() : '';
                        const activityDescription = assignmentDescription || ((typeof activity.description === 'object' && activity.description !== null)
                          ? (activity.description.experienceNote || '')
                          : '');
                        const assignmentStart = (activityAssignment as any)?.roleStartDate || '';
                        const assignmentEnd = (activityAssignment as any)?.roleEndDate || '';
                        const start = assignmentStart || activity.actual_start_date || activity.schedule?.actualStartDate || activity.schedule?.plannedStartDate || activity.start_date || activity.createdAt;
                        const end = assignmentEnd || activity.actual_finish_date || activity.schedule?.actualFinishDate || activity.schedule?.plannedFinishDate || activity.finish_date || activity.end_date || activity.dueDate || activity.updatedAt;
                        const activityExp = {
                          id: `activity-${activity.id}`,
                          type: 'activity',
                          title: activity.title || activity.name || '',
                          userRole,
                          startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
                          endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
                          startDateRaw: start || '',
                          endDateRaw: end || '',
                          description: activityDescription,
                          status: activity.status,
                          entity: activity,
                          sortDate: start || end || activity.createdAt || '',
                        };

                        return (
                            <ExperienceItem
                              key={activity.id}
                              exp={activityExp}
                              editing={experienceEditId === activityExp.id}
                              editText={experienceEditText}
                              startDate={experienceEditStartDate}
                              endDate={experienceEditEndDate}
                              saving={experienceSaving}
                              onStartEdit={startEditExperience}
                              onChangeText={setExperienceEditText}
                              onStartDateChange={setExperienceEditStartDate}
                              onEndDateChange={setExperienceEditEndDate}
                              onSave={saveExperienceText}
                              onCancel={cancelEditExperience}
                              t={stableT}
                              inputRef={experienceInputRef}
                              isOwnProfile={canEditProfile}
                            />
                        );
                      })}
                    </Box>
                  </Box>
                );
              } else {
                const activity = group.activity;
                const userRole = group.userRole;
                const activityAssignment = activity.assignments?.find(
                  (a: any) => a.targetUserId === profile?.id || a.targetEmail === profile?.email
                );
                const assignmentDescription = typeof (activityAssignment as any)?.description === 'string' ? (activityAssignment as any).description.trim() : '';
                const activityDescription = assignmentDescription || ((typeof activity.description === 'object' && activity.description !== null)
                  ? (activity.description.experienceNote || '')
                  : '');
                const assignmentStart = (activityAssignment as any)?.roleStartDate || '';
                const assignmentEnd = (activityAssignment as any)?.roleEndDate || '';
                const start = assignmentStart || activity.actual_start_date || activity.schedule?.actualStartDate || activity.schedule?.plannedStartDate || activity.start_date || activity.createdAt;
                const end = assignmentEnd || activity.actual_finish_date || activity.schedule?.actualFinishDate || activity.schedule?.plannedFinishDate || activity.finish_date || activity.end_date || activity.dueDate || activity.updatedAt;
                const activityExp = {
                  id: `activity-${activity.id}`,
                  type: 'activity',
                  title: activity.title || activity.name || '',
                  userRole,
                  startDate: start ? toDisplayDate(start, settings?.dateFormat) : '',
                  endDate: end ? toDisplayDate(end, settings?.dateFormat) : '',
                  startDateRaw: start || '',
                  endDateRaw: end || '',
                  description: activityDescription,
                  status: activity.status,
                  entity: activity,
                  sortDate: start || end || activity.createdAt || '',
                };

                return (
                  <Box key={`standalone-${activity.id}`}>
                    <ExperienceItem
                      exp={activityExp}
                      editing={experienceEditId === activityExp.id}
                      editText={experienceEditText}
                      startDate={experienceEditStartDate}
                      endDate={experienceEditEndDate}
                      saving={experienceSaving}
                      onStartEdit={startEditExperience}
                      onChangeText={setExperienceEditText}
                      onStartDateChange={setExperienceEditStartDate}
                      onEndDateChange={setExperienceEditEndDate}
                      onSave={saveExperienceText}
                      onCancel={cancelEditExperience}
                      t={stableT}
                      inputRef={experienceInputRef}
                      isOwnProfile={canEditProfile}
                    />
                  </Box>
                );
              }
            })}
          </Box>
        )}
    </Box>
  );
  };

  const renderResourcesTab = () => {
    if (loadingContent) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      );
    }

    if (userResources.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('user_details_user_resources_placeholder') || 'User resources will be displayed here'}
        </Typography>
      );
    }

    const getStatusColor = (status?: string) => {
      switch (status) {
        case 'active': return 'success';
        case 'completed': return 'info';
        case 'archived': return 'default';
        case 'draft':
        default: return 'warning';
      }
    };

    const getStatusLabel = (status?: string) => {
      if (!status) return '';
      return t(`resources_status_${status}`) || status;
    };

    const handleResourcesSort = (property: string) => {
      const isAsc = resourcesOrderBy === property && resourcesOrderDirection === 'asc';
      setResourcesOrderDirection(isAsc ? 'desc' : 'asc');
      setResourcesOrderBy(property);
    };
    const getResourceMemberEntry = (resource: any) => {
      if (!profile?.id) return null;
      const userEntry = resource.users?.find((u: any) => u.userId === profile.id || u.email === profile.email);
      if (userEntry) return userEntry;
      const assignment = resource.assignments?.find((a: any) => a.targetUserId === profile.id || a.targetEmail === profile.email);
      return assignment || null;
    };
    const getResourceRole = (resource: any) => {
      const entry = getResourceMemberEntry(resource);
      return entry?.role || '';
    };
    const getResourceRelated = (resource: any) => {
      const relatedProject = userProjects.find((p: any) => p.id === resource.project_id);
      const relatedActivity = userActivities.find((a: any) => a.id === resource.activity_id);
      if (relatedProject) return (relatedProject.projectname || relatedProject.name || '') as string;
      if (relatedActivity) return (relatedActivity.title || relatedActivity.name || '') as string;
      return '';
    };
    const getResourceMemberDescription = (resource: any) => {
      const entry = getResourceMemberEntry(resource);
      return String(entry?.description || '').trim();
    };
    const getResourceMemberStartDate = (resource: any) => String(getResourceMemberEntry(resource)?.roleStartDate || '');
    const getResourceMemberEndDate = (resource: any) => String(getResourceMemberEntry(resource)?.roleEndDate || '');
    const sortedUserResources = [...userResources].sort((a: any, b: any) => {
      const getValue = (r: any) => {
        switch (resourcesOrderBy) {
          case 'title': return String(r.title || r.name || '').toLowerCase();
          case 'type': return String(r.type || '').toLowerCase();
          case 'status': return String(r.status || '').toLowerCase();
          case 'related': return getResourceRelated(r).toLowerCase();
          case 'role': return String(getResourceRole(r)).toLowerCase();
          case 'startDate': return getResourceMemberStartDate(r);
          case 'endDate': return getResourceMemberEndDate(r);
          case 'description': return getResourceMemberDescription(r).toLowerCase();
          default: return '';
        }
      };
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return resourcesOrderDirection === 'asc' ? -1 : 1;
      if (av > bv) return resourcesOrderDirection === 'asc' ? 1 : -1;
      return 0;
    });

    const getCardFooterBg = (listingStatus?: string) => {
      switch (listingStatus) {
        case 'for_sale': return 'success.light';
        case 'not_for_sale': return 'primary.light';
        default: return 'action.hover';
      }
    };

    return (
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {sortedUserResources.map((resource) => {
          const memberEntry = getResourceMemberEntry(resource);
          const userRole = String((memberEntry as any)?.role || '');
          const memberDescription = String((memberEntry as any)?.description || '').trim();
          const memberStartDate = String((memberEntry as any)?.roleStartDate || '');
          const memberEndDate = String((memberEntry as any)?.roleEndDate || '');
          const relatedProject = userProjects.find((p: any) => p.id === resource.project_id);
          const relatedActivity = userActivities.find((a: any) => a.id === resource.activity_id);
          const relatedLabel = (() => {
            const projectName = relatedProject ? (relatedProject.projectname || relatedProject.name) : '';
            const activityName = relatedActivity ? String((relatedActivity as any).title || (relatedActivity as any).name || '') : '';
            if (projectName && activityName) return `${projectName} - ${activityName}`;
            if (projectName) return projectName;
            if (activityName) return activityName;
            return '';
          })();
          const roleLabel = userRole ? (t(`team_role_${userRole}`) || userRole) : '';
          const startDateLabel = memberStartDate ? toDisplayDate(memberStartDate, settings?.dateFormat) : '';
          const endDateLabel = memberEndDate ? toDisplayDate(memberEndDate, settings?.dateFormat) : '';

          return (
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
                    alt={resource.resourcename || resource.name || resource.title || 'Resource cover'}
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
                        {resource.title || resource.resourcename || resource.name || (t('resources_untitled') || 'Untitled')}
                      </Typography>
                      {resource.description && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                          {resource.description}
                        </Typography>
                      )}
                    </Box>
                    {isOwnProfile && (
                      <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                        <IconButton
                          size="small"
                          onClick={(e) => { e.stopPropagation(); handleEditResource(resource); }}
                          sx={{ mt: -0.5 }}
                          aria-label={t('edit') || 'EditRounded'}
                        >
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={(e) => { e.stopPropagation(); handleDeleteResource(resource); }}
                          sx={{ mt: -0.5, mr: -1 }}
                          color="error"
                          aria-label={t('delete') || 'DeleteRounded'}
                        >
                          <DeleteRoundedIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    {relatedLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('profile_related_to') || 'Related to'}:</Box>{' '}
                        <Box component="span">{relatedLabel}</Box>
                      </Typography>
                    ) : null}
                    {roleLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('resources_role') || 'Role'}:</Box>{' '}
                        <Box component="span">{roleLabel}</Box>
                      </Typography>
                    ) : null}
                    {startDateLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('startDate') || 'Start Date'}:</Box>{' '}
                        <Box component="span">{startDateLabel}</Box>
                      </Typography>
                    ) : null}
                    {endDateLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('endDate') || 'End Date'}:</Box>{' '}
                        <Box component="span">{endDateLabel}</Box>
                      </Typography>
                    ) : null}
                    {memberDescription ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('achievements_description') || 'Achievements / Description'}:</Box>{' '}
                        <Box component="span" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{memberDescription}</Box>
                      </Typography>
                    ) : null}
                  </Box>
                </CardContent>
                <CardActions sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', bgcolor: getCardFooterBg(resource.listing_status) }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: '100%', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Chip label={t(`resource_type_${resource.type}`) || t('resources_type') || 'Type'} size="small" color="default" />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {resource.created_at ? formatRelativeToNow(resource.created_at) : ''}
                    </Typography>
                    {resource.listing_status && (
                      <Typography variant="caption" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                        {t(`marketplace_status_${resource.listing_status}`) || resource.listing_status}
                      </Typography>
                    )}
                  </Box>
                </CardActions>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    );
  };

  const taskActivityMap = useMemo(() => {
    const map = new Map<string, any>();
    userActivities.forEach((activity: any) => {
      const tasks = Array.isArray(activity.schedule?.tasks) ? activity.schedule.tasks : [];
      tasks.forEach((task: any) => {
        if (task.id) {
          map.set(String(task.id), activity);
        }
      });
    });
    return map;
  }, [userActivities]);

  const renderTasksTab = () => {
    if (loadingContent) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      );
    }

    if (userTasks.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('user_details_user_tasks_placeholder') || 'User tasks will be displayed here'}
        </Typography>
      );
    }

    const getTaskStatusColor = (status?: string): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' => {
      switch (String(status || '').toLowerCase()) {
        case 'done':
        case 'completed': return 'success';
        case 'in_progress':
        case 'in-progress':
        case 'doing': return 'info';
        case 'blocked': return 'error';
        case 'cancelled':
        case 'canceled': return 'default';
        case 'todo':
        case 'pending':
        case 'not_started':
        case 'not-started': return 'warning';
        default: return 'primary';
      }
    };

    const availableStatuses = Array.from(new Set(userTasks.map((t: any) => String(t?.status || '').trim()).filter(Boolean)));
    const filteredTasks = taskStatusFilter === 'all'
      ? userTasks
      : userTasks.filter((t: any) => String(t?.status || '').trim() === taskStatusFilter);
    const sortedUserTasks = [...filteredTasks].sort((a: any, b: any) => {
      const getValue = (task: any) => {
        const relatedProject = userProjects.find((p: any) => p.id === task.project_id);
        const relatedActivity = taskActivityMap.get(String(task.id));
        switch (tasksOrderBy) {
          case 'title': return String(task.title || task.name || '').toLowerCase();
          case 'project': return String(relatedProject?.projectname || relatedProject?.name || '').toLowerCase();
          case 'activity': return String(relatedActivity?.title || relatedActivity?.name || '').toLowerCase();
          case 'start': return String(task.start_date || task.startDate || '');
          case 'end': return String(task.end_date || task.endDate || task.due_date || task.dueDate || '');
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

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <TextField
            select
            size="small"
            label={t('table_status') || 'Status'}
            value={taskStatusFilter}
            onChange={(e) => setTaskStatusFilter(e.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="all">{t('all') || 'All'}</MenuItem>
            {availableStatuses.map((status) => (
              <MenuItem key={status} value={status}>
                {t('status_' + status) || status}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        {sortedUserTasks.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            {t('no_data') || 'No data'}
          </Typography>
        ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start', justifyContent: 'center' }}>
        {sortedUserTasks.map((task: any) => {
          const relatedProject = userProjects.find((p: any) => p.id === task.project_id);
          const relatedActivity = taskActivityMap.get(String(task.id));
          const startLabel = task.startDate ? toDisplayDate(task.startDate, settings?.dateFormat) : '';
          const endLabel = task.endDate ? toDisplayDate(task.endDate, settings?.dateFormat) : '';
          const projectLabel = relatedProject ? (relatedProject.projectname || relatedProject.name || '') : '';
          const activityLabel = relatedActivity ? (relatedActivity.title || relatedActivity.name || '') : '';
          const notesLabel = task.notes ? String(task.notes) : '';
          const statusColor = getTaskStatusColor(task.status);
          const statusPaletteKey = statusColor === 'default' ? 'grey' : statusColor;

          return (
            <Card key={task.id} variant="outlined" sx={{ overflow: 'hidden', borderColor: `${statusPaletteKey}.main`, borderInlineStart: '6px solid', borderInlineStartColor: `${statusPaletteKey}.main`, width: { xs: '100%', sm: 'fit-content' }, maxWidth: '100%' }}>
              <Box sx={{ display: 'flex', alignItems: 'stretch', flexDirection: 'column' }}>
                <Box
                  sx={{
                    px: 1.5,
                    py: 1,
                    bgcolor: 'action.hover',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {t('start_date') || 'Start date'}:
                    </Typography>{' '}
                    <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                      {startLabel || ''}
                    </Typography>
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {t('end_date') || 'End date'}:
                    </Typography>{' '}
                    <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                      {endLabel || ''}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ p: 1.5, flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap' }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.4, wordBreak: 'break-word' }}>
                        {task.title || task.name || ''}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                      {task.status && <Chip label={t('status_' + task.status) || task.status} size="small" color={statusColor} variant="outlined" />}
                      {isOwnProfile && (
                        <Box sx={{ display: 'flex', gap: 0.25 }}>
                          <IconButton size="small" aria-label={t('edit') || 'Edit'} onClick={() => handleEditTask(task)}>
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                          <IconButton size="small" color="error" aria-label={t('delete') || 'Delete'} onClick={() => handleDeleteTask(task)}>
                            <DeleteRoundedIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      )}
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    {projectLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('project_table_header') || 'Project'}:</Box>{' '}
                        <Box component="span">{projectLabel}</Box>
                      </Typography>
                    ) : null}
                    {activityLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('activity_table_header') || 'Activity'}:</Box>{' '}
                        {relatedActivity ? (
                          <Box
                            component="span"
                            sx={{ color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', '&:hover': { color: 'primary.dark' } }}
                            onClick={() => navigate(`/activities/${relatedActivity.id}`)}
                          >
                            {activityLabel}
                          </Box>
                        ) : (
                          <Box component="span">{activityLabel}</Box>
                        )}
                      </Typography>
                    ) : null}
                    {notesLabel ? (
                      <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                        <Box component="span" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('notes') || 'Notes'}:</Box>{' '}
                        <Box component="span" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{notesLabel}</Box>
                      </Typography>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            </Card>
          );
        })}
        </Box>
        )}
      </Box>
    );
  };

  useEffect(() => {
    const resolveUploaders = async () => {
      const ids = Array.from(new Set(
        (documents || [])
          .map((doc) => {
            const raw = doc.uploaded_by as unknown;
            if (!raw) return '';
            if (typeof raw === 'object' && raw !== null) {
              const obj = raw as Record<string, unknown>;
              return String(obj.id || obj._id || '');
            }
            return String(raw);
          })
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
  }, [documents, userLookup, uploaderNames]);

  const normalizedDocuments = useMemo(() => {
    const resolveUploadedBy = (raw: unknown): string => {
      if (!raw) return '';
      const str = typeof raw === 'object' ? String((raw as any)?.id || (raw as any)?._id || '') : String(raw);
      if (!str) return '';
      const byId = userLookup.get(str);
      if (byId) return getUserDisplayName(byId, str);
      const match = (allUsers || []).find((u: any) => u.id === str || u._id === str || u.username === str || u.email === str);
      if (match) return getUserDisplayName(match, str);
      if (uploaderNames[str]) return uploaderNames[str];
      return str;
    };
    const mapped = documents
      .map((doc) => ({
        id: doc.id,
        name: doc.title || doc.file_name || 'Document',
        description: doc.description,
        size: Number(doc.file_size || 0),
        url: doc.file_url,
        uploadedBy: resolveUploadedBy(doc.uploaded_by),
        uploadedAt: doc.created_at,
        visibility: doc.visibility || 'private',
        status: doc.visibility || 'private',
      }))
      .filter((doc) => !!(doc.url || doc.id));
    const seen = new Set<string>();
    return mapped.filter((doc) => {
      const key = doc.url || String(doc.id || '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [documents, userLookup, allUsers, uploaderNames]);

  if (isLoading && !profile) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: { xs: 4, sm: 6 } }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (!profile) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Alert severity="error" sx={{ mt: { xs: 2, sm: 4 } }}>
          {t('user_details_not_found') || 'User not found'}
        </Alert>
      </Container>
    );
  }

  const renderDocumentsTab = () => {
    return (
      <Box sx={{ mt: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="subtitle1" fontWeight={600}>
            {t('documents_section')}
          </Typography>
          {canEditProfile && (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => { setShowAddDocument(true); setEditingDocumentId(null); }} size="small">
              {t('project_detail_add_document')}
            </Button>
          )}
        </Box>
        <DocumentsTable
          documents={normalizedDocuments}
          loading={documentsLoading}
          emptyMessage={t('no_documents_yet')}
          showActions={!!canEditProfile}
          canEdit={!!canEditProfile}
          onVisibilityChange={handleDocumentVisibilityChange}
          onEdit={handleEditDocument}
          onDelete={handleDeleteDocument}
          onView={(doc) => { if (doc.url) window.open(doc.url, '_blank'); }}
          onDownload={(doc) => {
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
      </Box>
    );
  };

  const renderTeamTab = () => {
    if (!profile?.id) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('legal_no_team_members') || 'No organization members found'}
        </Typography>
      );
    }

    return (
      <LegalEntityTeamTab
        userId={profile.id}
        canEdit={isOwnProfile || isAdmin}
        organizationName={profile.companyName || profile.name || profile.displayName || ''}
      />
    );
  };

  const openAddEducation = (type: 'education' | 'course' | 'certification' | 'license') => {
    setEditingEducationType(type);
    setEditingEducationItem(null);
    setEducationFile(null);
    setEducationFileName('');
    setEducationFileUrl('');
    setEducationForm({
      degree: '',
      fieldOfStudy: '',
      institution: '',
      startDate: '',
      endDate: '',
      current: false,
      description: '',
      name: '',
      completionDate: '',
      issuer: '',
      issueDate: '',
      expiryDate: '',
      credentialId: '',
      credentialUrl: '',
      visibility: 'private',
    });
    setShowEducationDialog(true);
  };

  const openEditEducation = (type: 'education' | 'course' | 'certification' | 'license', item: any) => {
    setEditingEducationType(type);
    setEditingEducationItem(item);
    setEducationFile(null);
    setEducationFileName(item.fileName || '');
    setEducationFileUrl(item.fileUrl || '');
    if (type === 'education') {
      setEducationForm({
        degree: item.degree || '',
        fieldOfStudy: item.fieldOfStudy || '',
        institution: item.institution || '',
        startDate: item.startDate || '',
        endDate: item.endDate || '',
        current: item.current || false,
        description: item.description || '',
        name: '',
        completionDate: '',
        issuer: '',
        issueDate: '',
        expiryDate: '',
        credentialId: '',
        credentialUrl: '',
        visibility: item.visibility || 'private',
      });
    } else if (type === 'course') {
      setEducationForm({
        degree: '',
        fieldOfStudy: '',
        institution: item.institution || '',
        startDate: '',
        endDate: '',
        current: false,
        description: item.description || '',
        name: item.name || '',
        completionDate: item.completionDate || '',
        issuer: '',
        issueDate: '',
        expiryDate: '',
        credentialId: '',
        credentialUrl: '',
        visibility: item.visibility || 'private',
      });
    } else {
      setEducationForm({
        degree: '',
        fieldOfStudy: '',
        institution: '',
        startDate: '',
        endDate: '',
        current: false,
        description: item.description || '',
        name: item.name || '',
        completionDate: '',
        issuer: item.issuer || '',
        issueDate: item.issueDate || '',
        expiryDate: item.expiryDate || '',
        credentialId: '',
        credentialUrl: '',
        visibility: item.visibility || 'private',
      });
    }
    setShowEducationDialog(true);
  };

  const handleSaveEducation = async () => {
    if (!canEditProfile || !profile?.id) return;
    setSavingEducation(true);
    try {
      let fileUrl = educationFileUrl;
      if (educationFile) {
        const formData = new FormData();
        formData.append('file', educationFile);
        if (profile?.id) {
          const folderType = editingEducationType === 'course'
            ? 'Courses'
            : editingEducationType === 'certification'
              ? 'Certifications'
              : editingEducationType === 'license'
                ? 'Licenses'
                : 'Education';
          formData.append('folder', `users/${profile.id}/documents/${folderType}`);
        }
        const uploadResp = await apiFetch(`/users/${profile?.id}/documents`, {
          method: 'POST',
          body: formData,
        });
        if (!uploadResp.ok) {
          const text = await uploadResp.text().catch(() => '');
          let err: Record<string, unknown> = {};
          try { err = JSON.parse(text); } catch { /* ignore */ }
          setError((t('saveFailed') || 'Failed to upload file.') + (typeof err.message === 'string' ? ': ' + err.message : ''));
          setSavingEducation(false);
          return;
        }
        const uploadData = await uploadResp.json().catch(() => ({}));
        fileUrl = uploadData.file_url || '';
      }

      const education = Array.isArray(profile.education) ? profile.education.map((e: any) => ({ ...e })) : [];
      const courses = Array.isArray(profile.courses) ? profile.courses.map((c: any) => ({ ...c })) : [];
      const certifications = Array.isArray(profile.certifications) ? profile.certifications.map((c: any) => ({ ...c })) : [];
      const licenses = Array.isArray((profile as any).licenses) ? (profile as any).licenses.map((c: any) => ({ ...c })) : [];

      if (editingEducationType === 'education') {
        const entry = {
          degree: educationForm.degree,
          fieldOfStudy: educationForm.fieldOfStudy,
          institution: educationForm.institution,
          startDate: educationForm.startDate,
          endDate: educationForm.endDate,
          current: educationForm.current,
          description: educationForm.description,
          visibility: educationForm.visibility,
          ...(fileUrl ? { fileUrl, fileName: educationFileName || educationFile?.name || '' } : {}),
        };
        if (editingEducationItem) {
          const idx = education.findIndex((e: any) => e.id === editingEducationItem.id);
          if (idx >= 0) education[idx] = { ...education[idx], ...entry };
        } else {
          education.push({ ...entry, id: `edu-${Date.now()}` } as any);
        }
      } else if (editingEducationType === 'course') {
        const entry = {
          name: educationForm.name,
          institution: educationForm.institution,
          completionDate: educationForm.completionDate,
          description: educationForm.description,
          visibility: educationForm.visibility,
          ...(fileUrl ? { fileUrl, fileName: educationFileName || educationFile?.name || '' } : {}),
        };
        if (editingEducationItem) {
          const idx = courses.findIndex((c: any) => c.id === editingEducationItem.id);
          if (idx >= 0) courses[idx] = { ...courses[idx], ...entry };
        } else {
          courses.push({ ...entry, id: `course-${Date.now()}` } as any);
        }
      } else if (editingEducationType === 'certification') {
        const entry = {
          name: educationForm.name,
          issuer: educationForm.issuer,
          issueDate: educationForm.issueDate,
          expiryDate: educationForm.expiryDate,
          description: educationForm.description,
          visibility: educationForm.visibility,
          ...(fileUrl ? { fileUrl, fileName: educationFileName || educationFile?.name || '' } : {}),
        };
        if (editingEducationItem) {
          const idx = certifications.findIndex((c: any) => c.id === editingEducationItem.id);
          if (idx >= 0) certifications[idx] = { ...certifications[idx], ...entry };
        } else {
          certifications.push({ ...entry, id: `cert-${Date.now()}` } as any);
        }
      } else {
        const entry = {
          name: educationForm.name,
          issuer: educationForm.issuer,
          issueDate: educationForm.issueDate,
          expiryDate: educationForm.expiryDate,
          description: educationForm.description,
          visibility: educationForm.visibility,
          ...(fileUrl ? { fileUrl, fileName: educationFileName || educationFile?.name || '' } : {}),
        };
        if (editingEducationItem) {
          const idx = licenses.findIndex((c: any) => c.id === editingEducationItem.id);
          if (idx >= 0) licenses[idx] = { ...licenses[idx], ...entry };
        } else {
          licenses.push({ ...entry, id: `license-${Date.now()}` } as any);
        }
      }

      const updated = await saveProfile({
        education,
        courses,
        certifications,
        licenses,
      } as any);
      setProfile(updated);
      setShowEducationDialog(false);
      setEditingEducationItem(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to save');
    } finally {
      setSavingEducation(false);
    }
  };

  const handleDeleteEducation = async () => {
    if (!canEditProfile || !educationDeleteItem || !profile?.id) return;
    setSavingEducation(true);
    try {
      const education = Array.isArray(profile.education) ? profile.education.filter((e: any) => e.id !== educationDeleteItem.id) : [];
      const courses = Array.isArray(profile.courses) ? profile.courses.filter((c: any) => c.id !== educationDeleteItem.id) : [];
      const certifications = Array.isArray(profile.certifications) ? profile.certifications.filter((c: any) => c.id !== educationDeleteItem.id) : [];
      const licenses = Array.isArray((profile as any).licenses) ? (profile as any).licenses.filter((c: any) => c.id !== educationDeleteItem.id) : [];

      const updated = await saveProfile({
        education,
        courses,
        certifications,
        licenses,
      } as any);
      setProfile(updated);
      setEducationDeleteConfirmOpen(false);
      setEducationDeleteItem(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to delete');
    } finally {
      setSavingEducation(false);
    }
  };

  const handleEducationVisibilityChange = async (item: any, newVisibility: string) => {
    if (!canEditProfile || !profile?.id) return;
    setSavingEducation(true);
    try {
      const updateArray = (arr: any[]) => arr.map((entry: any) => entry.id === item.id ? { ...entry, visibility: newVisibility } : entry);
      const updated = await saveProfile({
        education: updateArray(profile.education || []),
        courses: updateArray(profile.courses || []),
        certifications: updateArray(profile.certifications || []),
        licenses: updateArray((profile as any).licenses || []),
      } as any);
      setProfile(updated);
      setEducationVisibilityAnchor(null);
      setEducationVisibilityItem(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message || 'Failed to update visibility');
    } finally {
      setSavingEducation(false);
    }
  };

  const renderEducationItemRow = (item: any, type: 'education' | 'course' | 'certification' | 'license') => {
    return (
      <TableRow key={item.id} hover>
        {type === 'education' && (
          <>
            <TableCell>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{item.degree || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.fieldOfStudy || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.institution || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.startDate ? toDisplayDate(item.startDate, settings?.dateFormat) : '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.endDate ? toDisplayDate(item.endDate, settings?.dateFormat) : (item.current ? (t('education_current') || 'Currently') : '—')}</Typography>
            </TableCell>
            <TableCell>
              {item.current && <Chip label={t('education_current') || 'Current'} size="small" color="primary" />}
            </TableCell>
          </>
        )}
        {type === 'course' && (
          <>
            <TableCell>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{item.name || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.institution || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.completionDate ? toDisplayDate(item.completionDate, settings?.dateFormat) : '—'}</Typography>
            </TableCell>
          </>
        )}
        {(type === 'certification' || type === 'license') && (
          <>
            <TableCell>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{item.name || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.issuer || '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.issueDate ? toDisplayDate(item.issueDate, settings?.dateFormat) : '—'}</Typography>
            </TableCell>
            <TableCell>
              <Typography variant="body2">{item.expiryDate ? toDisplayDate(item.expiryDate, settings?.dateFormat) : '—'}</Typography>
            </TableCell>
          </>
        )}
        <TableCell>
          <Typography variant="body2" sx={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.description || '—'}
          </Typography>
        </TableCell>
        <TableCell>
          <Chip label={t(`visibility_${item.visibility}`) || t('visibility_private')} size="small" color={item.visibility === 'public' ? 'success' : item.visibility === 'hidden' ? 'error' : item.visibility === 'restricted' ? 'warning' : 'default'} />
        </TableCell>
        {canEditProfile && (
          <TableCell align="right">
            <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
              {item.fileUrl && (
                <>
                  <IconButton size="small" aria-label={t('view') || 'View'} onClick={() => window.open(item.fileUrl, '_blank')}>
                    <ViewIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" aria-label={t('download') || 'Download'} onClick={() => {
                    const a = document.createElement('a');
                    a.href = item.fileUrl;
                    a.download = item.fileName || 'download';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}>
                    <DownloadIcon fontSize="small" />
                  </IconButton>
                </>
              )}
              <IconButton size="small" aria-label={t('visibility') || 'Visibility'} onClick={(e) => { setEducationVisibilityAnchor(e.currentTarget); setEducationVisibilityItem(item); }}>
                <VisibilityRoundedIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" aria-label={t('edit') || 'Edit'} onClick={() => openEditEducation(type, item)}>
                <EditRoundedIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" color="error" aria-label={t('delete') || 'Delete'} onClick={() => { setEducationDeleteItem(item); setEducationDeleteConfirmOpen(true); }}>
                <DeleteRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          </TableCell>
        )}
      </TableRow>
    );
  };

  const renderEducationTable = (items: any[], type: 'education' | 'course' | 'certification' | 'license', emptyMessage: string) => {
    if (items.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {emptyMessage}
        </Typography>
      );
    }

    const sortState = eduSort[type] || { orderBy: 'name', direction: 'asc' as const };
    const getEduValue = (item: any): string => {
      const v = (k: string) => String(item?.[k] || '').toLowerCase();
      if (type === 'education') {
        switch (sortState.orderBy) {
          case 'degree': return v('degree');
          case 'fieldOfStudy': return v('fieldOfStudy');
          case 'institution': return v('institution');
          case 'startDate': return String(item?.startDate || '');
          case 'endDate': return String(item?.endDate || '');
          case 'status': return v('status');
          case 'description': return v('description');
          case 'visibility': return v('visibility');
          default: return v('institution');
        }
      }
      if (type === 'course') {
        switch (sortState.orderBy) {
          case 'name': return v('name');
          case 'provider': return v('provider');
          case 'completionDate': return String(item?.completionDate || '');
          case 'description': return v('description');
          case 'visibility': return v('visibility');
          default: return v('name');
        }
      }
      switch (sortState.orderBy) {
        case 'name': return v('name');
        case 'issuer': return v('issuer');
        case 'issueDate': return String(item?.issueDate || '');
        case 'expiryDate': return String(item?.expiryDate || '');
        case 'description': return v('description');
        case 'visibility': return v('visibility');
        default: return v('name');
      }
    };
    const sortedItems = [...items].sort((a, b) => {
      const av = getEduValue(a);
      const bv = getEduValue(b);
      if (av < bv) return sortState.direction === 'asc' ? -1 : 1;
      if (av > bv) return sortState.direction === 'asc' ? 1 : -1;
      return 0;
    });
    const sl = (id: string, label: React.ReactNode) => (
      <TableSortLabel active={sortState.orderBy === id} direction={sortState.orderBy === id ? sortState.direction : 'asc'} onClick={() => handleEduSort(type, id)}>
        {label}
      </TableSortLabel>
    );

    return (
      <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 760 }}>
          <TableHead>
            <TableRow>
              {type === 'education' && (
                <>
                  <TableCell>{sl('degree', t('educationLevel') || 'Degree')}</TableCell>
                  <TableCell>{sl('fieldOfStudy', t('fieldOfStudy') || 'Field of Study')}</TableCell>
                  <TableCell>{sl('institution', t('institution') || 'Institution')}</TableCell>
                  <TableCell>{sl('startDate', t('startDate') || 'Start Date')}</TableCell>
                  <TableCell>{sl('endDate', t('endDate') || 'End Date')}</TableCell>
                  <TableCell>{sl('status', t('status') || 'Status')}</TableCell>
                </>
              )}
              {type === 'course' && (
                <>
                  <TableCell>{sl('name', t('courses') || 'Course Name')}</TableCell>
                  <TableCell>{sl('provider', t('courseProvider') || 'Provider')}</TableCell>
                  <TableCell>{sl('completionDate', t('completionDate') || 'Completion Date')}</TableCell>
                </>
              )}
              {(type === 'certification' || type === 'license') && (
                <>
                  <TableCell>{sl('name', type === 'license' ? (t('licenses') || 'License') : (t('certifications') || 'Certification Name'))}</TableCell>
                  <TableCell>{sl('issuer', t('certificationIssuer') || 'Issuer')}</TableCell>
                  <TableCell>{sl('issueDate', t('certificationDate') || 'Issue Date')}</TableCell>
                  <TableCell>{sl('expiryDate', t('certificationExpiry') || 'Expiry Date')}</TableCell>
                </>
              )}
              <TableCell>{sl('description', t('education_description') || 'Description')}</TableCell>
              <TableCell>{sl('visibility', t('visibility') || 'Visibility')}</TableCell>
              {canEditProfile && <TableCell align="right">{t('documents_table_actions') || 'Actions'}</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {sortedItems.map((item) => renderEducationItemRow(item, type))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  const renderEducationTab = () => {
    const educationList = Array.isArray(profile?.education) ? profile.education : [];
    const coursesList = Array.isArray(profile?.courses) ? profile.courses : [];
    const certificationsList = Array.isArray(profile?.certifications) ? profile.certifications : [];
    const isLegal = profile?.type === 'legal';

    if (isLegal) {
      const licensesList = Array.isArray((profile as any)?.licenses) ? (profile as any).licenses : [];
      return (
        <Box sx={{ py: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('licenses') || 'Licenses'}
            </Typography>
            {canEditProfile && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openAddEducation('license')} size="small">
                {t('profile_add_license') || 'Add License'}
              </Button>
            )}
          </Box>
          {renderEducationTable(licensesList, 'license', t('noLicenses') || 'No licenses.')}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, mt: 4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('certifications') || 'Certifications'}
            </Typography>
            {canEditProfile && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openAddEducation('certification')} size="small">
                {t('profile_add_certification') || 'Add Certification'}
              </Button>
            )}
          </Box>
          {renderEducationTable(certificationsList, 'certification', t('noCertifications') || 'No certifications.')}
        </Box>
      );
    }

    return (
      <Box sx={{ py: 2 }}>
        <Tabs
          value={educationTabValue}
          onChange={(_, newValue) => setEducationTabValue(newValue)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label={t('education') || 'Education'} sx={{ minWidth: { xs: 'auto', sm: 120 } }} />
          <Tab label={t('courses') || 'Courses'} sx={{ minWidth: { xs: 'auto', sm: 120 } }} />
          <Tab label={t('certifications') || 'Certifications'} sx={{ minWidth: { xs: 'auto', sm: 120 } }} />
        </Tabs>

        <TabPanel value={educationTabValue} index={0}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('education') || 'Education'}
            </Typography>
            {canEditProfile && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openAddEducation('education')} size="small">
                {t('profile_add_education') || 'Add Education'}
              </Button>
            )}
          </Box>
          {renderEducationTable(educationList, 'education', t('noEducation') || 'No education records.')}
        </TabPanel>

        <TabPanel value={educationTabValue} index={1}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('courses') || 'Courses'}
            </Typography>
            {canEditProfile && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openAddEducation('course')} size="small">
                {t('profile_add_course') || 'Add Course'}
              </Button>
            )}
          </Box>
          {renderEducationTable(coursesList, 'course', t('noCourses') || 'No courses.')}
        </TabPanel>

        <TabPanel value={educationTabValue} index={2}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('certifications') || 'Certifications'}
            </Typography>
            {canEditProfile && (
              <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => openAddEducation('certification')} size="small">
                {t('profile_add_certification') || 'Add Certification'}
              </Button>
            )}
          </Box>
          {renderEducationTable(certificationsList, 'certification', t('noCertifications') || 'No certifications.')}
        </TabPanel>
      </Box>
    );
  };

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3, md: 4 } }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {t('profile_updated_successfully') || 'Profile updated successfully'}
          </Alert>
        )}

        {canEditProfile && (
          <Box sx={{ mb: { xs: 2, sm: 3 } }}>
            <CoverUploadDialog
              open={coverDialogOpen}
              onClose={() => setCoverDialogOpen(false)}
              onUpload={handleCoverUpload}
              onDelete={handleCoverDelete}
              currentCoverUrl={profile?.coverImageUrl}
            />
          </Box>
        )}

        <ProfileHeader
          profile={profile}
          plan={plan}
          isOwnProfile={isOwnProfile}
          isAdmin={isAdmin}
          isFollowing={isFollowing}
          anchorEl={anchorEl}
          makingCv={makingCv}
          onFollow={handleFollow}
          onMenuClick={handleMenuClick}
          onMenuClose={handleMenuClose}
          onMakeCv={handleMakeCv}
          onAvatarDialogOpen={() => setAvatarDialogOpen(true)}
          onCoverDialogOpen={() => setCoverDialogOpen(true)}
          avatarDialogOpen={avatarDialogOpen}
          onAvatarDialogClose={() => setAvatarDialogOpen(false)}
        />

        <Card>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => setTabValue(newValue)}
              variant="scrollable"
              allowScrollButtonsMobile
              aria-label="profile tabs"
            >
              <Tab label={t('profile_personal_info') || 'Personal Information'} />
              <Tab label={t('profile_experience_tab', { count: userProjects.length + userActivities.length }) || 'Experience'} />
              <Tab label={t('profile_resources_tab', { count: userResources.length }) || 'Resources'} />
              <Tab label={t('profile_tasks_tab', { count: userTasks.length }) || 'Tasks'} />
              <Tab label={t('documents_section')} />
              <Tab label={profile?.type === 'legal' ? (t('profile_licenses_certificates_tab') || 'Licenses & Certificates') : (t('profile_education_tab') || 'Education & Certifications')} />
              {profile?.type === 'legal' && (
                <Tab label={t('profile_team_tab') || 'Team'} />
              )}
            </Tabs>
          </Box>
          <Divider />
          <TabPanel value={tabValue} index={0}>
            {renderPersonalInfoTab()}
          </TabPanel>
          <TabPanel value={tabValue} index={1}>
            {renderExperienceTab()}
          </TabPanel>
          <TabPanel value={tabValue} index={2}>
            {renderResourcesTab()}
          </TabPanel>
          <TabPanel value={tabValue} index={3}>
            {renderTasksTab()}
          </TabPanel>
          <TabPanel value={tabValue} index={4}>
            {renderDocumentsTab()}
          </TabPanel>
          <TabPanel value={tabValue} index={5}>
            {renderEducationTab()}
          </TabPanel>
          {profile?.type === 'legal' && (
            <TabPanel value={tabValue} index={6}>
              {renderTeamTab()}
            </TabPanel>
          )}
        </Card>

          {/* Add Document Dialog */}
          <Dialog
            open={showAddDocument}
            onClose={resetDocumentDialog}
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
                    size="small"
                    label={t('document_title') || 'Document Title'}
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    value={documentTitle}
                    onChange={(e) => setDocumentTitle(e.target.value)}
                    placeholder={t('document_title_placeholder') || 'Enter document title'}
                  />
                </Box>
                <Box sx={{ mb: 2 }}>
                  <TextField
                    size="small"
                    label={t('document_description') || 'Description'}
                    fullWidth
                    multiline
                    rows={2}
                    InputLabelProps={{ shrink: true }}
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder={t('document_description_placeholder') || 'Enter document description'}
                  />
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
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={resetDocumentDialog} disabled={savingDocument}>
                {t('cancel')}
              </Button>
              <Button onClick={handleAddDocument} variant="contained" disabled={savingDocument}>
                {savingDocument ? t('savingEllipsis') : t('save')}
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog open={showCvDialog} onClose={() => setShowCvDialog(false)} maxWidth="xs" fullWidth>
            <DialogTitle>{t('profile_select_cv_format') || 'Select CV Format'}</DialogTitle>
            <DialogContent>
              <FormControl fullWidth size="small" sx={{ mt: 1 }}>
                <InputLabel shrink>{t('profile_cv_format') || 'Format'}</InputLabel>
                <Select
                  value={cvFormat}
                  label={t('profile_cv_format') || 'Format'}
                  onChange={(e) => setCvFormat(e.target.value as 'pdf' | 'word')}
                >
                  <MenuItem value="pdf">{t('profile_cv_format_pdf') || 'PDF'}</MenuItem>
                  <MenuItem value="word">{t('profile_cv_format_word') || 'Word'}</MenuItem>
                </Select>
              </FormControl>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowCvDialog(false)}>{t('cancel') || 'Cancel'}</Button>
              <Button onClick={handleGenerateCv} variant="contained" disabled={makingCv}>
                {makingCv ? t('profile_generating_cv') || 'Generating...' : (t('profile_generate') || 'Generate')}
              </Button>
            </DialogActions>
          </Dialog>

        <ConfirmDeleteDialog
          open={deleteConfirmOpen}
          onClose={() => {
            setDeleteConfirmOpen(false);
            setDocumentToDelete(null);
          }}
          onConfirm={handleDeleteDocumentConfirm}
          title={t('confirmDeleteTitle') || 'Confirm Delete'}
          message={t('confirmDelete') || 'Are you sure you want to delete this document? This action cannot be undone.'}
          loading={deleteLoading}
          entityName={documentToDelete?.name}
        />
        <Dialog open={showEducationDialog} onClose={() => setShowEducationDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle>
            {editingEducationItem
              ? (editingEducationType === 'education'
                ? t('profile_edit_education') || 'Edit Education'
                : editingEducationType === 'course'
                  ? t('profile_edit_course') || 'Edit Course'
                  : editingEducationType === 'license'
                    ? t('profile_edit_license') || 'Edit License'
                    : t('profile_edit_certification') || 'Edit Certification')
              : (editingEducationType === 'education'
                ? t('profile_add_education') || 'Add Education'
                : editingEducationType === 'course'
                  ? t('profile_add_course') || 'Add Course'
                  : editingEducationType === 'license'
                    ? t('profile_add_license') || 'Add License'
                    : t('profile_add_certification') || 'Add Certification')}
          </DialogTitle>
          <DialogContent>
            <Box sx={{ pt: 2 }}>
              {editingEducationType === 'education' && (
                <>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('educationLevel') || 'Degree'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.degree}
                      onChange={(e) => setEducationForm({ ...educationForm, degree: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('fieldOfStudy') || 'Field of Study'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.fieldOfStudy}
                      onChange={(e) => setEducationForm({ ...educationForm, fieldOfStudy: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('institution') || 'Institution'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.institution}
                      onChange={(e) => setEducationForm({ ...educationForm, institution: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <DateInputL10n
                      label={t('startDate') || 'Start Date'}
                      value={educationForm.startDate}
                      onChange={(val) => setEducationForm({ ...educationForm, startDate: val || '' })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <DateInputL10n
                      label={t('endDate') || 'End Date'}
                      value={educationForm.endDate}
                      onChange={(val) => setEducationForm({ ...educationForm, endDate: val || '' })}
                      disabled={educationForm.current}
                    />
                  </Box>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={educationForm.current}
                        onChange={(e) => setEducationForm({ ...educationForm, current: e.target.checked })}
                      />
                    }
                    label={t('education_current') || 'Currently studying'}
                  />
                  <Box sx={{ mb: 2, mt: 2 }}>
                    <TextField
                      size="small"
                      label={t('education_description') || 'Description'}
                      fullWidth
                      multiline
                      rows={2}
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.description}
                      onChange={(e) => setEducationForm({ ...educationForm, description: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <FormControl fullWidth size="small">
                      <InputLabel shrink>{t('visibility') || 'Visibility'}</InputLabel>
                      <Select
                        value={educationForm.visibility}
                        label={t('visibility') || 'Visibility'}
                        onChange={(e) => setEducationForm({ ...educationForm, visibility: e.target.value })}
                      >
                        <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
                        <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
                        <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
                        <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <input
                      accept="image/*,.pdf"
                      id="education-file-input"
                      type="file"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setEducationFile(file);
                        setEducationFileName(file ? file.name : '');
                      }}
                    />
                    <label htmlFor="education-file-input">
                      <Button variant="outlined" component="span" fullWidth startIcon={<AddRoundedIcon />}>
                        {educationFileName || t('select_file') || 'Select file'}
                      </Button>
                    </label>
                  </Box>
                </>
              )}
              {editingEducationType === 'course' && (
                <>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('courses') || 'Course Name'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.name}
                      onChange={(e) => setEducationForm({ ...educationForm, name: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('courseProvider') || 'Provider / Institution'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.institution}
                      onChange={(e) => setEducationForm({ ...educationForm, institution: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <DateInputL10n
                      label={t('completionDate') || 'Completion Date'}
                      value={educationForm.completionDate}
                      onChange={(val) => setEducationForm({ ...educationForm, completionDate: val || '' })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      label={t('education_description') || 'Description'}
                      fullWidth
                      multiline
                      rows={2}
                      value={educationForm.description}
                      onChange={(e) => setEducationForm({ ...educationForm, description: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <FormControl fullWidth size="small">
                      <InputLabel shrink>{t('visibility') || 'Visibility'}</InputLabel>
                      <Select
                        value={educationForm.visibility}
                        label={t('visibility') || 'Visibility'}
                        onChange={(e) => setEducationForm({ ...educationForm, visibility: e.target.value })}
                      >
                        <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
                        <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
                        <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
                        <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
                      </Select>
                    </FormControl>
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <input
                      accept="image/*,.pdf"
                      id="course-file-input"
                      type="file"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setEducationFile(file);
                        setEducationFileName(file ? file.name : '');
                      }}
                    />
                    <label htmlFor="course-file-input">
                      <Button variant="outlined" component="span" fullWidth startIcon={<AddRoundedIcon />}>
                        {educationFileName || t('select_file') || 'Select file'}
                      </Button>
                    </label>
                  </Box>
                </>
              )}
              {(editingEducationType === 'certification' || editingEducationType === 'license') && (
                <>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={editingEducationType === 'license' ? (t('licenses') || 'License') : (t('certifications') || 'Certification Name')}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.name}
                      onChange={(e) => setEducationForm({ ...educationForm, name: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <TextField
                      size="small"
                      label={t('certificationIssuer') || 'Issuer'}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={educationForm.issuer}
                      onChange={(e) => setEducationForm({ ...educationForm, issuer: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <DateInputL10n
                      label={t('certificationDate') || 'Issue Date'}
                      value={educationForm.issueDate}
                      onChange={(val) => setEducationForm({ ...educationForm, issueDate: val || '' })}
                    />
                  </Box>
                  <Box sx={{ mb: 2 }}>
                    <DateInputL10n
                      label={t('certificationExpiry') || 'Expiry Date'}
                      value={educationForm.expiryDate}
                      onChange={(val) => setEducationForm({ ...educationForm, expiryDate: val || '' })}
                    />
                   </Box>
                   <Box sx={{ mb: 2 }}>
                     <TextField
                       size="small"
                       label={t('education_description') || 'Description'}
                       fullWidth
                       multiline
                       rows={2}
                       InputLabelProps={{ shrink: true }}
                       value={educationForm.description}
                       onChange={(e) => setEducationForm({ ...educationForm, description: e.target.value })}
                     />
                   </Box>
                   <Box sx={{ mb: 2 }}>
                  <FormControl fullWidth size="small">
                       <InputLabel shrink>{t('visibility') || 'Visibility'}</InputLabel>
                       <Select
                         value={educationForm.visibility}
                         label={t('visibility') || 'Visibility'}
                         onChange={(e) => setEducationForm({ ...educationForm, visibility: e.target.value })}
                       >
                         <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
                         <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
                         <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
                         <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
                       </Select>
                     </FormControl>
                   </Box>
                   <Box sx={{ mb: 2 }}>
                     <input
                       accept="image/*,.pdf"
                       id="certification-file-input"
                      type="file"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setEducationFile(file);
                        setEducationFileName(file ? file.name : '');
                      }}
                    />
                    <label htmlFor="certification-file-input">
                      <Button variant="outlined" component="span" fullWidth startIcon={<AddRoundedIcon />}>
                        {educationFileName || t('select_file') || 'Select file'}
                      </Button>
                    </label>
                  </Box>
                </>
              )}
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowEducationDialog(false)} disabled={savingEducation}>
              {t('cancel') || 'Cancel'}
            </Button>
            {editingEducationItem && (
              <Button
                color="error"
                onClick={() => {
                  setEducationDeleteItem(editingEducationItem);
                  setEducationDeleteConfirmOpen(true);
                }}
                disabled={savingEducation}
              >
                {t('delete') || 'Delete'}
              </Button>
            )}
            <Button onClick={handleSaveEducation} variant="contained" disabled={savingEducation}>
              {savingEducation ? (t('savingEllipsis') || 'Saving...') : (t('save') || 'Save')}
            </Button>
          </DialogActions>
        </Dialog>
        <ConfirmDeleteDialog
          open={educationDeleteConfirmOpen}
          onClose={() => { setEducationDeleteConfirmOpen(false); setEducationDeleteItem(null); }}
          onConfirm={handleDeleteEducation}
          title={t('confirmDeleteTitle') || 'Confirm Delete'}
          message={t('confirmDelete') || 'Are you sure you want to delete this entry? This action cannot be undone.'}
          loading={savingEducation}
          entityName={educationDeleteItem ? ('name' in educationDeleteItem ? educationDeleteItem.name : educationDeleteItem.degree) : '-'}
        />
        <Menu
          anchorEl={educationVisibilityAnchor}
          open={Boolean(educationVisibilityAnchor)}
          onClose={() => { setEducationVisibilityAnchor(null); setEducationVisibilityItem(null); }}
        >
          <MenuItem onClick={() => { if (educationVisibilityItem) handleEducationVisibilityChange(educationVisibilityItem, 'private'); }}>{t('private') || 'Private'}</MenuItem>
          <MenuItem onClick={() => { if (educationVisibilityItem) handleEducationVisibilityChange(educationVisibilityItem, 'public'); }}>{t('public') || 'Public'}</MenuItem>
          <MenuItem onClick={() => { if (educationVisibilityItem) handleEducationVisibilityChange(educationVisibilityItem, 'restricted'); }}>{t('restricted') || 'Restricted'}</MenuItem>
          <MenuItem onClick={() => { if (educationVisibilityItem) handleEducationVisibilityChange(educationVisibilityItem, 'hidden'); }}>{t('hidden') || 'Hidden'}</MenuItem>
        </Menu>
        <Dialog open={resourceDialogOpen} onClose={() => setResourceDialogOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle>{editingResource ? (t('profile_edit_resource') || 'Edit Resource') : (t('profile_add_resource') || 'Add Resource')}</DialogTitle>
          <DialogContent>
            <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                size="small"
                label={t('title') || 'Title'}
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={resourceForm.title}
                onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              />
              <TextField
                size="small"
                label={t('resources_description') || 'Description'}
                fullWidth
                multiline
                rows={3}
                InputLabelProps={{ shrink: true }}
                value={resourceForm.description}
                onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
              />
              <TextField
                size="small"
                label={t('resources_type') || 'Type'}
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={resourceForm.type}
                onChange={(e) => setResourceForm({ ...resourceForm, type: e.target.value })}
              />
              <TextField
                size="small"
                label={t('resources_status') || 'Status'}
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={resourceForm.status}
                onChange={(e) => setResourceForm({ ...resourceForm, status: e.target.value })}
              />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setResourceDialogOpen(false)} disabled={savingResource}>{t('cancel') || 'Cancel'}</Button>
            <Button onClick={handleSaveResource} variant="contained" disabled={savingResource}>
              {savingResource ? (t('savingEllipsis') || 'Saving...') : (t('save') || 'Save')}
            </Button>
          </DialogActions>
        </Dialog>
        <ConfirmDeleteDialog
          open={resourceDeleteConfirmOpen}
          onClose={() => { setResourceDeleteConfirmOpen(false); setResourceToDelete(null); }}
          onConfirm={handleDeleteResourceConfirm}
          title={t('confirmDeleteTitle') || 'Confirm Delete'}
          message={t('confirmDelete') || 'Are you sure you want to delete this resource? This action cannot be undone.'}
          loading={savingResource}
          entityName={resourceToDelete?.title || resourceToDelete?.resourcename || resourceToDelete?.name || '-'}
        />
        <TaskEditDialog
          open={taskDialogOpen}
          onClose={() => setTaskDialogOpen(false)}
          title={editingTask ? (t('profile_edit_task') || 'Edit Task') : (t('profile_add_task') || 'Add Task')}
          value={taskForm}
          onChange={(patch) => setTaskForm((prev) => ({ ...prev, ...patch }))}
          onSave={handleSaveTask}
          saving={savingTask}
          assigneeOptions={allUsers}
          showAssignees
        />
        <ConfirmDeleteDialog
          open={taskDeleteConfirmOpen}
          onClose={() => { setTaskDeleteConfirmOpen(false); setTaskToDelete(null); }}
          onConfirm={handleDeleteTaskConfirm}
          title={t('confirmDeleteTitle') || 'Confirm Delete'}
          message={t('confirmDelete') || 'Are you sure you want to delete this task? This action cannot be undone.'}
          loading={savingTask}
          entityName={String(taskToDelete?.title || taskToDelete?.name || '-')}
        />
      </Box>
    </Container>
  );
};

const ExperienceItem = React.memo(function ExperienceItem({ exp, editing, editText, startDate, endDate, saving, onStartEdit, onChangeText, onStartDateChange, onEndDateChange, onSave, onCancel, t, inputRef: externalInputRef, isOwnProfile }: any) {
  const achievementsText = typeof exp.description === 'string' ? exp.description.trim() : '';
  const inLabel = exp.type === 'project' ? t('profile_in_project') || 'in project' : t('profile_in_activity') || 'in activity';
  const asLabel = t('profile_as_role', { role: exp.userRole }) || 'as {{role}}';
  const fromLabel = t('profile_from_date') || 'from';
  const toLabel = t('profile_to_date') || 'to';
  const achievementsLabel = t('profile_achievements') || 'Achievements and notes';
  const presentLabel = t('profile_present') || 'present';
  const isEndInFuture = (() => {
    if (!exp.endDateRaw) return false;
    const end = new Date(exp.endDateRaw);
    if (isNaN(end.getTime())) return false;
    return end > new Date();
  })();
  const endDateDisplay = isEndInFuture ? presentLabel : exp.endDate;
  const internalRef = React.useRef<HTMLInputElement>(null);
  const inputRef = externalInputRef || internalRef;
  React.useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editing, inputRef]);
  const handleChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onChangeText(e.target.value);
  }, [onChangeText]);
  const hasAchievements = !!achievementsText;
  return (
    <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Avatar sx={{ bgcolor: exp.type === 'project' ? 'primary.main' : 'secondary.main', width: 40, height: 40 }}>
          {exp.type === 'project' ? <ProjectIcon fontSize="small" /> : <ActivityIcon fontSize="small" />}
        </Avatar>
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, flex: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: hasAchievements ? 1 : 0 }}>
          <Typography variant="body2" color="text.secondary">
            {inLabel} {' '}
            {`"`}
            {exp?.entity?.id && (exp.type === 'project' || exp.type === 'activity') ? (
              <Link
                component={RouterLink}
                to={exp.type === 'project' ? `/projects/${exp.entity.id}` : `/activities/${exp.entity.id}`}
                underline="hover"
                color="inherit"
                sx={{ fontWeight: 600 }}
              >
                {exp.title}
              </Link>
            ) : (
              <Typography component="span" sx={{ fontWeight: 600 }}>{exp.title}</Typography>
            )}
            {`"`}
            {' '}{asLabel}{' '}
            {exp.startDate && (
              <>
                {' '}{fromLabel}{' '}{`"`}
                <Typography component="span" sx={{ fontWeight: 600 }}>{exp.startDate}</Typography>
                {`"`}
              </>
            )}
            {endDateDisplay && (
              <>
                {' '}{toLabel}{' '}{`"`}
                <Typography component="span" sx={{ fontWeight: 600 }}>{endDateDisplay}</Typography>
                {`"`}
              </>
            )}
            .
          </Typography>
          {isOwnProfile && !editing && (
            <Button size="small" variant="text" onClick={() => onStartEdit(exp)}>
              {t('edit') || 'Edit'}
            </Button>
          )}
        </Box>
        {editing ? (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {achievementsLabel}:
            </Typography>
            <TextField
              size="small"
              multiline
              minRows={2}
              fullWidth
              value={editText}
              onChange={handleChange}
              sx={{ mb: 2 }}
              inputRef={inputRef}
            />
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} sm={6}>
                <DateInputL10n
                  label={fromLabel}
                  value={startDate || undefined}
                  onChange={(val: any) => onStartDateChange(val || '')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <DateInputL10n
                  label={toLabel}
                  value={endDate || undefined}
                  onChange={(val: any) => onEndDateChange(val || '')}
                />
              </Grid>
            </Grid>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
              <Button size="small" variant="contained" disabled={saving} onClick={() => onSave(exp)}>
                {saving ? <CircularProgress size={16} /> : t('save') || 'Save'}
              </Button>
              <Button size="small" variant="outlined" disabled={saving} onClick={onCancel}>
                {t('cancel') || 'Cancel'}
              </Button>
            </Box>
          </Box>
        ) : (
          hasAchievements ? (
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0, lineHeight: 1.6 }}>
                {achievementsLabel}:
              </Typography>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <ExpandableText text={achievementsText} variant="body2" color="text.secondary" />
              </Box>
            </Box>
          ) : null
        )}
      </Paper>
    </Box>
  );
});

export default UserProfilePage;
