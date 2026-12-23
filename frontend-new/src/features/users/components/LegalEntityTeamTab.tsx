import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  TableSortLabel,
  Paper,
  IconButton,
  FormControl,
  Select,
  MenuItem,
  TextField,
  CircularProgress,
  Alert,
  Chip,
  InputLabel,
  Stack,
  Card,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  AddRounded as AddRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  EditRounded as EditRoundedIcon,
  ChatBubbleOutlineRounded as ChatIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

import ExpandableText from '../../../components/common/ExpandableText';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import userService from '../services/user.service';
import { formatNumber } from '@/utils/number';
import { legalEntityRoles } from '../../../constants/legalEntityRoles';
import { getTeamMemberMasking } from '../../shared/utils/teamMember';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import StandardDialog from '../../../components/common/StandardDialog';
import EntityAutocomplete, { EntityItem } from '../../../components/common/EntityAutocomplete';
import TeamMemberDetailsDialog from '../../shared/components/TeamMemberDetailsDialog';
import TeamMaskingValue from '../../shared/components/TeamMaskingValue';
import TeamMemberIdentity from '../../shared/components/TeamMemberIdentity';
import TeamMemberRoleEditor from '../../shared/components/TeamMemberRoleEditor';
import { TeamMemberDescriptionRow } from '../../shared/components/TeamMemberDescriptionRow';
import { TeamMemberMobileCard } from '../../shared/components/TeamMemberMobileCard';
import { TeamMemberTableShell } from '../../shared/components/TeamMemberTableShell';
import DirectChatDialog from '../../messaging/components/DirectChatDialog';
import { useUserStore } from '../store/user.store';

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
  avatarThumb?: string;
  status?: string;
  masking: 'public' | 'private' | 'rejected';
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

interface LegalEntityTeamTabProps {
  userId: string;
  canEdit?: boolean;
  organizationName?: string;
}

const roleColorMap: Record<string, 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' | 'default'> = {
  ceo: 'primary',
  cto: 'secondary',
  cfo: 'info',
  coo: 'info',
  director: 'primary',
  manager: 'secondary',
  team_lead: 'secondary',
  employee: 'default',
  representative: 'primary',
  consultant: 'info',
  legal: 'warning',
  finance: 'success',
  hr: 'info',
  it: 'secondary',
  marketing: 'success',
  sales: 'warning',
  operations: 'info',
  other: 'default',
};

