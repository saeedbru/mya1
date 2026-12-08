import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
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
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  FilterList as FilterListIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  Block as BlockIcon,
  MoreVert as MoreVertIcon,
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
} from '@mui/icons-material';
import { toDisplayDate } from '../../../utils/date';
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
  const { user: currentUser } = useAuth();
  const { settings } = useUserStore();
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [order, setOrder] = useState<Order>({ key: 'created_at', direction: 'desc' });
  const [sortLoading, setSortLoading] = useState(false);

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
  }, [page, rowsPerPage]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setPage(0);
      loadLogs();
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery, statusFilter, startDate, endDate]);

  const handleRequestSort = (property: string) => {
    const isAsc = order.key === property && order.direction === 'asc';
    setOrder({ key: property, direction: isAsc ? 'desc' : 'asc' });
    setSortLoading(true);
    setTimeout(() => setSortLoading(false), 300);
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

  const handleStartDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setStartDate(event.target.value);
  };

  const handleEndDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setEndDate(event.target.value);
  };

  const handleRefresh = () => {
    loadLogs();
  };

  const handleExport = async () => {
    try {
      setSuccess(t('admin_login_logs_export_implemented') || 'صنعت صادر‌سازی در حال پیاده‌سازی است');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(t('admin_login_logs_failed_export') || 'صادر‌سازی ناموفق بود');
    }
  };

  const getDeviceInfo = (userAgent?: string) => {
    if (!userAgent) return 'Unknown';
    if (userAgent.includes('Mobile')) return 'Mobile';
    if (userAgent.includes('Tablet')) return 'Tablet';
    return 'Desktop';
  };

  const getBrowserInfo = (userAgent?: string) => {
    if (!userAgent) return 'Unknown';
    if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari';
    if (userAgent.includes('Edg')) return 'Edge';
    if (userAgent.includes('Opera') || userAgent.includes('OPR')) return 'Opera';
    return 'Other';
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
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <Select value={statusFilter} onChange={handleStatusChange} label={tl('admin_login_logs_status', 'Status')} displayEmpty>
                {statusOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {tl(`admin_login_logs_status_${option.value}`, option.label)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="date"
              label={t('admin_login_logs_start_date') || 'تاریخ شروع'}
              value={startDate}
              onChange={handleStartDateChange}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 150 }}
            />
            <TextField
              size="small"
              type="date"
              label={t('admin_login_logs_end_date') || 'تاریخ پایان'}
              value={endDate}
              onChange={handleEndDateChange}
              InputLabelProps={{ shrink: true }}
              sx={{ minWidth: 150 }}
            />
            <Button variant="outlined" startIcon={<RefreshIcon fontSize="small" />} onClick={handleRefresh} disabled={loading} sx={{ ml: 'auto' }}>
              {t('refresh') || 'بازخوانی'}
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon fontSize="small" />} onClick={handleExport} sx={{ ml: 1 }}>
              {t('export') || 'صادرسازی'}
            </Button>
          </Box>
        </Paper>

        <Paper>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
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
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'ip_address'}
                      direction={order.key === 'ip_address' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('ip_address')}
                    >
                      {t('admin_login_logs_ip') || 'آدرس IP'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'device'}
                      direction={order.key === 'device' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('device')}
                    >
                      {t('admin_login_logs_device') || 'دستگاه'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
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
                  <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'last_used_at'}
                      direction={order.key === 'last_used_at' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('last_used_at')}
                    >
                      {t('admin_login_logs_last_activity') || 'آخرین فعالیت'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                    <TableSortLabel
                      active={order.key === 'created_at'}
                      direction={order.key === 'created_at' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('created_at')}
                    >
                      {t('admin_login_logs_login_time') || 'زمان ورود'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right">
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
                    const displayName = log.name || log.username || log.email || '—';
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
                              {log.username && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                  @{log.username}
                                </Typography>
                              )}
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                {log.role}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.email}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                          <Typography variant="body2" sx={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.ip_address || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                          <Typography variant="body2">
                            {getDeviceInfo(log.user_agent)}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                          <Typography variant="body2">
                            {getBrowserInfo(log.user_agent)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                            <Chip label={tl(`admin_login_logs_status_${status}`, status)} color={getStatusColor(status)} size="small" />
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                          <Typography variant="body2">
                            {log.last_used_at ? toDisplayDate(log.last_used_at, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                          <Typography variant="body2">
                            {log.created_at ? toDisplayDate(log.created_at, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title={t('view_details') || 'مشاهده جزئیات'}>
                            <IconButton size="small" color="primary" aria-label="View Details">
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {status === 'active' && (
                            <Tooltip title={t('revoke_session') || 'لغو نشست'}>
                              <IconButton size="small" color="warning" aria-label="Revoke Session">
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
              return `${from}–${to} ${t('of') || 'of'} ${count !== -1 ? count : `${to}+`}`;
            }}
          />
        </Paper>
      </Box>
    </Container>
  );
};

export default AdminLoginLogs;