import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { normalizeAvatarUrl } from '@/utils/api';
import { getUserDisplayName } from '@/utils/userDisplayName';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import authService from '../../auth/services/auth.service';
import adminService from '../services/admin.service';
import {
  Box,
  Container,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
  Chip,
  Avatar,
  InputAdornment,
  Divider,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  PersonAdd as PersonAddIcon,
  Block as BlockIcon,
  ArrowBack as ArrowBackIcon,
  LockReset as LockResetIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@mui/icons-material';
import { formatDateTime, toDisplayDate } from '../../../utils/date';
import { PhoneDisplay } from '@/components/common/PhoneDisplay';
import { useUserStore } from '../../../features/users/store/user.store';
import PhoneInput, { COUNTRY_CODES } from '@/components/common/PhoneInput';

interface User {
  id: string;
  email: string;
  phone?: string;
  username?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  role: string;
  type?: string;
  status?: string;
  profile_visibility?: string;
  avatar_url?: string;
  avatar?: string;
  created_at?: string;
  last_login_at?: string | null;
  force_password_reset?: boolean;
}

const AdminUsers: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { user: currentUser } = useAuth();
  const { settings } = useUserStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [orderBy, setOrderBy] = useState<string>('displayName');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('asc');

  const handleRequestSort = (property: string) => {
    const isAsc = orderBy === property && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };

  const sortedUsers = useMemo(() => {
    const getValue = (u: User): string | number => {
      switch (orderBy) {
        case 'displayName': return getUserDisplayName(u, '').toLowerCase();
        case 'userType': return (u.type || '').toLowerCase();
        case 'last_login_at': return u.last_login_at || '';
        case 'email': return (u.email || '').toLowerCase();
        case 'phone': return (u.phone || '').toLowerCase();
        case 'role': return (u.role || '').toLowerCase();
        case 'profile_visibility': return (u.profile_visibility || '').toLowerCase();
        case 'force_password_reset': return u.force_password_reset ? 1 : 0;
        case 'status': return (u.status || '').toLowerCase();
        case 'created_at': return u.created_at || '';
        default: return '';
      }
    };
    return [...users].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return orderDirection === 'asc' ? -1 : 1;
      if (av > bv) return orderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [users, orderBy, orderDirection]);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCountryCode, setEditCountryCode] = useState('+98');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserIdentifier, setNewUserIdentifier] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserRole, setNewUserRole] = useState('user');
  const [creating, setCreating] = useState(false);
  const [statusUser, setStatusUser] = useState<User | null>(null);
  const [statusConfirm, setStatusConfirm] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [passwordUser, setPasswordUser] = useState<User | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const handleAddUserOpen = () => {
    setNewUserIdentifier('');
    setNewUserPassword('');
    setNewUserName('');
    setNewUserUsername('');
    setNewUserRole('user');
    setShowNewUserPassword(false);
    setAddUserOpen(true);
  };

  const isEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  const isPhone = (val: string) => /^\+?[\d\s\-()]{7,15}$/.test(val.trim());

  const handleCreateUser = async () => {
    const identifier = newUserIdentifier.trim();
    if (!identifier) {
      setError(t('admin_users_email_or_phone_required') || 'لطفاً ایمیل یا شماره موبایل را وارد کنید');
      return;
    }
    if (!isEmail(identifier) && !isPhone(identifier)) {
      setError(t('admin_users_invalid_email_or_phone') || 'ایمیل یا شماره موبایل نامعتبر است');
      return;
    }
    setCreating(true);
    setError('');
    try {
      await authService.createUser({
        ...(isEmail(identifier) ? { email: identifier } : {}),
        ...(isPhone(identifier) ? { phone: identifier } : {}),
        password: newUserPassword || undefined,
        name: newUserName || undefined,
        username: newUserUsername || undefined,
        role: newUserRole,
      });
      setSuccess(t('admin_users_user_created') || 'کاربر با موفقیت ایجاد شد');
      setAddUserOpen(false);
      loadUsers(searchQuery);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_create_user') || 'ایجاد کاربر ناموفق بود');
    } finally {
      setCreating(false);
    }
  };

  const loadUsers = useCallback(async (query: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await adminService.getUsers({ search: query || undefined, page: 1, size: 20 });
      setUsers(response.data.map((user) => ({
        ...user,
        email: user.email || '',
        role: user.role || 'user',
      })));
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_load_users') || 'بارگذاری کاربران ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadUsers('');
  }, [loadUsers]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadUsers(searchQuery);
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery, loadUsers]);

  const handleEditClick = (user: User) => {
    setEditUser(user);
    setEditRole(user.role || 'user');
    setEditName(user.name || user.username || '');
    setEditEmail(user.email && !user.email.endsWith('@phone.local') ? user.email : '');
    const rawPhone = user.phone || (user.email && user.email.endsWith('@phone.local') ? user.email.replace(/@phone\.local$/, '') : '');
    
    let countryCode = '+98';
    let phoneNumber = rawPhone.replace(/\D/g, '');
    const supportedCountryCode = COUNTRY_CODES
      .map((item) => item.split(' ')[0])
      .sort((a, b) => b.length - a.length)
      .find((code) => rawPhone.startsWith(code));

    if (supportedCountryCode) {
      countryCode = supportedCountryCode;
      phoneNumber = rawPhone.slice(supportedCountryCode.length).replace(/\D/g, '');
    } else if (rawPhone.startsWith('+')) {
      const match = rawPhone.match(/^(\+\d{1,4})[\s-]*(.*)$/);
      if (match) {
        countryCode = match[1];
        phoneNumber = match[2].replace(/\D/g, '');
      }
    }
    if (countryCode === '+98' && phoneNumber.startsWith('0')) {
      phoneNumber = phoneNumber.slice(1);
    }
    
    setEditCountryCode(countryCode);
    setEditPhone(phoneNumber);
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    setSaving(true);
    setError('');
    try {
      const updateData: { name: string; role: string; email?: string; phone?: string } = {
        name: editName,
        role: editRole,
      };
      if (editEmail && editEmail.trim()) {
        updateData.email = editEmail;
      }
      const phoneValue = editPhone ? `${editCountryCode}${editPhone.replace(/[^\d]/g, '')}` : '';
      if (phoneValue) {
        updateData.phone = phoneValue;
      }
      await adminService.updateUser(editUser.id, updateData);
      setSuccess(t('admin_users_user_updated') || 'کاربر با موفقیت به‌روزرسانی شد');
      setEditUser(null);
      loadUsers(searchQuery);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_update_user') || 'به‌روزرسانی کاربر ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (user: User) => {
    if (user.id === currentUser?.id) {
      setError(t('admin_users_cannot_delete_own') || 'نمی‌توانید اکانت خود را حذف کنید');
      return;
    }
    setUserToDelete(user);
    setDeleteConfirm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete) return;
    setDeletingId(userToDelete.id);
    setError('');
    try {
      await adminService.deleteUser(userToDelete.id);
      setSuccess(t('admin_users_user_deleted') || 'کاربر با موفقیت حذف شد');
      setDeleteConfirm(false);
      setUserToDelete(null);
      loadUsers(searchQuery);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_delete_user') || 'حذف کاربر ناموفق بود');
    } finally {
      setDeletingId(null);
    }
  };

  const handleStatusClick = (user: User) => {
    setStatusUser(user);
    setStatusConfirm(true);
  };

  const handleStatusConfirm = async () => {
    if (!statusUser) return;
    const newStatus = statusUser.status === 'disabled' ? 'active' : 'disabled';
    setStatusSaving(true);
    setError('');
    try {
      await adminService.updateUser(statusUser.id, { status: newStatus });
      setSuccess(newStatus === 'active' ? (t('admin_users_user_enabled') || 'کاربر فعال شد') : (t('admin_users_user_disabled') || 'کاربر غیرفعال شد'));
      setStatusConfirm(false);
      setStatusUser(null);
      loadUsers(searchQuery);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_update_user_status') || 'به‌روزرسانی وضعیت کاربر ناموفق بود');
    } finally {
      setStatusSaving(false);
    }
  };

  const handlePasswordClick = (user: User) => {
    setPasswordUser(user);
    setNewPassword('');
    setShowNewPassword(false);
    setPasswordOpen(true);
  };

  const handlePasswordConfirm = async () => {
    if (!passwordUser) return;
    if (!newPassword || newPassword.length < 6) {
      setError(t('admin_users_password_min_length') || 'رمز عبور باید حداقل ۶ کاراکتر باشد');
      return;
    }
    setPasswordSaving(true);
    setError('');
    try {
      await adminService.resetUserPassword(passwordUser.id, newPassword);
      setSuccess(t('admin_users_password_reset_for') || 'رمز عبور برای با موفقیت بازنشانی شد');
      setPasswordOpen(false);
      setPasswordUser(null);
      setNewPassword('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : '') || t('admin_users_failed_to_reset_password') || 'بازنشانی رمز عبور ناموفق بود');
    } finally {
      setPasswordSaving(false);
    }
  };

  const getRoleColor = (role: string) => {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'error';
      case 'user':
      default:
        return 'default';
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'success';
      case 'disabled':
        return 'error';
      case 'inactive':
        return 'default';
      case 'pending':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getVisibilityLabel = (visibility?: string) => {
    switch (visibility) {
      case 'public':
        return t('admin_users_visibility_public');
      case 'private':
        return t('admin_users_visibility_private');
      case 'friends':
      case 'contacts_only':
        return t('admin_users_visibility_friends');
      default:
        return t('admin_users_visibility_unknown');
    }
  };

  const getVisibilityColor = (visibility?: string): 'success' | 'default' | 'info' | 'warning' => {
    switch (visibility) {
      case 'public':
        return 'success';
      case 'private':
        return 'default';
      case 'friends':
      case 'contacts_only':
        return 'info';
      default:
        return 'warning';
    }
  };

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1, sm: 2 } }}>
          <IconButton onClick={() => navigate('/settings')} aria-label={t('back') || 'بازگشت'} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {t('admin_users_title') || 'مدیریت کاربران'}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {t('admin_users_subtitle') || 'مدیریت کاربران، نقش‌ها و دسترسی‌ها'}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ mb: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={t('admin_users_search_placeholder') || 'جستجوی کاربران بر اساس نام، ایمیل یا نام کاربری...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputLabelProps={{ shrink: true }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <ManageSearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 250 } }}
              inputProps={{ autoComplete: 'off' }}
            />
            <Button
              variant="contained"
              startIcon={<PersonAddIcon fontSize="small" />}
              onClick={handleAddUserOpen}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              {t('admin_users_add_user') || 'افزودن کاربر'}
            </Button>
          </Box>
        </Paper>

        <Paper>
          {isMobile ? (
            <>
              {loading ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4 }}>
                  <CircularProgress size={32} />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {t('loading') || 'بارگذاری...'}
                  </Typography>
                </Box>
              ) : sortedUsers.length === 0 ? (
                <Box sx={{ py: 5, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('admin_users_no_users') || 'کاربری یافت نشد'}
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {sortedUsers.map((user) => (
                    <Paper key={user.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Avatar
                          src={normalizeAvatarUrl(user.avatar_url || user.avatar, user.id)}
                          sx={{ width: 32, height: 32, cursor: 'pointer' }}
                          onClick={() => navigate(`/users/${user.id}`)}
                        >
                          {getUserDisplayName(user, '-')[0]}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                          <Typography
                            variant="body2"
                            fontWeight={600}
                            sx={{ color: 'primary.main', textDecoration: 'underline', cursor: 'pointer', wordBreak: 'break-word' }}
                            onClick={() => navigate(`/users/${user.id}`)}
                          >
                            {getUserDisplayName(user, '-')}
                          </Typography>
                        </Box>
                        <Chip label={t(`role_${user.role}`) || user.role} color={getRoleColor(user.role)} size="small" />
                      </Box>
                      <Divider sx={{ mb: 1.5 }} />
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.75, alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{t('admin_users_email') || 'ایمیل'}</Typography>
                        <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
                          {user.email && !user.email.endsWith('@phone.local') ? user.email : '-'}
                        </Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_phone') || 'شماره موبایل'}</Typography>
                        <PhoneDisplay
                          phone={user.phone || (user.email && user.email.endsWith('@phone.local') ? user.email.replace(/@phone\.local$/, '') : undefined)}
                          variant="body2"
                        />

                        <Typography variant="caption" color="text.secondary">{t('auth_user_type') || 'نوع کاربر'}</Typography>
                        <Typography variant="body2">
                          {user.type === 'legal'
                            ? (t('auth_user_type_legal') || 'حقوقی')
                            : user.type === 'individual'
                              ? (t('auth_user_type_individual') || 'حقیقی')
                              : '-'}
                        </Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_account_visibility')}</Typography>
                        <Box><Chip label={getVisibilityLabel(user.profile_visibility)} color={getVisibilityColor(user.profile_visibility)} size="small" /></Box>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_force_password_reset')}</Typography>
                        <Typography variant="body2">{user.force_password_reset ? t('yes') : t('no')}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_status') || 'وضعیت'}</Typography>
                        <Box>
                          {user.status ? (
                            <Chip label={t(`status_${user.status}`) || user.status} color={getStatusColor(user.status)} size="small" />
                          ) : '—'}
                        </Box>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_last_login') || 'آخرین ورود'}</Typography>
                        <Typography variant="body2">{user.last_login_at ? formatDateTime(user.last_login_at, settings?.dateFormat) : '-'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_users_created_at') || 'تاریخ ایجاد'}</Typography>
                        <Typography variant="body2">{user.created_at ? toDisplayDate(user.created_at, settings?.dateFormat) : '—'}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end', mt: 1 }}>
                        <IconButton size="small" color="primary" onClick={() => handleEditClick(user)} aria-label={t('edit') || 'ویرایش'}>
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="secondary"
                          onClick={() => handlePasswordClick(user)}
                          disabled={user.id === currentUser?.id}
                          aria-label={t('reset_password') || 'بازنشانی رمز عبور'}
                          title={t('reset_password') || 'بازنشانی رمز عبور'}
                        >
                          <LockResetIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color={user.status === 'disabled' ? 'success' : 'warning'}
                          onClick={() => handleStatusClick(user)}
                          disabled={user.id === currentUser?.id}
                          aria-label={user.status === 'disabled' ? t('enable') || 'فعال‌سازی' : t('disable') || 'غیرفعال‌سازی'}
                          title={user.status === 'disabled' ? t('enable') || 'فعال‌سازی کاربر' : t('disable') || 'غیرفعال‌سازی کاربر'}
                        >
                          <BlockIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteClick(user)}
                          disabled={user.id === currentUser?.id}
                          aria-label={t('delete') || 'حذف'}
                        >
                          <DeleteRoundedIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </Paper>
                  ))}
                </Box>
              )}
            </>
          ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 980 }}>
              <TableHead>
                <TableRow>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'displayName'} direction={orderBy === 'displayName' ? orderDirection : 'asc'} onClick={() => handleRequestSort('displayName')}>
                      {t('admin_users_user') || 'کاربر'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'last_login_at'} direction={orderBy === 'last_login_at' ? orderDirection : 'asc'} onClick={() => handleRequestSort('last_login_at')}>
                      {t('admin_users_last_login') || 'آخرین ورود'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'email'} direction={orderBy === 'email' ? orderDirection : 'asc'} onClick={() => handleRequestSort('email')}>
                      {t('admin_users_email') || 'ایمیل'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'phone'} direction={orderBy === 'phone' ? orderDirection : 'asc'} onClick={() => handleRequestSort('phone')}>
                      {t('admin_users_phone') || 'شماره موبایل'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'role'} direction={orderBy === 'role' ? orderDirection : 'asc'} onClick={() => handleRequestSort('role')}>
                      {t('admin_users_role') || 'نقش'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'userType'} direction={orderBy === 'userType' ? orderDirection : 'asc'} onClick={() => handleRequestSort('userType')}>
                      {t('auth_user_type') || 'نوع کاربر'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'profile_visibility'} direction={orderBy === 'profile_visibility' ? orderDirection : 'asc'} onClick={() => handleRequestSort('profile_visibility')}>
                      {t('admin_users_account_visibility')}
                    </TableSortLabel>
                  </TableCell>
                   <TableCell>
                    <TableSortLabel active={orderBy === 'force_password_reset'} direction={orderBy === 'force_password_reset' ? orderDirection : 'asc'} onClick={() => handleRequestSort('force_password_reset')}>
                      {t('admin_users_force_password_reset')}
                    </TableSortLabel>
                   </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? orderDirection : 'asc'} onClick={() => handleRequestSort('status')}>
                      {t('admin_users_status') || 'وضعیت'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={orderBy === 'created_at'} direction={orderBy === 'created_at' ? orderDirection : 'asc'} onClick={() => handleRequestSort('created_at')}>
                      {t('admin_users_created_at') || 'تاریخ ایجاد'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{t('admin_users_actions') || 'اقدامات'}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={11} align="center">
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: { xs: 3, sm: 4 } }}>
                        <CircularProgress size={32} />
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          {t('loading') || 'بارگذاری...'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} align="center">
                      <Box sx={{ py: { xs: 4, sm: 6 } }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('admin_users_no_users') || 'کاربری یافت نشد'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedUsers.map((user) => (
                    <TableRow key={user.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }} onClick={() => navigate(`/users/${user.id}`)}>
                          <Avatar src={normalizeAvatarUrl(user.avatar_url || user.avatar, user.id)} sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 } }}>
                            {(getUserDisplayName(user, '-'))[0]}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={500} sx={{ textDecoration: 'underline', color: 'primary.main' }}>
                              {getUserDisplayName(user, '-')}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {user.last_login_at ? formatDateTime(user.last_login_at, settings?.dateFormat) : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {user.email && !user.email.endsWith('@phone.local') ? user.email : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <PhoneDisplay
                          phone={user.phone || (user.email && user.email.endsWith('@phone.local') ? user.email.replace(/@phone\.local$/, '') : undefined)}
                          variant="body2"
                          sx={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip label={t(`role_${user.role}`) || user.role} color={getRoleColor(user.role)} size="small" />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {user.type === 'legal'
                            ? (t('auth_user_type_legal') || 'حقوقی')
                            : user.type === 'individual'
                              ? (t('auth_user_type_individual') || 'حقیقی')
                              : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={getVisibilityLabel(user.profile_visibility)} color={getVisibilityColor(user.profile_visibility)} size="small" />
                      </TableCell>
                       <TableCell>
                         {user.force_password_reset ? t('yes') : t('no')}
                       </TableCell>
                      <TableCell>
                        {user.status ? (
                           <Chip label={t(`status_${user.status}`) || user.status} color={getStatusColor(user.status)} size="small" />
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {user.created_at ? toDisplayDate(user.created_at, settings?.dateFormat) : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                           <IconButton size="small" color="primary" onClick={() => handleEditClick(user)} aria-label={t('edit') || 'ویرایش'}>
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="secondary"
                            onClick={() => handlePasswordClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={t('reset_password') || 'بازنشانی رمز عبور'}
                            title={t('reset_password') || 'بازنشانی رمز عبور'}
                          >
                            <LockResetIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color={user.status === 'disabled' ? 'success' : 'warning'}
                            onClick={() => handleStatusClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={user.status === 'disabled' ? t('enable') || 'فعال‌سازی' : t('disable') || 'غیرفعال‌سازی'}
                            title={user.status === 'disabled' ? t('enable') || 'فعال‌سازی کاربر' : t('disable') || 'غیرفعال‌سازی کاربر'}
                          >
                            <BlockIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={t('delete') || 'حذف'}
                          >
                            <DeleteRoundedIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          )}
        </Paper>
      </Box>

      <Dialog open={Boolean(editUser)} onClose={() => setEditUser(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {t('admin_users_edit_user') || 'ویرایش کاربر'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {t('admin_users_editing_for') || 'در حال ویرایش'} <strong>{editUser?.email || editUser?.id}</strong>
            </Typography>
            <TextField
              fullWidth
              label={t('full_name') || 'نام کامل'}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              fullWidth
              label={t('email') || 'ایمیل'}
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            />
            <PhoneInput
              countryCode={editCountryCode}
              onCountryCodeChange={setEditCountryCode}
              value={editPhone}
              onChange={(value) => {
                const digits = value.replace(/\D/g, '');
                const phoneNumber = editCountryCode === '+98' && digits.startsWith('0')
                  ? digits.slice(1)
                  : digits;
                setEditPhone(phoneNumber.slice(0, 10));
              }}
              label={t('admin_users_phone') || t('auth_phone_number') || 'تلفن'}
              fullWidth
              maxDigits={11}
            />
            {editPhone && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" color="text.secondary">
                  {t('admin_users_phone_confirmation')}:
                </Typography>
                <PhoneDisplay
                  phone={`${editCountryCode}${editPhone}`}
                  variant="caption"
                />
              </Box>
            )}
            <TextField
              select
              fullWidth
              label={t('admin_users_role') || 'نقش'}
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="user">{t('user') || 'کاربر'}</MenuItem>
              <MenuItem value="admin">{t('admin') || 'مدیر'}</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setEditUser(null)} disabled={saving}>
            {t('cancel') || 'لغو'}
          </Button>
          <Button onClick={handleSaveEdit} variant="contained" disabled={saving}>
            {saving ? <CircularProgress size={20} /> : (t('save') || 'ذخیره')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={addUserOpen} onClose={() => setAddUserOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t('admin_users_add_user') || 'افزودن کاربر'}</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label={t('admin_users_email_or_phone') || 'ایمیل یا تلفن'}
              fullWidth
              size="small"
              value={newUserIdentifier}
              onChange={(e) => setNewUserIdentifier(e.target.value)}
              helperText={t('admin_users_email_or_phone_helper') || 'یک ایمیل یا شماره تلفن بین‌المللی معتبر وارد کنید (مثلاً +989123456789)'}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('password') || 'رمز عبور'}
              type={showNewUserPassword ? 'text' : 'password'}
              fullWidth
              size="small"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              helperText={t('admin_users_password_helper') || 'اختیاری - در صورت خالی گذاشتن یک رمز عبور تصادفی ایجاد می‌شود'}
              InputLabelProps={{ shrink: true }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setShowNewUserPassword((prev) => !prev)} edge="end">
                      {showNewUserPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityRoundedIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              label={t('full_name') || 'نام کامل'}
              fullWidth
              size="small"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('username') || 'نام کاربری'}
              fullWidth
              size="small"
              value={newUserUsername}
              onChange={(e) => setNewUserUsername(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              fullWidth
              label={t('admin_users_role') || 'نقش'}
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="user">{t('user') || 'کاربر'}</MenuItem>
              <MenuItem value="admin">{t('admin') || 'مدیر'}</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setAddUserOpen(false)} disabled={creating}>
            {t('cancel') || 'لغو'}
          </Button>
          <Button onClick={handleCreateUser} variant="contained" disabled={creating}>
            {creating ? <CircularProgress size={20} /> : (t('save') || 'ایجاد')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteConfirm} onClose={() => setDeleteConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t('admin_users_delete_confirm_title') || 'تایید حذف'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('admin_users_delete_confirm_message') || 'آیا مطمئن هستید که می‌خواهید این کاربر را حذف کنید؟ این عمل قابل برگشت نیست.'}
          </Typography>
          {userToDelete && (
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {userToDelete.email}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setDeleteConfirm(false)} disabled={deletingId !== null}>
            {t('cancel') || 'لغو'}
          </Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained" disabled={deletingId !== null}>
            {deletingId ? <CircularProgress size={20} /> : (t('delete') || 'حذف')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={statusConfirm} onClose={() => setStatusConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {statusUser?.status === 'disabled'
            ? (t('admin_users_enable_confirm_title') || 'تایید فعال کردن')
            : (t('admin_users_disable_confirm_title') || 'تایید غیرفعال کردن')}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {statusUser?.status === 'disabled'
              ? (t('admin_users_enable_confirm_message') || 'آیا مطمئن هستید که می‌خواهید این کاربر را فعال کنید؟ کاربر خواهد توانست به سایت وارد شود.')
              : (t('admin_users_disable_confirm_message') || 'آیا مطمئن هستید که می‌خواهید این کاربر را غیرفعال کنید؟ کاربر دیگر نمی‌تواند به سایت وارد شود.')}
          </Typography>
          {statusUser && (
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {statusUser.email}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setStatusConfirm(false)} disabled={statusSaving}>
            {t('cancel') || 'لغو'}
          </Button>
          <Button onClick={handleStatusConfirm} color={statusUser?.status === 'disabled' ? 'success' : 'warning'} variant="contained" disabled={statusSaving}>
            {statusSaving ? <CircularProgress size={20} /> : (statusUser?.status === 'disabled' ? (t('enable') || 'فعال‌سازی') : (t('disable') || 'غیرفعال‌سازی'))}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={passwordOpen} onClose={() => setPasswordOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {t('admin_users_reset_password_title') || 'بازنشانی رمز عبور کاربر'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {t('admin_users_reset_password_for') || 'در حال بازنشانی رمز عبور برای'}
            </Typography>
            {passwordUser && (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {getUserDisplayName(passwordUser, '')}
              </Typography>
            )}
            {passwordUser?.email && (
              <Typography variant="caption" color="text.secondary">
                {passwordUser.email}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              {t('admin_users_reset_password_warning') || 'کاربر در ورود بعدی ملزم به تغییر رمز عبور خواهد بود.'}
            </Typography>
            <TextField
              label={t('new_password') || 'رمز عبور جدید'}
              type={showNewPassword ? 'text' : 'password'}
              fullWidth
              size="small"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              helperText={t('admin_users_password_min_helper') || 'حداقل ۶ کاراکتر'}
              InputLabelProps={{ shrink: true }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setShowNewPassword((prev) => !prev)} edge="end">
                      {showNewPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityRoundedIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              autoFocus
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setPasswordOpen(false)} disabled={passwordSaving}>
            {t('cancel') || 'لغو'}
          </Button>
          <Button onClick={handlePasswordConfirm} variant="contained" disabled={passwordSaving}>
            {passwordSaving ? <CircularProgress size={20} /> : (t('reset_password') || 'بازنشانی')}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminUsers;
