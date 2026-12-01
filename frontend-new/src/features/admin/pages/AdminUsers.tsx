import React, { useState, useEffect } from 'react';
import { normalizeAvatarUrl } from '@/utils/api';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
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
import { toDisplayDate } from '../../../utils/date';
import { useUserStore } from '../../../features/users/store/user.store';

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
  avatar_url?: string;
  avatar?: string;
  created_at?: string;
}

const AdminUsers: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { settings } = useUserStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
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
      setError('Email or phone number is required');
      return;
    }
    if (!isEmail(identifier) && !isPhone(identifier)) {
      setError('Invalid email or phone number');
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
      setSuccess('User created successfully');
      setAddUserOpen(false);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await authService.getUsers({ search: searchQuery || undefined, page: 1, size: 20 });
      const list = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];

      const CHUNK = 5;
      const chunks: any[][] = [];
      for (let i = 0; i < list.length; i += CHUNK) {
        chunks.push(list.slice(i, i + CHUNK));
      }

      const fullUsers = await Promise.all(
        chunks.map(async (chunk) => {
          const results = await Promise.allSettled(
            chunk.map(async (u: any) => {
              try {
                const detail = await authService.getUserById(u.id);
                return detail || u;
              } catch {
                return u;
              }
            })
          );
          return results
            .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
            .map((r) => r.value);
        })
      );

      setUsers(fullUsers.flat());
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadUsers();
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const handleEditClick = (user: User) => {
    setEditUser(user);
    setEditRole(user.role || 'user');
    setEditName(user.name || user.username || '');
    setEditEmail(user.email && !user.email.endsWith('@phone.local') ? user.email : '');
    setEditPhone(user.phone || (user.email && user.email.endsWith('@phone.local') ? user.email.replace(/@phone\.local$/, '') : ''));
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    setSaving(true);
    setError('');
    try {
      await authService.updateUser(editUser.id, {
        name: editName,
        email: editEmail,
        phone: editPhone,
        role: editRole,
      });
      setSuccess('User updated successfully');
      setEditUser(null);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (user: User) => {
    if (user.id === currentUser?.id) {
      setError('You cannot delete your own account');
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
      await authService.deleteUser(userToDelete.id);
      setSuccess('User deleted successfully');
      setDeleteConfirm(false);
      setUserToDelete(null);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to delete user');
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
      await authService.updateUser(statusUser.id, { status: newStatus });
      setSuccess(`User ${newStatus === 'active' ? 'enabled' : 'disabled'} successfully`);
      setStatusConfirm(false);
      setStatusUser(null);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update user status');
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
      setError('Password must be at least 6 characters');
      return;
    }
    setPasswordSaving(true);
    setError('');
    try {
      await adminService.resetUserPassword(passwordUser.id, newPassword);
      setSuccess(`Password reset successfully for ${passwordUser.email || passwordUser.name || passwordUser.id}`);
      setPasswordOpen(false);
      setPasswordUser(null);
      setNewPassword('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password');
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

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1, sm: 2 } }}>
          <IconButton onClick={() => navigate('/settings')} aria-label={t('back') || 'Back'} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {t('admin_users_title') || 'User Management'}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {t('admin_users_subtitle') || 'Manage users, roles, and permissions'}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ mb: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={t('admin_users_search_placeholder') || 'ManageSearchRounded users by name, email, or username...'}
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
              {t('admin_users_add_user') || 'AddRounded User'}
            </Button>
          </Box>
        </Paper>

        <Paper>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('admin_users_user') || 'User'}</TableCell>
                  <TableCell>{t('admin_users_email') || 'Email'}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{t('admin_users_phone') || 'Phone'}</TableCell>
                  <TableCell>{t('admin_users_role') || 'Role'}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{t('admin_users_status') || 'Status'}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>{t('admin_users_created_at') || 'Created At'}</TableCell>
                  <TableCell align="right">{t('admin_users_actions') || 'Actions'}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: { xs: 3, sm: 4 } }}>
                        <CircularProgress size={32} />
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          {t('loading') || 'Loading...'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      <Box sx={{ py: { xs: 4, sm: 6 } }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('admin_users_no_users') || 'No users found'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id} hover>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }} onClick={() => navigate(`/users/${user.id}`)}>
                          <Avatar src={normalizeAvatarUrl(user.avatar_url || user.avatar, user.id)} sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 } }}>
                            {user.type === 'legal'
                              ? (user.companyName || user.name || user.email)[0]
                              : (user.firstName?.[0] || user.name?.[0] || user.email[0])}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={500} sx={{ textDecoration: 'underline', color: 'primary.main' }}>
                              {user.type === 'legal'
                                ? (user.companyName || user.name || user.username || '—')
                                : (user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || '—')}
                            </Typography>
                            {user.username && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                @{user.username}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {user.email && !user.email.endsWith('@phone.local') ? user.email : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        <Typography variant="body2" sx={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {user.phone || (user.email && user.email.endsWith('@phone.local') ? user.email.replace(/@phone\.local$/, '') : '—')}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={user.role} color={getRoleColor(user.role)} size="small" />
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                        {user.status ? (
                          <Chip label={user.status} color={getStatusColor(user.status)} size="small" />
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                        <Typography variant="body2">
                          {user.created_at ? toDisplayDate(user.created_at, settings?.dateFormat) : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                          <IconButton size="small" color="primary" onClick={() => handleEditClick(user)} aria-label={t('edit') || 'EditRounded'}>
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="secondary"
                            onClick={() => handlePasswordClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={t('reset_password') || 'Reset Password'}
                            title={t('reset_password') || 'Reset Password'}
                          >
                            <LockResetIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color={user.status === 'disabled' ? 'success' : 'warning'}
                            onClick={() => handleStatusClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={user.status === 'disabled' ? t('enable') || 'Enable' : t('disable') || 'Disable'}
                            title={user.status === 'disabled' ? t('enable') || 'Enable user' : t('disable') || 'Disable user'}
                          >
                            <BlockIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteClick(user)}
                            disabled={user.id === currentUser?.id}
                            aria-label={t('delete') || 'DeleteRounded'}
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
        </Paper>
      </Box>

      <Dialog open={Boolean(editUser)} onClose={() => setEditUser(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {t('admin_users_edit_user') || 'Edit User'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {t('admin_users_editing_for') || 'Editing'} <strong>{editUser?.email || editUser?.id}</strong>
            </Typography>
            <TextField
              fullWidth
              label={t('full_name') || 'User'}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              fullWidth
              label={t('email') || 'Email'}
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              fullWidth
              label={t('phone') || 'Phone'}
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              fullWidth
              label={t('admin_users_role') || 'Role'}
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="user">{t('user') || 'User'}</MenuItem>
              <MenuItem value="admin">{t('admin') || 'Admin'}</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setEditUser(null)} disabled={saving}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={handleSaveEdit} variant="contained" disabled={saving}>
            {saving ? <CircularProgress size={20} /> : (t('save') || 'Save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={addUserOpen} onClose={() => setAddUserOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t('admin_users_add_user') || 'AddRounded User'}</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label={t('admin_users_email_or_phone') || 'Email or Phone'}
              fullWidth
              size="small"
              value={newUserIdentifier}
              onChange={(e) => setNewUserIdentifier(e.target.value)}
              helperText={t('admin_users_email_or_phone_helper') || 'Enter a valid email or international phone number (e.g. +989123456789)'}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('password') || 'Password'}
              type={showNewUserPassword ? 'text' : 'password'}
              fullWidth
              size="small"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              helperText={t('admin_users_password_helper') || 'Optional - a random password will be generated if left empty'}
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
              label={t('full_name') || 'Full Name'}
              fullWidth
              size="small"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('username') || 'Username'}
              fullWidth
              size="small"
              value={newUserUsername}
              onChange={(e) => setNewUserUsername(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              fullWidth
              label={t('admin_users_role') || 'Role'}
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value)}
              size="small"
              InputLabelProps={{ shrink: true }}
            >
              <MenuItem value="user">{t('user') || 'User'}</MenuItem>
              <MenuItem value="admin">{t('admin') || 'Admin'}</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setAddUserOpen(false)} disabled={creating}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={handleCreateUser} variant="contained" disabled={creating}>
            {creating ? <CircularProgress size={20} /> : (t('save') || 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteConfirm} onClose={() => setDeleteConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t('admin_users_delete_confirm_title') || 'Confirm DeleteRounded'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('admin_users_delete_confirm_message') || 'Are you sure you want to delete this user? This action cannot be undone.'}
          </Typography>
          {userToDelete && (
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {userToDelete.email}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setDeleteConfirm(false)} disabled={deletingId !== null}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained" disabled={deletingId !== null}>
            {deletingId ? <CircularProgress size={20} /> : (t('delete') || 'DeleteRounded')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={statusConfirm} onClose={() => setStatusConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {statusUser?.status === 'disabled'
            ? (t('admin_users_enable_confirm_title') || 'Enable User')
            : (t('admin_users_disable_confirm_title') || 'Disable User')}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {statusUser?.status === 'disabled'
              ? (t('admin_users_enable_confirm_message') || 'Are you sure you want to enable this user? They will be able to log in again.')
              : (t('admin_users_disable_confirm_message') || 'Are you sure you want to disable this user? They will no longer be able to log in.')}
          </Typography>
          {statusUser && (
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {statusUser.email}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setStatusConfirm(false)} disabled={statusSaving}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={handleStatusConfirm} color={statusUser?.status === 'disabled' ? 'success' : 'warning'} variant="contained" disabled={statusSaving}>
            {statusSaving ? <CircularProgress size={20} /> : (statusUser?.status === 'disabled' ? (t('enable') || 'Enable') : (t('disable') || 'Disable'))}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={passwordOpen} onClose={() => setPasswordOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {t('admin_users_reset_password_title') || 'Reset User Password'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: { xs: 1, sm: 2 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {t('admin_users_reset_password_for') || 'Resetting password for'}
            </Typography>
            {passwordUser && (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {passwordUser.name || `${passwordUser.firstName || ''} ${passwordUser.lastName || ''}`.trim() || passwordUser.username || passwordUser.email}
              </Typography>
            )}
            {passwordUser?.email && (
              <Typography variant="caption" color="text.secondary">
                {passwordUser.email}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              {t('admin_users_reset_password_warning') || 'The user will be required to change this password on their next login.'}
            </Typography>
            <TextField
              label={t('new_password') || 'New Password'}
              type={showNewPassword ? 'text' : 'password'}
              fullWidth
              size="small"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              helperText={t('admin_users_password_min_helper') || 'Minimum 6 characters'}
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
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={handlePasswordConfirm} variant="contained" disabled={passwordSaving}>
            {passwordSaving ? <CircularProgress size={20} /> : (t('reset_password') || 'Reset Password')}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminUsers;
