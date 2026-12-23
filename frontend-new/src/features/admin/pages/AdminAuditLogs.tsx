import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import adminService, { AuditLog, AuditLogsResponse } from '../services/admin.service';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  SelectChangeEvent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
  CircularProgress,
} from '@mui/material';
import { ArrowBack as ArrowBackIcon, ManageSearchRounded as ManageSearchRoundedIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import { formatDateTime } from '../../../utils/date';
import DateInputL10n from '../../../components/common/DateInputL10n';
import { useUserStore } from '../../../features/users/store/user.store';

const AdminAuditLogs: React.FC = () => {
  const { t } = useTranslation();
  const tl = (key: string, fallback: string) => {
    const val = t(key);
    return val === key ? fallback : val;
  };
  const navigate = useNavigate();
  const { settings } = useUserStore();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const actionOptions = [
    { value: '', label: tl('all', 'All') },
    { value: 'admin.session.revoke', label: tl('admin_audit_action_session_revoke', 'Session revoke') },
    { value: 'admin.user.role.update', label: tl('admin_audit_action_user_role_update', 'User role update') },
    { value: 'admin.user.delete', label: tl('admin_audit_action_user_delete', 'User delete') },
    { value: 'admin.user.password.reset', label: tl('admin_audit_action_user_password_reset', 'User password reset') },
    { value: 'admin.user.update', label: tl('admin_audit_action_user_update', 'User update') },
  ];

  const targetTypeOptions = [
    { value: '', label: tl('all', 'All') },
    { value: 'session', label: tl('admin_audit_target_session', 'Session') },
    { value: 'user', label: tl('admin_audit_target_user', 'User') },
  ];

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const response: AuditLogsResponse = await adminService.getAuditLogs({
        page: page + 1,
        limit: rowsPerPage,
        search: searchQuery || undefined,
        action: actionFilter || undefined,
        targetType: targetTypeFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setLogs(response.data);
      setTotalCount(response.pagination.total);
    } catch (err: any) {
      setError(err.message || tl('admin_audit_failed_load', 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadLogs reads local filter state
  }, [page, rowsPerPage]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setPage(0);
      loadLogs();
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadLogs reads local filter state
  }, [searchQuery, actionFilter, targetTypeFilter, startDate, endDate]);

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1, sm: 2 } }}>
          <IconButton onClick={() => navigate('/settings')} aria-label={t('back') || 'Back'} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {tl('admin_audit_logs_title', 'Audit Logs')}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {tl('admin_audit_logs_subtitle', 'Review admin actions and security-sensitive changes')}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}

        <Paper sx={{ mb: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={tl('admin_audit_search_placeholder', 'Search action, actor, target...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputLabelProps={{ shrink: true }}
              InputProps={{ startAdornment: (<InputAdornment position="start"><ManageSearchRoundedIcon fontSize="small" /></InputAdornment>) }}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 240 } }}
              inputProps={{ autoComplete: 'off' }}
            />
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
              <Select value={actionFilter} onChange={(e: SelectChangeEvent<string>) => setActionFilter(e.target.value)} displayEmpty>
                {actionOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
              <Select value={targetTypeFilter} onChange={(e: SelectChangeEvent<string>) => setTargetTypeFilter(e.target.value)} displayEmpty>
                {targetTypeOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <DateInputL10n label={t('admin_login_logs_start_date') || 'Start date'} value={startDate} onChange={(v) => setStartDate(v || '')} sx={{ minWidth: { xs: '100%', sm: 160 } }} />
            <DateInputL10n label={t('admin_login_logs_end_date') || 'End date'} value={endDate} onChange={(v) => setEndDate(v || '')} sx={{ minWidth: { xs: '100%', sm: 160 } }} />
            <Button variant="outlined" startIcon={<RefreshIcon fontSize="small" />} onClick={loadLogs} disabled={loading} sx={{ ml: { xs: 0, sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
              {t('refresh') || 'Refresh'}
            </Button>
          </Box>
        </Paper>

        <Paper>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: { xs: 560, md: 900 } }}>
              <TableHead>
                <TableRow>
                  <TableCell>{tl('admin_audit_time', 'Time')}</TableCell>
                  <TableCell>{tl('admin_audit_actor', 'Actor')}</TableCell>
                  <TableCell>{tl('admin_audit_action', 'Action')}</TableCell>
                  <TableCell>{tl('admin_audit_target', 'Target')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{tl('admin_audit_details', 'Details')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Box sx={{ py: { xs: 3, sm: 4 } }}><CircularProgress size={28} /></Box>
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: { xs: 3, sm: 4 } }}>
                        {tl('admin_audit_no_logs', 'No audit logs found')}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : logs.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell>
                      <Typography variant="body2">{log.created_at ? formatDateTime(log.created_at, settings?.dateFormat) : '-'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{log.actor_name || log.actor_email || '-'}</Typography>
                      {log.actor_email && log.actor_name && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{log.actor_email}</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={tl(`admin_audit_action_${log.action.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}`, log.action)} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{log.target_type}{log.target_id ? `: ${log.target_id}` : ''}</Typography>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Typography variant="body2" sx={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.metadata && Object.keys(log.metadata).length > 0 ? JSON.stringify(log.metadata) : '-'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            rowsPerPageOptions={[10, 20, 50, 100]}
            component="div"
            count={totalCount}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
            labelRowsPerPage={t('rows_per_page') || 'Rows per page'}
            labelDisplayedRows={(info) => `${info.from}-${info.to} ${t('of') || 'of'} ${info.count !== -1 ? info.count : `${info.to}+`}`}
          />
        </Paper>
      </Box>
    </Container>
  );
};

export default AdminAuditLogs;