const LegalEntityTeamTab: React.FC<LegalEntityTeamTabProps> = ({ userId, canEdit, organizationName }) => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const currentUserProfile = useUserStore((s) => s.profile);
  const currentUserId = String(currentUserProfile?.id || '');
  const [chatTarget, setChatTarget] = useState<{ userId: string; name?: string; avatar?: string } | null>(null);
  const [team, setTeam] = useState<LegalEntityTeamMember[]>([]);
  const [orderBy, setOrderBy] = useState<string>('name');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleRequestSort = (property: string) => {
    const isAsc = orderBy === property && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };
  const sortedTeam = useMemo(() => {
    const getValue = (m: LegalEntityTeamMember): string => {
      switch (orderBy) {
        case 'name': return getUserDisplayName({ name: m.name, username: m.username, email: m.email }, m.name || '').toLowerCase();
        case 'role': return String(m.role || '').toLowerCase();
        case 'masking': return getTeamMemberMasking(m);
        default: return '';
      }
    };
    return [...team].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return orderDirection === 'asc' ? -1 : 1;
      if (av > bv) return orderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [team, orderBy, orderDirection]);
  const [loading, setLoading] = useState(false);
  const isOwner = canEdit;
  const canSelfAssign = Boolean(currentUserId);
  const showActionsCol = isOwner || sortedTeam.some((m) => m.userId && String(m.userId) !== currentUserId);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberUserId, setNewMemberUserId] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [allUsers, setAllUsers] = useState<EntityItem[]>([]);
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberCustomRole, setNewMemberCustomRole] = useState('');
  const [newMemberRoleStartDate, setNewMemberRoleStartDate] = useState('');
  const [newMemberRoleEndDate, setNewMemberRoleEndDate] = useState('');
  const [newMemberDescription, setNewMemberDescription] = useState('');
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<LegalEntityTeamMember | null>(null);
  const [editRoleStartDate, setEditRoleStartDate] = useState('');
  const [editRoleEndDate, setEditRoleEndDate] = useState('');
  const [editDescription, setEditDescription] = useState('');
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

  const userLookup = useMemo(() => {
    const map = new Map<string, any>();
    (allUsers || []).forEach((u: any) => { if (u?.id) map.set(String(u.id), u); });
    return map;
  }, [allUsers]);

  const getMemberAvatarUser = (member: LegalEntityTeamMember) => {
    const lookup = member.userId ? (userLookup.get(String(member.userId)) as any) : undefined;
    return {
      id: member.userId,
      name: member.name,
      username: member.username || lookup?.username,
      email: member.email || lookup?.email,
      avatar: member.avatarUrl || lookup?.avatar || lookup?.avatarUrl || lookup?.avatar_url,
      avatarThumb: member.avatarThumb || lookup?.avatarThumb || lookup?.avatar_thumb || lookup?.avatarThumbUrl,
    };
  };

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
        avatarUrl: m.avatarUrl || m.avatar_url || m.avatar || '',
        avatarThumb: m.avatarThumb || m.avatar_thumb || '',
        status: m.status,
        masking: getTeamMemberMasking(m),
        roleStartDate: m.roleStartDate || m.role_start_date || '',
        roleEndDate: m.roleEndDate || m.role_end_date || '',
        description: m.description || '',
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
        roleStartDate: newMemberRoleStartDate || null,
        roleEndDate: newMemberRoleEndDate || null,
        description: newMemberDescription.trim() || null,
      };
      const result = await userService.addLegalEntityTeamMember(userId, data);
      const m = (result as any)?.data ?? result;
      setTeam((prev) => [...prev, {
        ...m,
        name: getUserDisplayName(m, newMemberName || 'Unknown'),
        avatarUrl: m.avatarUrl || m.avatar_url || m.avatar || '',
        avatarThumb: m.avatarThumb || m.avatar_thumb || '',
        masking: getTeamMemberMasking(m),
        roleStartDate: m.roleStartDate || m.role_start_date || '',
        roleEndDate: m.roleEndDate || m.role_end_date || '',
        description: m.description || '',
      }]);
      setShowAddDialog(false);
      setNewMemberEmail('');
      setNewMemberUserId('');
      setNewMemberName('');
      setNewMemberRole('');
      setNewMemberCustomRole('');
      setNewMemberRoleStartDate('');
      setNewMemberRoleEndDate('');
      setNewMemberDescription('');
      setSuccess(t('legal_team_member_added') || 'Member added successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      const code = err?.response?.data?.error;
      const backendMessage = err?.response?.data?.message;
      if (code === 'ALREADY_MEMBER') {
        setError(t('duplicateRoleForUser') || backendMessage || 'This user already has this role.');
      } else {
        setError(backendMessage || err?.message || 'Failed to add team member');
      }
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
      const result = await userService.updateLegalEntityTeamMember(userId, editingMemberId, { role: finalRole });
      const updated = (result as any)?.data ?? result;
      setTeam((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
      setEditingMemberId(null);
      setEditingRoleValue('');
      setEditingRoleCustomValue('');
      editingOtherRef.current = false;
      setSuccess(t('legal_team_member_updated') || 'Member updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      const code = err?.response?.data?.error;
      const backendMessage = err?.response?.data?.message;
      if (code === 'ALREADY_MEMBER') {
        setError(t('duplicateRoleForUser') || backendMessage || 'This user already has this role.');
      } else {
        setError(backendMessage || err?.message || 'Failed to update team member');
      }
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

  const handleOpenEditDetails = (member: LegalEntityTeamMember) => {
    const isSelf = String(member.userId || '') === String(currentUserId || '');
    if (!isOwner && !isSelf) return;
    setEditTarget(member);
    setEditRoleStartDate(member.roleStartDate ? String(member.roleStartDate).slice(0, 10) : '');
    setEditRoleEndDate(member.roleEndDate ? String(member.roleEndDate).slice(0, 10) : '');
    setEditDescription(member.description || '');
    setEditDialogOpen(true);
  };

  const handleSaveEditDetails = async () => {
    if (!editTarget) return;
    setSaving(true);
    setError('');
    try {
      const result = await userService.updateLegalEntityTeamMember(userId, editTarget.id, {
        roleStartDate: editRoleStartDate || null,
        roleEndDate: editRoleEndDate || null,
        description: editDescription.trim() || null,
      });
      const updated = (result as any)?.data ?? result;
      setTeam((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
      setEditDialogOpen(false);
      setEditTarget(null);
      setSuccess(t('legal_team_member_updated') || 'Member updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      const code = err?.response?.data?.error;
      const backendMessage = err?.response?.data?.message;
      if (code === 'ALREADY_MEMBER') {
        setError(t('duplicateRoleForUser') || backendMessage || 'This user already has this role.');
      } else {
        setError(backendMessage || err?.message || 'Failed to update team member');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMasking = async (member: LegalEntityTeamMember, masking: 'public' | 'private' | 'rejected') => {
    const isSelf = String(member.userId) === String(currentUserId || '');
    const canManageMasking = (isOwner && !member.isPrimary) || (isSelf && !member.isPrimary && masking !== 'rejected');
    if (!canManageMasking) return;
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
        {(isOwner || canSelfAssign) && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddRoundedIcon />}
            onClick={() => {
              if (!isOwner && currentUserProfile) {
                const me: any = currentUserProfile;
                setNewMemberUserId(String(me.id));
                setNewMemberEmail(me.email || '');
                setNewMemberName(getUserDisplayName(me, me.email || me.username || me.name || ''));
              }
              setShowAddDialog(true);
            }}
          >
            {isOwner ? (t('legal_add_team_member') || 'Add Member') : (t('legal_assign_role_to_self') || 'Assign role to myself')}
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
      ) : isMobile ? (
        <Stack spacing={1.5}>
          {sortedTeam.map((member, idx) => {
            const masking = getTeamMemberMasking(member);
            const roleMeta = legalEntityRoles.find((r) => r.value.toLowerCase() === String(member.role || '').toLowerCase());
            const roleLabel = roleMeta ? (t(roleMeta.labelKey) || roleMeta.labelEn) : (member.role || '-');
            const roleColor = roleColorMap[String(member.role || '').toLowerCase()] || 'default';
            return (
              <TeamMemberMobileCard
                key={member.id || idx}
                identity={(
                  <TeamMemberIdentity
                    user={getMemberAvatarUser(member)}
                    name={member.name}
                    email={member.email}
                    onClick={member.userId ? () => navigate(`/users/${member.userId}`) : undefined}
                    avatarSize={36}
                    nameVariant="subtitle2"
                    nameFontWeight={600}
                    nameLineHeight={1.2}
                  />
                )}
                actions={(
                  <>
                    {member.userId && String(member.userId) !== currentUserId && (
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(member.userId), name: member.name, avatar: member.avatarUrl || member.avatarThumb }); }}
                        aria-label={t('message_button') || 'Message'}
                        title={t('message_button') || 'Message'}
                      >
                        <ChatIcon fontSize="small" />
                      </IconButton>
                    )}
                    {(isOwner || String(member.userId || '') === String(currentUserId || '')) && (
                      <IconButton size="small" onClick={() => handleOpenEditDetails(member)} aria-label={t('edit') || 'Edit'}>
                        <EditRoundedIcon fontSize="small" />
                      </IconButton>
                    )}
                    {isOwner && !member.isPrimary && (
                      <IconButton size="small" color="error" onClick={() => handleDeleteClick(member)} aria-label={t('delete') || 'Delete'}>
                        <DeleteRoundedIcon fontSize="small" />
                      </IconButton>
                    )}
                  </>
                )}
              >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                      {t('role')}
                    </Typography>
                    {editingMemberId === member.id ? (
                      <TeamMemberRoleEditor
                        value={editingRoleValue}
                        customValue={editingRoleCustomValue}
                        options={legalEntityRoles.map((role) => ({ value: role.value, label: t(role.labelKey) || role.labelEn }))}
                        onChange={setEditingRoleValue}
                        onCustomChange={setEditingRoleCustomValue}
                        onCommit={(val) => handleSaveRole(member, val)}
                        onCancel={handleCancelEditRole}
                        onOtherSelected={() => { editingOtherRef.current = true; }}
                        allowCloseCancel={() => !editingOtherRef.current}
                        minWidth={140}
                      />
                    ) : (
                      <Chip
                        label={roleLabel}
                        size="small"
                        color={roleColor}
                        variant="outlined"
                        onClick={() => handleStartEditRole(member)}
                        sx={{ cursor: isOwner ? 'pointer' : 'default' }}
                      />
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                      {t('masking') || 'Masking'}
                    </Typography>
                    <TeamMaskingValue
                      masking={masking}
                      canChange={(!member.isPrimary) && (isOwner || String(member.userId) === String(currentUserId || ''))}
                      onChange={(value) => handleUpdateMasking(member, value)}
                      allowedValues={isOwner ? ['public', 'private', 'rejected'] : ['public', 'private']}
                      controlVariant="standard"
                      minWidth={140}
                      chipVariant="outlined"
                      iconFontSize="small"
                      label={t(`inbox_${masking}`) || masking}
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                      {t('role_start_date') || 'Start'}
                    </Typography>
                    <Typography variant="body2">{member.roleStartDate ? String(member.roleStartDate).slice(0, 10) : '-'}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500 }}>
                      {t('role_end_date') || 'End'}
                    </Typography>
                    <Typography variant="body2">{member.roleEndDate ? String(member.roleEndDate).slice(0, 10) : '-'}</Typography>
                  </Box>
                  {member.description?.trim() ? (
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70, fontWeight: 500, flexShrink: 0, lineHeight: 1.6 }}>
                        {t('achievements_description') || 'Description'}
                      </Typography>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <ExpandableText text={member.description} variant="body2" />
                      </Box>
                    </Box>
                  ) : null}
              </TeamMemberMobileCard>
            );
          })}
        </Stack>
      ) : (
        <TeamMemberTableShell
          minWidth={980}
          head={(
            <>
                <TableCell>
                  <TableSortLabel active={orderBy === 'name'} direction={orderBy === 'name' ? orderDirection : 'asc'} onClick={() => handleRequestSort('name')}>
                    {t('team_member') || 'Team Member'}
                  </TableSortLabel>
                </TableCell>
                <TableCell>
                  <TableSortLabel active={orderBy === 'role'} direction={orderBy === 'role' ? orderDirection : 'asc'} onClick={() => handleRequestSort('role')}>
                    {t('role') || 'Role'}
                  </TableSortLabel>
                </TableCell>
                <TableCell>{t('role_start_date') || 'Start'}</TableCell>
                <TableCell>{t('role_end_date') || 'End'}</TableCell>
                <TableCell>
                  <TableSortLabel active={orderBy === 'masking'} direction={orderBy === 'masking' ? orderDirection : 'asc'} onClick={() => handleRequestSort('masking')}>
                    {t('masking') || 'Masking'}
                  </TableSortLabel>
                </TableCell>
                {showActionsCol && <TableCell align="right">{t('actions_label') || 'Actions'}</TableCell>}
            </>
          )}
        >
              {sortedTeam.map((member, idx) => {
                const masking = getTeamMemberMasking(member);
                const roleMeta = legalEntityRoles.find((r) => r.value.toLowerCase() === String(member.role || '').toLowerCase());
                const roleLabel = roleMeta ? (t(roleMeta.labelKey) || roleMeta.labelEn) : (member.role || '-');
                const roleColor = roleColorMap[String(member.role || '').toLowerCase()] || 'default';
                return (
                  <React.Fragment key={member.id || idx}>
                    <TableRow hover sx={member.description?.trim() ? { '& > td': { borderBottom: 0 } } : undefined}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <TeamMemberIdentity
                          user={getMemberAvatarUser(member)}
                          name={member.name}
                          email={member.email}
                          onClick={member.userId ? () => navigate(`/users/${member.userId}`) : undefined}
                          avatarSize={32}
                          nameVariant="body2"
                          nameFontWeight={500}
                          direction={isFa ? 'ltr' : undefined}
                          textAlign={isFa ? 'right' : undefined}
                        />
                        {member.isPrimary && (
                          <Chip label={t('legal_primary_representative') || 'Primary Representative'} size="small" color="primary" sx={{ ml: 0.5 }} />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {editingMemberId === member.id ? (
                        <TeamMemberRoleEditor
                          value={editingRoleValue}
                          customValue={editingRoleCustomValue}
                          options={legalEntityRoles.map((role) => ({ value: role.value, label: t(role.labelKey) || role.labelEn }))}
                          onChange={setEditingRoleValue}
                          onCustomChange={setEditingRoleCustomValue}
                          onCommit={(val) => handleSaveRole(member, val)}
                          onCancel={handleCancelEditRole}
                          onOtherSelected={() => { editingOtherRef.current = true; }}
                          allowCloseCancel={() => !editingOtherRef.current}
                          minWidth={140}
                        />
                      ) : (
                        <Chip
                          label={roleLabel}
                          size="small"
                          color={roleColor}
                          variant="outlined"
                          onClick={() => handleStartEditRole(member)}
                          sx={{ cursor: isOwner ? 'pointer' : 'default' }}
                        />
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
                        canChange={(!member.isPrimary) && (isOwner || String(member.userId) === String(currentUserId || ''))}
                        onChange={(value) => handleUpdateMasking(member, value)}
                        allowedValues={isOwner ? ['public', 'private', 'rejected'] : ['public', 'private']}
                        controlVariant="standard"
                        chipVariant="outlined"
                        iconFontSize="small"
                        label={t(`inbox_${masking}`) || masking}
                      />
                    </TableCell>
                    {showActionsCol && (
                      <TableCell align="right">
                        <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
                          {member.userId && String(member.userId) !== currentUserId && (
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={(e) => { e.stopPropagation(); setChatTarget({ userId: String(member.userId), name: member.name, avatar: member.avatarUrl || member.avatarThumb }); }}
                              aria-label={t('message_button') || 'Message'}
                              title={t('message_button') || 'Message'}
                            >
                              <ChatIcon fontSize="small" />
                            </IconButton>
                          )}
                          {(isOwner || String(member.userId || '') === String(currentUserId || '')) && (
                            <IconButton size="small" onClick={() => handleOpenEditDetails(member)} aria-label={t('edit') || 'Edit'}>
                              <EditRoundedIcon fontSize="small" />
                            </IconButton>
                          )}
                          {isOwner && (
                            <IconButton size="small" color="error" onClick={() => handleDeleteClick(member)} disabled={member.isPrimary} aria-label={t('delete') || 'Delete'}>
                              <DeleteRoundedIcon fontSize="small" />
                            </IconButton>
                          )}
                        </Box>
                      </TableCell>
                    )}
                  </TableRow>
                  <TeamMemberDescriptionRow description={member.description} colSpan={5 + (showActionsCol ? 1 : 0)} />
                </React.Fragment>
                );
              })}
        </TeamMemberTableShell>
      )}


      <StandardDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        size="sm"
        fullScreenOnMobile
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
          {isOwner ? (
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
          ) : (
            <TextField
              size="small"
              label={t('name') || 'Name'}
              fullWidth
              value={newMemberName || (currentUserProfile as any)?.email || currentUserId}
              disabled
              InputLabelProps={{ shrink: true }}
            />
          )}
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
          <TextField
            size="small"
            type="date"
            label={t('role_start_date') || 'Role start date'}
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={newMemberRoleStartDate}
            onChange={(e) => setNewMemberRoleStartDate(e.target.value)}
          />
          <TextField
            size="small"
            type="date"
            label={t('role_end_date') || 'Role end date'}
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={newMemberRoleEndDate}
            onChange={(e) => setNewMemberRoleEndDate(e.target.value)}
          />
          <TextField
            size="small"
            label={t('achievements_description') || 'Achievements / Description'}
            fullWidth
            multiline
            minRows={3}
            InputLabelProps={{ shrink: true }}
            value={newMemberDescription}
            onChange={(e) => setNewMemberDescription(e.target.value)}
            placeholder={t('achievements_description_placeholder') || 'Describe role achievements and responsibilities'}
          />
        </Box>
      </StandardDialog>

      <TeamMemberDetailsDialog
        open={editDialogOpen}
        onClose={() => {
          setEditDialogOpen(false);
          setEditTarget(null);
        }}
        onSave={handleSaveEditDetails}
        saving={saving}
        disabled={!editTarget}
        startDate={editRoleStartDate}
        endDate={editRoleEndDate}
        description={editDescription}
        onStartDateChange={setEditRoleStartDate}
        onEndDateChange={setEditRoleEndDate}
        onDescriptionChange={setEditDescription}
      />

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

      <DirectChatDialog
        open={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        targetUserId={chatTarget?.userId || ''}
        targetUserName={chatTarget?.name}
        targetAvatar={chatTarget?.avatar}
      />
    </Box>
  );
};

export default LegalEntityTeamTab;
