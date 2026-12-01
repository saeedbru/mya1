import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Button,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Alert,
  CircularProgress,
  Menu,
  Divider,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  AddRounded as AddRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  EditRounded as EditRoundedIcon,
  Public as PublicIcon,
  Lock as LockIcon,
  Block as RejectedIcon,
  Schedule as PendingIcon,
  Save as SaveIcon,
  CloseRounded as CloseRoundedIcon,
  Check as CheckIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import EntityAutocomplete, { EntityItem } from '../../../components/common/EntityAutocomplete';
import sharedAssignmentService from '../services/assignment.service';

export interface ContentAssignment {
  id: string;
  userId?: string;
  targetUserId?: string;
  targetEmail?: string;
  role: string;
  masking: 'public' | 'private' | 'rejected';
  displayName: string;
  isCreator?: boolean;
  status?: string;
}

export interface AclState {
  view: string[];
  edit: string[];
  delete: string[];
}

export interface ContentAccessTabProps {
  contentType: 'project' | 'activity' | 'resource';
  contentId: string;
  contentName: string;
  heading?: string;
  assignments?: ContentAssignment[];
  acl: AclState;
  canEdit: boolean;
  showMembersTab?: boolean;
  allUsers?: EntityItem[];
  userCreateEndpoint?: string;
  userCreatePayload?: Record<string, unknown>;
  onAssignmentAdded?: () => void;
  onAssignmentRemoved?: () => void;
  onAssignmentMaskingChanged?: () => void;
  onAclChanged?: () => void;
  visibility?: string;
  onVisibilityChanged?: (visibility: string) => void;
  status?: string;
  onStatusChanged?: (status: string) => void;
}

const ROLE_OPTIONS: Record<string, string[]> = {
  project: ['Manager', 'Coordinator', 'Architect', 'Contractor', 'Client', 'Contributor', 'Viewer'],
  activity: ['member'],
  resource: ['editor', 'viewer'],
};

const ROLE_LABEL_KEYS: Record<string, string> = {
  'Project Owner': 'team_role_owner',
  'Manager': 'team_role_manager',
  'Coordinator': 'team_role_coordinator',
  'Architect': 'team_role_architect',
  'Contractor': 'team_role_contractor',
  'Client': 'team_role_client',
  'Contributor': 'team_role_contributor',
  'Viewer': 'team_role_viewer',
};

