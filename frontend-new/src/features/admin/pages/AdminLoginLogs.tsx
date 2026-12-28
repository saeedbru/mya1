import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import adminService, { LoginLog, LoginLogsResponse } from '../services/admin.service';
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
  TablePagination,
  TableSortLabel,
  IconButton,
  Button,
  TextField,
  InputAdornment,
  CircularProgress,
  Alert,
  Chip,
  Avatar,
  MenuItem,
  FormControl,
  Select,
  SelectChangeEvent,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import { ArrowBack as ArrowBackIcon, ManageSearchRounded as ManageSearchRoundedIcon, Refresh as RefreshIcon, Download as DownloadIcon, VisibilityRounded as VisibilityRoundedIcon, Block as BlockIcon } from '@mui/icons-material';
import { formatDateTime, toDisplayDate } from '../../../utils/date';
import DateInputL10n from '../../../components/common/DateInputL10n';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import { useUserStore } from '../../../features/users/store/user.store';

interface Order {
  key: string;
  direction: 'asc' | 'desc';
}

const getStatusColor = (status?: string) => {
  if (!status) return 'default';
  switch (status.toLowerCase()) {
    case 'active':
      return 'success';
    case 'revoked':
      return 'error';
    case 'expired':
      return 'warning';
    default:
      return 'default';
  }
};

const getStatusText = (log: LoginLog) => {
  if (log.revoked_at) return 'revoked';
  if (new Date(log.expires_at) <= new Date()) return 'expired';
  return 'active';
};

