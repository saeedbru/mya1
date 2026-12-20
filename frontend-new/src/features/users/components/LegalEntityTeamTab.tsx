import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  FormControl,
  Select,
  MenuItem,
  TextField,
  CircularProgress,
  Alert,
  Avatar,
  Chip,
  InputLabel,
  Menu,
} from '@mui/material';
import {
  AddRounded as AddRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  MoreVert as MoreVertIcon,
  Public as PublicIcon,
  Lock as LockIcon,
  Block as RejectedIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import _UserAvatar from '../../../components/common/UserAvatar';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import userService from '../services/user.service';
import { formatNumber } from '@/utils/number';
import { legalEntityRoles } from '../../../constants/legalEntityRoles';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import { normalizeAvatarUrl } from '@/utils/api';
import StandardDialog from '../../../components/common/StandardDialog';
import EntityAutocomplete, { EntityItem } from '../../../components/common/EntityAutocomplete';

export interface LegalEntityTeamMember {
  id: string;
  userId: string;
  organizationId: string;
  role: string;
  isPrimary: boolean;
  name: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
  status?: string;
  masking: 'public' | 'private' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

interface LegalEntityTeamTabProps {
  userId: string;
  canEdit?: boolean;
  organizationName?: string;
}

const LegalEntityTeamTab: React.FC<LegalEntityTeamTabProps> = ({ userId, canEdit, organizationName }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [team, setTeam] = useState<LegalEntityTeamMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberUserId, setNewMemberUserId] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [allUsers, setAllUsers] = useState<EntityItem[]>([]);
  const [maskingAnchorEl, setMaskingAnchorEl] = useState<null | HTMLElement>(null);
  const [maskingTarget, setMaskingTarget] = useState<LegalEntityTeamMember | null>(null);
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberCustomRole, setNewMemberCustomRole] = useState('');
  const canAddMember = Boolean(
    (newMemberUserId || newMemberEmail.trim()) &&
    newMemberRole &&
    (newMemberRole !== 'other' || newMemberCustomRole.trim()),
  );
  const [deleteTarget, setDeleteTarget] = useState<LegalEntityTeamMember | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingRoleValue, setEditingRoleValue] = useState('');
  const [editingRoleCustomValue, setEditingRoleCustomValue] = useState('');
  const editingOtherRef = useRef(false);

  const isOwner = canEdit;

  const loadTeam = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await userService.getLegalEntityTeam(userId);
      const members = (data?.data || []).map((m: any) => ({
        id: m.id,
        userId: m.userId,
        organizationId: m.organizationId,
        role: m.role,
        isPrimary: m.isPrimary,
        name: getUserDisplayName(m, 'Unknown'),
        username: m.username,
        email: m.email,
        avatarUrl: m.avatarUrl,
        status: m.status,
        masking: m.masking || 'private',
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      }));
      setTeam(members);
    } catch (err: any) {
      setError(err?.message || 'Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      loadTeam();
    }
    userService.getAllUsers().then((users) => setAllUsers(Array.isArray(users) ? users : [])).catch(() => setAllUsers([]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleAddMember = async () => {
    if (!newMemberRole) {
      setError(t('legal_select_role') || 'Please select a role');
      return;
    }
    if (newMemberRole === 'other' && !newMemberCustomRole.trim()) {
      setError(t('legal_custom_role') || 'Please enter a custom role');
      return;
    }
    if (!newMemberUserId && !newMemberEmail.trim()) {
      setError(t('legal_enter_user_email') || 'Please select or enter a user');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const finalRole = newMemberRole === 'other' ? newMemberCustomRole.trim() : newMemberRole;
      const data: any = {
        targetUserId: newMemberUserId || undefined,
        email: newMemberUserId ? undefined : newMemberEmail.trim(),
        name: newMemberName || undefined,
        role: finalRole,
        masking: 'private',
      };
      const member = await userService.addLegalEntityTeamMember(userId, data);
      setTeam((prev) => [...prev, member]);
      setShowAddDialog(false);
      setNewMemberEmail('');
      setNewMemberUserId('');
      setNewMemberName('');
      setNewMemberRole('');
      setNewMemberCustomRole('');
      setSuccess(t('legal_team_member_added') || 'Member added successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to add team member');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRole = async (member: LegalEntityTeamMember, newRole?: string) => {
    if (!editingMemberId) return;
    const role = newRole ?? editingRoleValue;
    if (!role) return;
    setSaving(true);
    setError('');
    try {
      const finalRole = role === 'other' ? editingRoleCustomValue.trim() : role;
      if (role === 'other' && !finalRole) {
        setError(t('legal_custom_role') || 'Please enter a custom role');
        setSaving(false);
        return;
      }
      const updated = await userService.updateLegalEntityTeamMember(userId, editingMemberId, { role: finalRole });
      setTeam((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
      setEditingMemberId(null);
      setEditingRoleValue('');
      setEditingRoleCustomValue('');
      editingOtherRef.current = false;
      setSuccess(t('legal_team_member_updated') || 'Member updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to update team member');
      setEditingMemberId(null);
      setEditingRoleValue('');
      setEditingRoleCustomValue('');
      editingOtherRef.current = false;
    } finally {
      setSaving(false);
    }
  };

  const handleStartEditRole = (member: LegalEntityTeamMember) => {
    if (!isOwner) return;
    const currentRole = (member.role || '').toLowerCase();
    const matchedRole = legalEntityRoles.find((r) => r.value.toLowerCase() === currentRole);
    let normalizedRole: string;
    let customRoleValue = '';
    if (matchedRole) {
      normalizedRole = matchedRole.value;
    } else if (['other'].some((r) => currentRole.includes(r))) {
      normalizedRole = 'other';
      customRoleValue = member.role;
    } else {
      normalizedRole = 'other';
      customRoleValue = member.role;
    }
    setEditingMemberId(member.id);
    setEditingRoleValue(normalizedRole);
    setEditingRoleCustomValue(customRoleValue);
    editingOtherRef.current = normalizedRole === 'other';
  };

  const handleCancelEditRole = () => {
    setEditingMemberId(null);
    setEditingRoleValue('');
    setEditingRoleCustomValue('');
    editingOtherRef.current = false;
  };

  const handleUpdateMasking = async (member: LegalEntityTeamMember, masking: 'public' | 'private' | 'rejected') => {
    if (!isOwner || member.isPrimary) return;
    setSaving(true);
    setError('');
    try {
      const updated = await userService.updateLegalEntityTeamMember(userId, member.id, { masking });
      setTeam((prev) => prev.map((item) => (item.id === member.id ? { ...item, ...updated } : item)));
      setSuccess(t('legal_team_member_updated') || 'Member updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to update masking');
    } finally {
      setSaving(false);
      setMaskingAnchorEl(null);
      setMaskingTarget(null);
    }
  };

  const handleDeleteClick = (member: LegalEntityTeamMember) => {
    if (!isOwner) return;
    setDeleteTarget(member);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setError('');
    try {
      await userService.deleteLegalEntityTeamMember(userId, deleteTarget.id);
      setTeam((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setSuccess(t('legal_team_member_removed') || 'Member removed successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to remove team member');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 2,
        }}
      >
        <Typography variant="h6" gutterBottom sx={{ mb: 0 }}>
          {t('legal_team_tab_title') || 'Organization Team'} ({formatNumber(team.length)})
        </Typography>
        {isOwner && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddRoundedIcon />}
            onClick={() => setShowAddDialog(true)}
          >
            {t('legal_add_team_member') || 'AddRounded Member'}
          </Button>
        )}
      </Box>
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : team.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('legal_no_team_members') || 'No organization members found'}
        </Typography>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>#</TableCell>
                <TableCell>{t('profile_team_members') || 'Team Members'}</TableCell>
                <TableCell>{t('role') || 'Role'}</TableCell>
                <TableCell>{t('masking') || 'Masking'}</TableCell>
                {isOwner && <TableCell align="right">{t('actions_label') || 'Actions'}</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {team.map((member, idx) => (
                <TableRow key={member.id || idx}>
                  <TableCell>{idx + 1}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/users/${member.userId}`);
                        }}
                        sx={{ display: 'inline-flex', cursor: 'pointer' }}
                      >
                        <Avatar src={normalizeAvatarUrl(member.avatarUrl, member.userId)} sx={{ width: 32, height: 32 }}>
                          {(member.name || '?')[0]}
                        </Avatar>
                      </Box>
                      <Box>
                        <Typography
                          variant="body2"
                          fontWeight={500}
                          sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/users/${member.userId}`);
                          }}
                        >
                          {member.name}
                        </Typography>
                        {member.email && (
                          <Typography variant="caption" color="text.secondary">
                            {member.email}
                          </Typography>
                        )}
                        {member.isPrimary && (
                          <Chip
                            label={t('legal_primary_representative') || 'Primary Representative'}
                            size="small"
                            color="primary"
                            sx={{ ml: 1 }}
                          />
                        )}
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    {editingMemberId === member.id ? (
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
                                handleCancelEditRole();
                              }
                            }}
                            autoFocus
                            displayEmpty
                            inputProps={{ 'aria-label': 'Without label' }}
                          >
                            {legalEntityRoles.map((role) => (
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
                                  handleCancelEditRole();
                                }
                              }
                            }}
                            onBlur={() => {
                              if (editingRoleCustomValue.trim()) {
                                handleSaveRole(member, editingRoleCustomValue.trim());
                              } else {
                                handleCancelEditRole();
                              }
                            }}
                            autoFocus
                            label={t('legal_custom_role') || 'Custom Role'}
                            placeholder={t('customRolePlaceholder') || 'Enter custom role'}
                            size="small"
                            InputLabelProps={{ shrink: true }}
                          />
                        )}
                      </FormControl>
                    ) : (
                      <Typography
                        variant="body2"
                        sx={{
                          cursor: isOwner ? 'pointer' : 'default',
                          '&:hover': isOwner ? { textDecoration: 'underline' } : {},
                        }}
                        onClick={() => handleStartEditRole(member)}
                      >
                        {(() => {
                          const found = legalEntityRoles.find((r) => r.value === member.role);
                          return found ? (t(found.labelKey) || found.labelEn) : member.role;
                        })()}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const masking = member.masking || 'private';
                      const MaskingIcon = masking === 'public' ? PublicIcon : masking === 'rejected' ? RejectedIcon : LockIcon;
                      const maskingColor = masking === 'public' ? 'success' : masking === 'rejected' ? 'error' : 'info';
                      return (
                        <Chip
                          icon={<MaskingIcon fontSize="small" />}
                          label={t(`inbox_${masking}`) || masking}
                          color={maskingColor as 'success' | 'error' | 'info'}
                          size="small"
                          variant="outlined"
                        />
                      );
                    })()}
                  </TableCell>
                  {isOwner && (
                    <TableCell align="right">
                      {!member.isPrimary && (
                        <IconButton
                          size="small"
                          onClick={(event) => {
                            setMaskingTarget(member);
                            setMaskingAnchorEl(event.currentTarget);
                          }}
                        >
                          <MoreVertIcon fontSize="small" />
                        </IconButton>
                      )}
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDeleteClick(member)}
                        disabled={member.isPrimary}
                      >
                        <DeleteRoundedIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Menu
        anchorEl={maskingAnchorEl}
        open={Boolean(maskingAnchorEl)}
        onClose={() => {
          setMaskingAnchorEl(null);
          setMaskingTarget(null);
        }}
      >
        {maskingTarget && (
          <>
            <MenuItem onClick={() => handleUpdateMasking(maskingTarget, 'public')}>
              <PublicIcon sx={{ mr: 1 }} fontSize="small" color="success" />
              {t('inbox_public') || 'Public'}
            </MenuItem>
            <MenuItem onClick={() => handleUpdateMasking(maskingTarget, 'private')}>
              <LockIcon sx={{ mr: 1 }} fontSize="small" color="info" />
              {t('inbox_private') || 'Private'}
            </MenuItem>
            <MenuItem onClick={() => handleUpdateMasking(maskingTarget, 'rejected')}>
              <RejectedIcon sx={{ mr: 1 }} fontSize="small" color="error" />
              {t('inbox_rejected') || 'Rejected'}
            </MenuItem>
          </>
        )}
      </Menu>

      <StandardDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        size="sm"
        title={t('legal_add_team_member') || 'AddRounded Organization Member'}
        actions={
          <>
            <Button onClick={() => setShowAddDialog(false)} disabled={saving}>
              {t('cancel') || 'Cancel'}
            </Button>
            <Button onClick={handleAddMember} variant="contained" disabled={saving || !canAddMember}>
              {saving ? t('addingEllipsis') || 'Adding...' : t('add') || 'AddRounded'}
            </Button>
          </>
        }
      >
        <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <EntityAutocomplete
            entityType="user"
            onSelect={(entity) => {
              if (!entity) return;
              setNewMemberUserId(entity.id);
              setNewMemberEmail(entity.email || '');
              setNewMemberName(getUserDisplayName(entity, ''));
            }}
            onValueChange={(value) => {
              if (!value) {
                setNewMemberUserId('');
                setNewMemberName('');
              }
            }}
            label={t('name') || 'Name'}
            placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
            showAllOnFocus
            allowCreate
            allUsers={allUsers}
            fetchEndpoint="/users/public"
            createEndpoint="/users/create-placeholder"
            createPayload={{ role: 'user', entityType: t('legal_entity'), entityName: organizationName || '', roleLabel: newMemberRole === 'other' ? newMemberCustomRole : newMemberRole }}
            createEmailHelperText={t('project_team_phone_format_hint')}
            normalizeIranianPhoneOnCreate
          />
          <FormControl fullWidth>
            <InputLabel shrink>{t('legal_select_role') || 'Select Role'}</InputLabel>
            <Select
              value={newMemberRole}
              label={t('legal_select_role') || 'Select Role'}
              onChange={(e) => {
                setNewMemberRole(e.target.value);
                if (e.target.value !== 'other') {
                  setNewMemberCustomRole('');
                }
              }}
            >
              {legalEntityRoles.map((role) => (
                <MenuItem key={role.value} value={role.value}>
                  {t(role.labelKey) || role.labelEn}
                </MenuItem>
              ))}
              <MenuItem value="other">{t('other')}</MenuItem>
            </Select>
          </FormControl>
          {newMemberRole === 'other' && (
            <TextField
              size="small"
              label={t('legal_custom_role') || 'Custom Role'}
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={newMemberCustomRole}
              onChange={(e) => setNewMemberCustomRole(e.target.value)}
              placeholder={t('customRolePlaceholder') || 'Enter custom role'}
            />
          )}
        </Box>
      </StandardDialog>

      <ConfirmDeleteDialog
        open={deleteConfirmOpen}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleDeleteConfirm}
        title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
        message={
          (t('legal_remove_member_confirm') || 'Are you sure you want to remove this organization member?') +
          (deleteTarget ? ` (${deleteTarget.name})` : '')
        }
        loading={deleteLoading}
        entityName={deleteTarget?.name}
      />
    </Box>
  );
};

export default LegalEntityTeamTab;