const ContentAccessTab: React.FC<ContentAccessTabProps> = ({
  contentType,
  contentId,
  _contentName,
  heading,
  assignments,
  acl,
  canEdit,
  showMembersTab = true,
  allUsers,
  userCreateEndpoint = "/users/create-placeholder",
  userCreatePayload = { role: 'user' },
  onAssignmentAdded,
  onAssignmentRemoved,
  onAssignmentMaskingChanged,
  onAclChanged,
  visibility,
  onVisibilityChanged,
  status,
  onStatusChanged,
}) => {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [localVisibility, setLocalVisibility] = useState(visibility);
  const [localStatus, setLocalStatus] = useState(status);

  useEffect(() => {
    setLocalVisibility(visibility);
  }, [visibility]);

  useEffect(() => {
    setLocalStatus(status);
  }, [status]);

  // Members state
  const [localAssignments, setLocalAssignments] = useState<ContentAssignment[]>(assignments || []);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newAssigneeEmail, setNewAssigneeEmail] = useState('');
  const [newAssigneeUserId, setNewAssigneeUserId] = useState('');
  const [newAssigneeUserName, setNewAssigneeUserName] = useState('');
  const [newAssigneeRole, setNewAssigneeRole] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<ContentAssignment | null>(null);

   // ACL state - keep the draft in sync with the server-provided acl, but never
   // overwrite in-progress edits while the user is in edit mode.
   const [localAcl, setLocalAcl] = useState<AclState>(acl);
   const [editMode, setEditMode] = useState(false);

   const getCurrentUserId = (): string => {
     try {
       const user = JSON.parse(localStorage.getItem('user') || '{}');
       return user?.id || user?.userId || '';
     } catch {
       return '';
     }
   };

   useEffect(() => {
     setLocalAssignments(assignments || []);
   }, [assignments]);

   useEffect(() => {
     if (!editMode) {
       setLocalAcl(acl);
     }
   }, [acl, editMode]);

  const maskingIconMap: Record<string, React.ElementType> = {
    public: PublicIcon,
    private: LockIcon,
    pending: PendingIcon,
    rejected: RejectedIcon,
  };

  const maskingColorMap: Record<string, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
    public: 'success',
    private: 'info',
    pending: 'warning',
    rejected: 'error',
  };

  const getMaskingLabel = (masking: string) => {
    switch (masking) {
      case 'public':
        return t('inbox_public') || 'Public';
      case 'private':
        return t('inbox_private') || 'Private';
      case 'pending':
        return t('inbox_pending') || 'Pending';
      case 'rejected':
        return t('inbox_rejected') || 'Rejected';
      default:
        return masking;
    }
  };

  const handleAddAssignment = async () => {
    if (!newAssigneeUserId && !newAssigneeEmail) return;
    if (!newAssigneeRole) return;
    if (contentType === 'resource' && !newAssigneeUserId) {
      setError('Please select a user from the list to add to this resource.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const currentUserId = getCurrentUserId();
      const isSelfAssignment = String(newAssigneeUserId || '') === String(currentUserId);
      await sharedAssignmentService.addAssignment(contentType, contentId, {
        targetUserId: newAssigneeUserId || undefined,
        targetEmail: newAssigneeEmail || undefined,
        role: newAssigneeRole,
        masking: isSelfAssignment ? 'private' : 'pending',
        userName: newAssigneeUserName || undefined,
      });
      setShowAddDialog(false);
      setNewAssigneeEmail('');
      setNewAssigneeUserId('');
      setNewAssigneeUserName('');
      setNewAssigneeRole('');
      onAssignmentAdded?.();
    } catch (err: any) {
      setError(err.message || 'Failed to add member');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    setIsLoading(true);
    setError('');
    try {
      await sharedAssignmentService.removeAssignment(contentType, contentId, assignmentId);
      onAssignmentRemoved?.();
    } catch (err: any) {
      setError(err.message || 'Failed to remove member');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateMasking = async (assignmentId: string, newMasking: 'public' | 'private' | 'pending' | 'rejected') => {
    setIsLoading(true);
    setError('');
    try {
      await sharedAssignmentService.updateMasking(contentType, contentId, assignmentId, newMasking);
      onAssignmentMaskingChanged?.();
    } catch (err: any) {
      setError(err.message || 'Failed to update masking');
    } finally {
      setIsLoading(false);
    }
  };

  const getAclEntries = (): Array<{ entry: string; view: boolean; edit: boolean; delete: boolean }> => {
    const map = new Map<string, { view: boolean; edit: boolean; delete: boolean }>();
    (localAcl.view || []).forEach((entry) => {
      if (!map.has(entry)) map.set(entry, { view: false, edit: false, delete: false });
      map.get(entry)!.view = true;
    });
    (localAcl.edit || []).forEach((entry) => {
      if (!map.has(entry)) map.set(entry, { view: false, edit: false, delete: false });
      map.get(entry)!.edit = true;
    });
    (localAcl.delete || []).forEach((entry) => {
      if (!map.has(entry)) map.set(entry, { view: false, edit: false, delete: false });
      map.get(entry)!.delete = true;
    });
    return Array.from(map.entries()).map(([entry, access]) => ({ entry, ...access }));
  };

  const handleToggleAcl = async (entry: string, target: 'view' | 'edit' | 'delete') => {
    setLocalAcl((prev) => {
      const current = prev[target] || [];
      const next = current.includes(entry)
        ? current.filter((item) => item !== entry)
        : [...current, entry];
      return { ...prev, [target]: next };
    });
  };

  const handleRemoveAclEntry = (target: 'view' | 'edit' | 'delete', entry: string) => {
    setLocalAcl((prev) => ({
      ...prev,
      [target]: (prev[target] || []).filter((item) => item !== entry),
    }));
  };

  const handleSelectEntity = (entity: any) => {
    if (entity?.id) setNewAssigneeUserId(entity.id);
    if (entity?.email) setNewAssigneeEmail(entity.email);
    const name = entity?.name || entity?.username || entity?.firstName || '';
    setNewAssigneeUserName(name);
  };

  const [saving, setSaving] = useState(false);
  const [pendingVisibility, setPendingVisibility] = useState<string | undefined>(visibility);
  const [pendingStatus, setPendingStatus] = useState<string | undefined>(status);

  const handleEdit = () => {
    setPendingVisibility(localVisibility);
    setPendingStatus(localStatus);
    setEditMode(true);
    setError('');
  };

  const currentUserId = typeof window !== 'undefined' ? (() => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return user?.id || user?.userId || '';
    } catch {
      return '';
    }
  })() : '';

  const isOwner = localAssignments.some((item) => {
    const roleLower = String(item.role || '').toLowerCase();
    if (contentType === 'project') return roleLower === 'project owner' && String(item.userId || '') === String(currentUserId);
    if (contentType === 'activity') return roleLower === 'coordinator' && String(item.userId || '') === String(currentUserId);
    if (contentType === 'resource') return roleLower === 'provider' && String(item.userId || '') === String(currentUserId);
    return false;
  });

  const isAdmin = (() => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return String(user?.role || '').toLowerCase() === 'admin';
    } catch {
      return false;
    }
  })();

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const promises: Promise<void>[] = [];
      if (visibility !== undefined && pendingVisibility !== undefined && pendingVisibility !== localVisibility) {
        promises.push(Promise.resolve(onVisibilityChanged?.(pendingVisibility)));
      }
      if (status !== undefined && pendingStatus !== undefined && pendingStatus !== localStatus) {
        promises.push(Promise.resolve(onStatusChanged?.(pendingStatus)));
      }
      const originalAcl = acl;
      const aclChanged = JSON.stringify(localAcl) !== JSON.stringify(originalAcl);
      if (aclChanged) {
        promises.push(Promise.resolve(sharedAssignmentService.updateAcl(contentType, contentId, localAcl)));
      }
      if (promises.length > 0) {
        await Promise.all(promises);
      }
      setLocalVisibility(pendingVisibility ?? localVisibility);
      setLocalStatus(pendingStatus ?? localStatus);
      await onAclChanged?.();
      setEditMode(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditMode(false);
    setLocalVisibility(visibility);
    setLocalStatus(status);
    setLocalAcl(acl);
    setError('');
  };

  const handleAclEntitySelect = (target: 'view' | 'edit' | 'delete') => (entity: any) => {
    if (!entity) return;
    const entry = entity.email || entity.id || '';
    if (!entry) return;
    setLocalAcl((prev) => {
      const existing = prev[target] || [];
      if (existing.includes(entry)) return prev;
      return {
        ...prev,
        [target]: [...existing, entry],
      };
    });
  };

  const aclTabIndex = showMembersTab ? 1 : 0;

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {(visibility !== undefined || status !== undefined) && (
        <Card sx={{ mb: 2 }}>
          <Box sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle1">
                {heading || t('content_access_tab') || 'Access Settings'}
              </Typography>
              {canEdit && !editMode && (
                <Button size="small" variant="outlined" startIcon={<EditRoundedIcon />} onClick={handleEdit}>
                  {t('edit') || 'EditRounded'}
                </Button>
              )}
            </Box>

            <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableBody>
                  {visibility !== undefined && (
                    <TableRow>
                      <TableCell sx={{ fontWeight: 500, width: '40%' }}>
                        {t('contentVisibility') || 'Content VisibilityRounded'}
                      </TableCell>
                      <TableCell>
                        {editMode ? (
                          <Box>
                            <FormControl fullWidth size="small">
                              <InputLabel>{t('visibility') || 'VisibilityRounded'}</InputLabel>
                              <Select
                                value={pendingVisibility || 'public'}
                                label={t('visibility') || 'VisibilityRounded'}
                                onChange={(e) => setPendingVisibility(e.target.value)}
                              >
                                <MenuItem value="public">{t('visibility_public') || 'Public'}</MenuItem>
                                <MenuItem value="private">{t('visibility_private') || 'Private'}</MenuItem>
                                <MenuItem value="hidden">{t('visibility_hidden') || 'Hidden'}</MenuItem>
                              </Select>
                            </FormControl>
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                              {pendingVisibility === 'private'
                                ? t('visibleToAuthorizedUsers') || 'Visible only to authorized users'
                                : pendingVisibility === 'hidden'
                                  ? t('visibleToOwnerAndAdminOnly') || 'Visible only to owner and admins'
                                  : t('visibleToEveryone') || 'Visible to everyone'}
                            </Typography>
                          </Box>
                        ) : (
                          <Box>
                            <Typography variant="body2">
                              {t('visibility_' + localVisibility) || localVisibility}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {localVisibility === 'private'
                                ? t('visibleToAuthorizedUsers') || 'Visible only to authorized users'
                                : localVisibility === 'hidden'
                                  ? t('visibleToOwnerAndAdminOnly') || 'Visible only to owner and admins'
                                  : t('visibleToEveryone') || 'Visible to everyone'}
                            </Typography>
                          </Box>
                        )}
                      </TableCell>
                    </TableRow>
                  )}

                  {status !== undefined && (
                    <TableRow>
                      <TableCell sx={{ fontWeight: 500, width: '40%' }}>
                        {t('projects_status') || 'Status'}
                      </TableCell>
                      <TableCell>
                        {editMode ? (
                          <FormControl fullWidth size="small">
                            <InputLabel>{t('projects_status') || 'Status'}</InputLabel>
                            <Select
                              value={pendingStatus || 'active'}
                              label={t('projects_status') || 'Status'}
                              onChange={(e) => setPendingStatus(e.target.value)}
                            >
                              <MenuItem value="draft">{t('project_status_draft') || 'Draft'}</MenuItem>
                              <MenuItem value="active">{t('project_status_active') || 'Active'}</MenuItem>
                              <MenuItem value="completed">{t('project_status_completed') || 'Completed'}</MenuItem>
                              <MenuItem value="archived">{t('project_status_archived') || 'Archived'}</MenuItem>
                            </Select>
                          </FormControl>
                        ) : (
                          <Typography variant="body2">
                            {t('project_status_' + localStatus) || localStatus}
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              </TableContainer>
            </Box>
           </Card>
       )}

        {showMembersTab && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 1 }}>
          <Tabs value={subTab} onChange={(e, newVal) => setSubTab(newVal)}>
            <Tab label={t('content_assignments') || 'Members'} />
            <Tab label={t('content_acl') || 'Access Control (ACL)'} />
          </Tabs>
        </Box>
      )}

      {/* Members Tab */}
      {showMembersTab && subTab === 0 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Typography variant="subtitle1">
              {t('content_assignments') || 'Members'} ({localAssignments.length})
            </Typography>
              {canEdit && (
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} onClick={() => setShowAddDialog(true)}>
                    {t('add_member') || 'AddRounded Member'}
                  </Button>
                </Box>
              )}
          </Box>

          {localAssignments.length === 0 ? (
            <Alert severity="info">{t('no_assignments') || 'No members found'}</Alert>
          ) : (
            <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>#</TableCell>
                    <TableCell>{t('name') || 'Name'}</TableCell>
                    <TableCell>{t('role') || 'Role'}</TableCell>
                    <TableCell>{t('masking') || 'Masking'}</TableCell>
                    {canEdit && <TableCell align="right">{t('actions_label') || 'Actions'}</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {localAssignments.map((item, idx) => {
                    const MaskingIcon = maskingIconMap[item.masking] || LockIcon;
                    const maskingColor = maskingColorMap[item.masking] || 'default';
                    return (
                      <TableRow key={item.id || idx} hover>
                        <TableCell>{idx + 1}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {item.displayName}
                            {item.isCreator && (
                              <Chip label={item.role} size="small" color="primary" variant="outlined" />
                            )}
                          </Box>
                        </TableCell>
                        <TableCell>{item.role}</TableCell>
                        <TableCell>
                          <Chip icon={<MaskingIcon fontSize="small" />} label={getMaskingLabel(item.masking)} color={maskingColor as any} size="small" variant="outlined" />
                        </TableCell>
                        {canEdit && (
                          <TableCell align="right">
                            <IconButton size="small" onClick={(e) => { setSelectedAssignment(item); setAnchorEl(e.currentTarget); }}>
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {/* Masking MenuRounded */}
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => { setAnchorEl(null); setSelectedAssignment(null); }}>
            {selectedAssignment && !selectedAssignment.isCreator && (
              <>
                <MenuItem onClick={() => { handleUpdateMasking(selectedAssignment.id, 'public'); setAnchorEl(null); setSelectedAssignment(null); }}>
                  <PublicIcon sx={{ mr: 1 }} fontSize="small" color="success" />
                  <Box>
                    <Typography variant="body2">{t('inbox_public') || 'Public'}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('inbox_public_desc') || 'Visible to everyone'}</Typography>
                  </Box>
                </MenuItem>
                <MenuItem onClick={() => { handleUpdateMasking(selectedAssignment.id, 'private'); setAnchorEl(null); setSelectedAssignment(null); }}>
                  <LockIcon sx={{ mr: 1 }} fontSize="small" color="info" />
                  <Box>
                    <Typography variant="body2">{t('inbox_private') || 'Private'}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('inbox_private_desc') || 'Only visible to related users'}</Typography>
                  </Box>
                </MenuItem>
                <MenuItem onClick={() => { handleUpdateMasking(selectedAssignment.id, 'pending'); setAnchorEl(null); setSelectedAssignment(null); }}>
                  <PendingIcon sx={{ mr: 1 }} fontSize="small" color="warning" />
                  <Box>
                    <Typography variant="body2">{t('inbox_pending') || 'Pending'}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('inbox_pending_desc') || 'Awaiting response'}</Typography>
                  </Box>
                </MenuItem>
                <MenuItem onClick={() => { handleUpdateMasking(selectedAssignment.id, 'rejected'); setAnchorEl(null); setSelectedAssignment(null); }}>
                  <RejectedIcon sx={{ mr: 1 }} fontSize="small" color="error" />
                  <Box>
                    <Typography variant="body2">{t('inbox_rejected') || 'Rejected'}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('inbox_rejected_desc') || 'Only visible to admin'}</Typography>
                  </Box>
                </MenuItem>
                <Divider />
                <MenuItem onClick={() => { handleRemoveAssignment(selectedAssignment.id); setAnchorEl(null); setSelectedAssignment(null); }} sx={{ color: 'error.main' }}>
                  <DeleteRoundedIcon sx={{ mr: 1 }} fontSize="small" />
                  <Typography variant="body2">{t('remove_member') || 'Remove'}</Typography>
                </MenuItem>
              </>
            )}
          </Menu>

           {/* AddRounded Member Dialog */}
           <Dialog open={showAddDialog} onClose={() => setShowAddDialog(false)} maxWidth="sm" fullWidth>
             <DialogTitle sx={{ pb: 1 }}>{t('add_member') || 'AddRounded Member'}</DialogTitle>
             <DialogContent>
               <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <EntityAutocomplete
                    entityType="user"
                    onSelect={handleSelectEntity}
                    inputName="no-autofill-add-member"
                    placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
                    showAllOnFocus={true}
                    allowCreate={true}
                   allUsers={allUsers}
                   fetchEndpoint="/users/public"
                   createEndpoint={userCreateEndpoint}
                   createPayload={userCreatePayload}
                 />
                  <FormControl fullWidth size="small">
                    <InputLabel shrink>{t('select_role') || 'Select Role'}</InputLabel>
                    <Select value={newAssigneeRole} label={t('select_role') || 'Select Role'} onChange={(e) => setNewAssigneeRole(e.target.value)}>
                      {(ROLE_OPTIONS[contentType] || []).map((role) => {
                        const label = t(ROLE_LABEL_KEYS[role] || role) || role;
                        return (
                          <MenuItem key={role} value={role}>{label}</MenuItem>
                        );
                      })}
                    </Select>
                  </FormControl>
               </Box>
             </DialogContent>
             <DialogActions>
               <Button onClick={() => setShowAddDialog(false)}>{t('cancel') || 'Cancel'}</Button>
               <Button variant="contained" onClick={handleAddAssignment} disabled={isLoading || (!newAssigneeUserId && !newAssigneeEmail) || !newAssigneeRole}>
                 {isLoading ? <CircularProgress size={20} /> : t('add_member') || 'AddRounded'}
               </Button>
             </DialogActions>
             </Dialog>
           </Box>
         )}

       {/* ACL Tab */}
      {(subTab === aclTabIndex) && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1">{t('content_acl') || 'Access Control (ACL)'}</Typography>
          </Box>

          <Card sx={{ mb: 1 }}>
            <Box sx={{ p: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                   <EntityAutocomplete
                     entityType="user"
                     onSelect={handleAclEntitySelect('view')}
                     size="small"
                     placeholder={editMode ? (t('acl_add_user_placeholder') || 'AddRounded user...') : ''}
                     allowCreate={true}
                     allUsers={allUsers}
                     fetchEndpoint="/users/public"
                     createEndpoint={userCreateEndpoint}
                     createPayload={userCreatePayload}
                     disabled={!editMode}
                    />
              </Box>
              <Divider sx={{ mb: 1 }} />
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>{t('name') || 'Entry'}</TableCell>
                      <TableCell align="center">{t('acl_view_access') || 'View Access'}</TableCell>
                      <TableCell align="center">{t('acl_edit_access') || 'EditRounded Access'}</TableCell>
                      <TableCell align="center">{t('acl_delete_access') || 'DeleteRounded Access'}</TableCell>
                      {canEdit && <TableCell align="right">{t('actions_label') || 'Actions'}</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {getAclEntries().length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={canEdit ? 6 : 5} align="center">
                          <Typography variant="body2" color="text.secondary" sx={{ py: 1.5 }}>
                            {t('empty') || 'Empty'}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      getAclEntries().map((row, idx) => (
                        <TableRow key={row.entry + idx} hover>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell>{row.entry}</TableCell>
                          <TableCell align="center">
                            <IconButton
                              size="small"
                              color={row.view ? 'success' : 'default'}
                              onClick={() => handleToggleAcl(row.entry, 'view')}
                              disabled={!canEdit || !editMode}
                            >
                              {row.view ? <CheckIcon fontSize="small" /> : <CloseRoundedIcon fontSize="small" />}
                            </IconButton>
                          </TableCell>
                          <TableCell align="center">
                            <IconButton
                              size="small"
                              color={row.edit ? 'success' : 'default'}
                              onClick={() => handleToggleAcl(row.entry, 'edit')}
                              disabled={!canEdit || !editMode}
                            >
                              {row.edit ? <CheckIcon fontSize="small" /> : <CloseRoundedIcon fontSize="small" />}
                            </IconButton>
                          </TableCell>
                          <TableCell align="center">
                            <IconButton
                              size="small"
                              color={row.delete ? 'error' : 'default'}
                              onClick={() => handleToggleAcl(row.entry, 'delete')}
                              disabled={!canEdit || !editMode}
                            >
                              {row.delete ? <CheckIcon fontSize="small" /> : <CloseRoundedIcon fontSize="small" />}
                            </IconButton>
                          </TableCell>
                          {canEdit && (
                            <TableCell align="right">
                              <IconButton size="small" color="error" onClick={() => { handleRemoveAclEntry('view', row.entry); handleRemoveAclEntry('edit', row.entry); handleRemoveAclEntry('delete', row.entry); }} disabled={!editMode}>
                                <DeleteRoundedIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </Card>
        </Box>
      )}
      {editMode && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
          <Button variant="outlined" startIcon={<CloseRoundedIcon />} onClick={handleCancel} disabled={saving}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving}>
            {saving ? <CircularProgress size={20} /> : t('saveChanges') || 'Save Changes'}
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default ContentAccessTab;