const AdminLoginLogs: React.FC = () => {
  const { t } = useTranslation();
  const tl = (key: string, fallback: string) => {
    const val = t(key);
    return val === key ? fallback : val;
  };
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { settings } = useUserStore();
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<LoginLog | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<LoginLog | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [order, setOrder] = useState<Order>({ key: 'created_at', direction: 'desc' });

  const statusOptions = [
    { value: '', label: t('all_statuses') || 'همه وضعیت‌ها' },
    { value: 'active', label: t('admin_login_logs_status_active') || 'فعال' },
    { value: 'revoked', label: t('admin_login_logs_status_revoked') || 'لغو شده' },
    { value: 'expired', label: t('admin_login_logs_status_expired') || 'منقضی شده' },
  ];

  const getDeviceInfo = (userAgent?: string) => {
    if (!userAgent) return t('unknown') || 'ناشناس';
    if (userAgent.includes('Mobile')) return t('device_mobile') || 'موبایل';
    if (userAgent.includes('Tablet')) return t('device_tablet') || 'تاش';
    return t('device_desktop') || 'دسکتاپ';
  };

  const getBrowserInfo = (userAgent?: string) => {
    if (!userAgent) return t('unknown') || 'ناشناس';
    if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) return t('browser_chrome') || 'کروم';
    if (userAgent.includes('Firefox')) return t('browser_firefox') || 'فایرفاکس';
    if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return t('browser_safari') || 'سفاری';
    if (userAgent.includes('Edg')) return t('browser_edge') || 'اِیج';
    if (userAgent.includes('Opera') || userAgent.includes('OPR')) return t('browser_opera') || 'اوپرا';
    return t('browser_other') || 'سایر';
  };

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const response: LoginLogsResponse = await adminService.getLoginLogs({
        page: page + 1,
        limit: rowsPerPage,
        search: searchQuery || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy: order.key || undefined,
        sortOrder: order.direction,
      });
      setLogs(response.data);
      setTotalCount(response.pagination.total);
    } catch (err: any) {
      setError(err.message || t('admin_email_failed_load_login_logs') || 'بارگذاری لاگ‌های ورود ناموفق بود');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadLogs defined above, reads all filter state
  }, [page, rowsPerPage, order]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setPage(0);
      loadLogs();
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadLogs defined above, reads all filter state
  }, [searchQuery, statusFilter, startDate, endDate]);

  const handleRequestSort = (property: string) => {
    const isAsc = order.key === property && order.direction === 'asc';
    setOrder({ key: property, direction: isAsc ? 'desc' : 'asc' });
    setPage(0);
  };

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  };

  const handleStatusChange = (event: SelectChangeEvent<string>) => {
    setStatusFilter(event.target.value);
  };

  const handleStartDateChange = (value: string | null) => {
    setStartDate(value || '');
  };

  const handleEndDateChange = (value: string | null) => {
    setEndDate(value || '');
  };

  const handleRefresh = () => {
    loadLogs();
  };

  const handleViewDetails = (log: LoginLog) => {
    setSelectedLog(log);
  };

  const handleCloseDetails = () => {
    setSelectedLog(null);
  };

  const handleOpenRevoke = (log: LoginLog) => {
    setRevokeTarget(log);
  };

  const handleCloseRevoke = () => {
    if (!revoking) setRevokeTarget(null);
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setError('');
    try {
      await adminService.revokeLoginLogSession(revokeTarget.id);
      setSuccess(t('admin_login_logs_revoke_success') || 'نشست با موفقیت لغو شد');
      setRevokeTarget(null);
      await loadLogs();
    } catch (err: any) {
      setError(err.message || t('admin_login_logs_revoke_failed') || 'لغو نشست ناموفق بود');
    } finally {
      setRevoking(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      const allLogs: LoginLog[] = [];
      const limit = 100;
      let currentPage = 1;
      let total = 0;

      do {
        const response: LoginLogsResponse = await adminService.getLoginLogs({
          page: currentPage,
          limit,
          search: searchQuery || undefined,
          status: statusFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sortBy: order.key || undefined,
          sortOrder: order.direction,
        });
        allLogs.push(...response.data);
        total = response.pagination.total;
        currentPage += 1;
        if (!response.data.length) break;
      } while (allLogs.length < total);

      const escapeCsv = (value: unknown) => {
        const text = value == null ? '' : String(value);
        return `"${text.replace(/"/g, '""')}"`;
      };

      const headers = [
        t('admin_login_logs_user') || 'User',
        t('admin_login_logs_email') || 'Email',
        t('admin_login_logs_ip') || 'IP',
        t('admin_login_logs_device') || 'Device',
        t('admin_login_logs_browser') || 'Browser',
        t('admin_login_logs_status') || 'Status',
        t('admin_login_logs_last_activity') || 'Last activity',
        t('admin_login_logs_login_time') || 'Login time',
      ];

      const rows = allLogs.map((log) => {
        const status = getStatusText(log);
        return [
          getUserDisplayName(log, '-'),
          log.email || '',
          log.ip_address || '',
          getDeviceInfo(log.user_agent),
          getBrowserInfo(log.user_agent),
          tl(`admin_login_logs_status_${status}`, status),
          log.last_used_at ? toDisplayDate(log.last_used_at, settings?.dateFormat) : '',
          log.created_at ? formatDateTime(log.created_at, settings?.dateFormat) : '',
        ];
      });

      const csv = [headers, ...rows]
        .map((row) => row.map(escapeCsv).join(','))
        .join('\r\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `login-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || t('admin_login_logs_failed_export') || 'صادر‌سازی ناموفق بود');
    } finally {
      setExporting(false);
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
            {t('admin_login_logs_title') || 'لاگ‌های ورود'}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {t('admin_login_logs_subtitle') || 'نظارت بر نشست‌های ورود و فعالیت کاربران'}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ mb: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={t('admin_login_logs_search_placeholder') || 'جستجو بر اساس کاربر، ایمیل، آدرس IP...'}
              value={searchQuery}
              onChange={handleSearchChange}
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
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 170 } }}>
              <Select value={statusFilter} onChange={handleStatusChange} label={tl('admin_login_logs_status', 'Status')} displayEmpty>
                {statusOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {tl(`admin_login_logs_status_${option.value}`, option.label)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <DateInputL10n
              label={t('admin_login_logs_start_date') || 'تاریخ شروع'}
              value={startDate}
              onChange={handleStartDateChange}
              sx={{ minWidth: { xs: '100%', sm: 170 } }}
            />
            <DateInputL10n
              label={t('admin_login_logs_end_date') || 'تاریخ پایان'}
              value={endDate}
              onChange={handleEndDateChange}
              sx={{ minWidth: { xs: '100%', sm: 170 } }}
            />
            <Button variant="outlined" startIcon={<RefreshIcon fontSize="small" />} onClick={handleRefresh} disabled={loading} sx={{ ml: { xs: 0, sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
              {t('refresh') || 'بازخوانی'}
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon fontSize="small" />} onClick={handleExport} disabled={loading || exporting} sx={{ ml: { xs: 0, sm: 1 }, width: { xs: '100%', sm: 'auto' } }}>
              {exporting ? (t('loading') || 'Loading...') : (t('export') || 'صادرسازی')}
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
              ) : logs.length === 0 ? (
                <Box sx={{ py: 5, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('admin_login_logs_no_logs') || 'هیچ لاگ ورود یافت نشد'}
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {logs.map((log) => {
                    const status = getStatusText(log);
                    const displayName = getUserDisplayName(log, '—');
                    return (
                      <Paper key={log.id} variant="outlined" sx={{ p: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                            {displayName.charAt(0).toUpperCase()}
                          </Avatar>
                          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                            <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-word' }}>
                              {displayName}
                            </Typography>
                            {log.email && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', wordBreak: 'break-word' }}>
                                {log.email}
                              </Typography>
                            )}
                          </Box>
                          <Chip label={tl(`admin_login_logs_status_${status}`, status)} color={getStatusColor(status)} size="small" />
                        </Box>
                        <Divider sx={{ mb: 1.5 }} />
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.75, alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary">{t('admin_login_logs_ip') || 'آدرس IP'}</Typography>
                          <Typography variant="body2">{log.ip_address || '—'}</Typography>

                          <Typography variant="caption" color="text.secondary">{t('admin_login_logs_device') || 'دستگاه'}</Typography>
                          <Typography variant="body2">{getDeviceInfo(log.user_agent)}</Typography>

                          <Typography variant="caption" color="text.secondary">{t('admin_login_logs_browser') || 'مرورگر'}</Typography>
                          <Typography variant="body2">{getBrowserInfo(log.user_agent)}</Typography>

                          <Typography variant="caption" color="text.secondary">{t('admin_login_logs_last_activity') || 'آخرین فعالیت'}</Typography>
                          <Typography variant="body2">{log.last_used_at ? toDisplayDate(log.last_used_at, settings?.dateFormat) : '—'}</Typography>

                          <Typography variant="caption" color="text.secondary">{t('admin_login_logs_login_time') || 'زمان ورود'}</Typography>
                          <Typography variant="body2">{log.created_at ? formatDateTime(log.created_at, settings?.dateFormat) : '—'}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mt: 1 }}>
                          <Tooltip title={t('view_details') || 'مشاهده جزئیات'}>
                            <IconButton size="small" color="primary" aria-label="View Details" onClick={() => handleViewDetails(log)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {status === 'active' && (
                            <Tooltip title={t('revoke_session') || 'لغو نشست'}>
                              <IconButton size="small" color="warning" aria-label="Revoke Session" onClick={() => handleOpenRevoke(log)} disabled={revoking}>
                                <BlockIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </Paper>
                    );
                  })}
                </Box>
              )}
            </>
          ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 1000 }}>
              <TableHead>
                <TableRow>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'user'}
                      direction={order.key === 'user' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('user')}
                    >
                      {t('admin_login_logs_user') || 'کاربر'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'email'}
                      direction={order.key === 'email' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('email')}
                    >
                      {t('admin_login_logs_email') || 'ایمیل'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'table-cell', md: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'ip_address'}
                      direction={order.key === 'ip_address' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('ip_address')}
                    >
                      {t('admin_login_logs_ip') || 'آدرس IP'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'table-cell', sm: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'device'}
                      direction={order.key === 'device' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('device')}
                    >
                      {t('admin_login_logs_device') || 'دستگاه'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'table-cell', sm: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'browser'}
                      direction={order.key === 'browser' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('browser')}
                    >
                      {t('admin_login_logs_browser') || 'مرورگر'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'status'}
                      direction={order.key === 'status' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('status')}
                    >
                      {tl('admin_login_logs_status', 'Status')}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'last_used_at'}
                      direction={order.key === 'last_used_at' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('last_used_at')}
                    >
                      {t('admin_login_logs_last_activity') || 'آخرین فعالیت'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'created_at'}
                      direction={order.key === 'created_at' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('created_at')}
                    >
                      {t('admin_login_logs_login_time') || 'زمان ورود'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {t('admin_login_logs_actions') || 'عملیات'}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={10} align="center">
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: { xs: 3, sm: 4 } }}>
                        <CircularProgress size={32} />
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          {t('loading') || 'بارگذاری...'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} align="center">
                      <Box sx={{ py: { xs: 4, sm: 6 } }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('admin_login_logs_no_logs') || 'هیچ لاگ ورود یافت نشد'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => {
                    const status = getStatusText(log);
                    const displayName = getUserDisplayName(log, '—');
                    const initials = displayName.charAt(0).toUpperCase();
                    return (
                      <TableRow key={log.id} hover>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 }, bgcolor: 'primary.main' }}>
                              {initials}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" fontWeight={500}>
                                {displayName}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.email}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'table-cell', md: 'table-cell' } }}>
                          <Typography variant="body2" sx={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.ip_address || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'table-cell', sm: 'table-cell' } }}>
                          <Typography variant="body2">
                            {getDeviceInfo(log.user_agent)}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'table-cell', sm: 'table-cell' } }}>
                          <Typography variant="body2">
                            {getBrowserInfo(log.user_agent)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                            <Chip label={tl(`admin_login_logs_status_${status}`, status)} color={getStatusColor(status)} size="small" />
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'table-cell', lg: 'table-cell' } }}>
                          <Typography variant="body2">
                            {log.last_used_at ? toDisplayDate(log.last_used_at, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'table-cell', lg: 'table-cell' } }}>
                          <Typography variant="body2">
                            {log.created_at ? formatDateTime(log.created_at, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title={t('view_details') || 'مشاهده جزئیات'}>
                            <IconButton size="small" color="primary" aria-label="View Details" onClick={() => handleViewDetails(log)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {status === 'active' && (
                            <Tooltip title={t('revoke_session') || 'لغو نشست'}>
                              <IconButton size="small" color="warning" aria-label="Revoke Session" onClick={() => handleOpenRevoke(log)} disabled={revoking}>
                                <BlockIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          )}
          <TablePagination
            rowsPerPageOptions={[10, 20, 50, 100]}
            component="div"
            count={totalCount}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            labelRowsPerPage={t('rows_per_page') || 'ردیف در هر صفحه'}
            labelDisplayedRows={(paginationInfo) => {
              const { from, to, count } = paginationInfo;
              return isMobile
                ? `${from}-${to} / ${count !== -1 ? count : `${to}+`}`
                : `${from}–${to} ${t('of') || 'of'} ${count !== -1 ? count : `${to}+`}`;
            }}
            sx={{
              '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', px: { xs: 1, sm: 2 } },
              '& .MuiTablePagination-selectLabel': { display: isMobile ? 'none' : 'block' },
              '& .MuiTablePagination-displayedRows': { fontSize: { xs: '0.75rem', sm: '0.875rem' } },
            }}
          />
        </Paper>

        <Dialog open={Boolean(selectedLog)} onClose={handleCloseDetails} fullWidth maxWidth="sm">
          <DialogTitle>{t('admin_login_logs_details_title') || 'Session details'}</DialogTitle>
          <DialogContent dividers>
            {selectedLog && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' }, rowGap: 1.5, columnGap: 2 }}>
                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_user') || 'User'}</Typography>
                <Typography variant="body2">{getUserDisplayName(selectedLog, '-')}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_email') || 'Email'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedLog.email || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_ip') || 'IP'}</Typography>
                <Typography variant="body2">{selectedLog.ip_address || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_device') || 'Device'}</Typography>
                <Typography variant="body2">{getDeviceInfo(selectedLog.user_agent)}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_browser') || 'Browser'}</Typography>
                <Typography variant="body2">{getBrowserInfo(selectedLog.user_agent)}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_status') || 'Status'}</Typography>
                <Box>
                  <Chip label={tl(`admin_login_logs_status_${getStatusText(selectedLog)}`, getStatusText(selectedLog))} color={getStatusColor(getStatusText(selectedLog))} size="small" />
                </Box>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_login_time') || 'Login time'}</Typography>
                <Typography variant="body2">{selectedLog.created_at ? formatDateTime(selectedLog.created_at, settings?.dateFormat) : '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_last_activity') || 'Last activity'}</Typography>
                <Typography variant="body2">{selectedLog.last_used_at ? formatDateTime(selectedLog.last_used_at, settings?.dateFormat) : '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_expires_at') || 'Expires at'}</Typography>
                <Typography variant="body2">{selectedLog.expires_at ? formatDateTime(selectedLog.expires_at, settings?.dateFormat) : '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_revoked_at') || 'Revoked at'}</Typography>
                <Typography variant="body2">{selectedLog.revoked_at ? formatDateTime(selectedLog.revoked_at, settings?.dateFormat) : '-'}</Typography>

                <Divider sx={{ gridColumn: '1 / -1' }} />

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_session_id') || 'Session ID'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{selectedLog.id}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_user_agent') || 'User agent'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedLog.user_agent || '-'}</Typography>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDetails}>{t('close') || 'Close'}</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={Boolean(revokeTarget)} onClose={handleCloseRevoke} fullWidth maxWidth="xs">
          <DialogTitle>{t('admin_login_logs_revoke_confirm_title') || 'Revoke session'}</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              {t('admin_login_logs_revoke_confirm_message') || 'Are you sure you want to revoke this session?'}
            </Typography>
            {revokeTarget && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {getUserDisplayName(revokeTarget, '-')} ({revokeTarget.email || '-'})
              </Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseRevoke} disabled={revoking}>{t('cancel') || 'Cancel'}</Button>
            <Button color="warning" variant="contained" onClick={handleConfirmRevoke} disabled={revoking}>
              {revoking ? (t('loading') || 'Loading...') : (t('revoke_session') || 'Revoke session')}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default AdminLoginLogs;