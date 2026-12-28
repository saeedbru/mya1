import React, { useState, useEffect } from 'react';
import { useTheme, useMediaQuery } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import adminService, { GuestSession, GuestSessionsResponse } from '../services/admin.service';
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
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  Public as GlobeIcon,
  DesktopWindows as DesktopIcon,
  Smartphone as MobileIcon,
  Tablet as TabletIcon,
} from '@mui/icons-material';
import { formatDateTime } from '../../../utils/date';
import DateInputL10n from '../../../components/common/DateInputL10n';
import { useUserStore } from '../../../features/users/store/user.store';

interface Order {
  key: string;
  direction: 'asc' | 'desc';
}

const AdminGuestSessions: React.FC = () => {
  const { t } = useTranslation();
  const tl = (key: string, fallback: string) => {
    const val = t(key);
    return val === key ? fallback : val;
  };
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { settings } = useUserStore();
  const [sessions, setSessions] = useState<GuestSession[]>([]);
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
  const [order, setOrder] = useState<Order>({ key: 'first_visit', direction: 'desc' });
  const [selectedSession, setSelectedSession] = useState<GuestSession | null>(null);

  const statusOptions = [
    { value: '', label: t('all_statuses') || 'همه وضعیت‌ها' },
    { value: 'active', label: t('admin_guest_sessions_status_active') || 'فعال' },
    { value: 'expired', label: t('admin_guest_sessions_status_expired') || 'منقضی شده' },
  ];

  const getDeviceInfo = (userAgent?: string) => {
    if (!userAgent) return t('unknown') || 'ناشناس';
    if (userAgent.includes('Mobile')) return t('device_mobile') || 'موبایل';
    if (userAgent.includes('Tablet')) return t('device_tablet') || 'تاش';
    return t('device_desktop') || 'دسکتاپ';
  };

  const getDeviceIcon = (userAgent?: string) => {
    if (userAgent?.includes('Tablet')) return <TabletIcon fontSize="small" />;
    if (userAgent?.includes('Mobile')) return <MobileIcon fontSize="small" />;
    return <DesktopIcon fontSize="small" />;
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

  const getStatusColor = (status?: string) => {
    if (!status) return 'default';
    switch (status.toLowerCase()) {
      case 'active':
        return 'success';
      case 'expired':
        return 'warning';
      case 'converted':
        return 'info';
      default:
        return 'default';
    }
  };

  const loadSessions = async () => {
    setLoading(true);
    setError('');
    try {
      const response: GuestSessionsResponse = await adminService.getGuestSessions({
        page: page + 1,
        limit: rowsPerPage,
        search: searchQuery || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sortBy: order.key,
        sortOrder: order.direction,
      });
      setSessions(response.data);
      setTotalCount(response.pagination.total);
    } catch (err: any) {
      setError(err.message || t('admin_guest_sessions_failed_load') || 'بارگذاری نشست‌های مهمان ناموفق بود');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadSessions defined above, reads all filter state
  }, [page, rowsPerPage, order]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setPage(0);
      loadSessions();
    }, 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadSessions defined above, reads all filter state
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
    loadSessions();
  };

  const handleViewDetails = (session: GuestSession) => {
    setSelectedSession(session);
  };

  const handleCloseDetails = () => {
    setSelectedSession(null);
  };

  const handleViewSession = (session: GuestSession) => {
    const rawPath = session.current_page || session.landing_page || '/';
    const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    window.open(path, '_blank', 'noopener,noreferrer');
  };

  const handleExport = async () => {
    try {
      setSuccess(t('admin_guest_sessions_export_implemented') || 'صنعت صادر‌سازی در حال پیاده‌سازی است');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(t('admin_guest_sessions_failed_export') || 'صادرسازی ناموفق بود');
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
            {t('admin_guest_sessions_title') || 'نشست‌های مهمان'}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {t('admin_guest_sessions_subtitle') || 'نظارت بر بازدیدها و نشست‌های کاربران ناشناس/مهمان'}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ mb: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }} elevation={0} variant="outlined">
          <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={t('admin_guest_sessions_search_placeholder') || 'جستجو بر اساس IP، شناسه نشست، صفحه...'}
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
              <Select value={statusFilter} onChange={handleStatusChange}               label={tl('admin_guest_sessions_status', 'وضعیت')} displayEmpty>
                {statusOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {tl(`admin_guest_sessions_status_${option.value}`, option.label)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <DateInputL10n
              label={t('admin_guest_sessions_start_date') || 'تاریخ شروع'}
              value={startDate}
              onChange={handleStartDateChange}
              sx={{ minWidth: { xs: '100%', sm: 170 } }}
            />
            <DateInputL10n
              label={t('admin_guest_sessions_end_date') || 'تاریخ پایان'}
              value={endDate}
              onChange={handleEndDateChange}
              sx={{ minWidth: { xs: '100%', sm: 170 } }}
            />
            <Button variant="outlined" startIcon={<RefreshIcon fontSize="small" />} onClick={handleRefresh} disabled={loading} sx={{ ml: { xs: 0, sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
              {t('refresh') || 'بازخوانی'}
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon fontSize="small" />} onClick={handleExport} sx={{ ml: { xs: 0, sm: 1 }, width: { xs: '100%', sm: 'auto' } }}>
              {t('export') || 'صادرسازی'}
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
              ) : sessions.length === 0 ? (
                <Box sx={{ py: 5, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('admin_guest_sessions_no_sessions') || 'هیچ نشست مهمان یافت نشد'}
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {sessions.map((session) => (
                    <Paper key={session.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main' }}>
                          <GlobeIcon fontSize="small" />
                        </Avatar>
                        <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                          <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-all' }}>
                            {session.session_id?.length > 20 ? `${session.session_id.substring(0, 20)}...` : session.session_id || '—'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {session.device_fingerprint ? (session.device_fingerprint.length > 16 ? `${session.device_fingerprint.substring(0, 16)}...` : session.device_fingerprint) : '—'}
                          </Typography>
                        </Box>
                        <Chip label={tl(`admin_guest_sessions_status_${session.status}`, session.status)} color={getStatusColor(session.status)} size="small" />
                      </Box>
                      <Divider sx={{ mb: 1.5 }} />
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.75, alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_ip') || 'آدرس IP'}</Typography>
                        <Typography variant="body2">{session.ip_address || '—'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_country') || 'کشور'}</Typography>
                        <Typography variant="body2">{session.country_code ? [session.city, session.country_code].filter(Boolean).join(', ') : '—'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_device') || 'دستگاه'}</Typography>
                        <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {getDeviceIcon(session.user_agent)}
                          {getDeviceInfo(session.user_agent)}
                        </Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_browser') || 'مرورگر'}</Typography>
                        <Typography variant="body2">{getBrowserInfo(session.user_agent)}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_page_views') || 'مشاهده صفحات'}</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                          <Typography variant="body2" fontWeight={500}>{session.page_views}</Typography>
                          {session.is_bounce && (
                            <Chip label={t('admin_guest_sessions_bounce') || 'پرش'} size="small" color="warning" variant="outlined" />
                          )}
                        </Box>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_first_visit') || 'اولین بازدید'}</Typography>
                        <Typography variant="body2">{session.first_visit ? formatDateTime(session.first_visit, settings?.dateFormat) : '—'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_last_activity') || 'آخرین فعالیت'}</Typography>
                        <Typography variant="body2">{session.last_activity ? formatDateTime(session.last_activity, settings?.dateFormat) : '—'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_guest_sessions_landing_page') || 'صفحه ورود'}</Typography>
                        <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{session.landing_page || '/'}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mt: 1 }}>
                        <Tooltip title={t('view_details') || 'مشاهده جزئیات'}>
                          <IconButton size="small" color="primary" aria-label="View Details" onClick={() => handleViewDetails(session)}>
                            <VisibilityRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {session.status === 'active' && (
                          <Tooltip title={t('view_session') || 'مشاهده نشست'}>
                            <IconButton size="small" color="secondary" aria-label="View Session" onClick={() => handleViewSession(session)}>
                              <GlobeIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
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
                    <TableSortLabel
                      active={order.key === 'session_id'}
                      direction={order.key === 'session_id' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('session_id')}
                    >
                      {t('admin_guest_sessions_session_id') || 'شناسه نشست'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'ip_address'}
                      direction={order.key === 'ip_address' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('ip_address')}
                    >
                      {t('admin_guest_sessions_ip') || 'آدرس IP'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'country_code'}
                      direction={order.key === 'country_code' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('country_code')}
                    >
                      {t('admin_guest_sessions_country') || 'کشور'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'device'}
                      direction={order.key === 'device' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('device')}
                    >
                      {t('admin_guest_sessions_device') || 'دستگاه'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'browser'}
                      direction={order.key === 'browser' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('browser')}
                    >
                      {t('admin_guest_sessions_browser') || 'مرورگر'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'page_views'}
                      direction={order.key === 'page_views' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('page_views')}
                    >
                      {t('admin_guest_sessions_page_views') || 'مشاهده صفحات'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'status'}
                      direction={order.key === 'status' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('status')}
                    >
                      {tl('admin_guest_sessions_status', 'Status')}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'first_visit'}
                      direction={order.key === 'first_visit' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('first_visit')}
                    >
                      {t('admin_guest_sessions_first_visit') || 'اولین بازدید'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'last_activity'}
                      direction={order.key === 'last_activity' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('last_activity')}
                    >
                      {t('admin_guest_sessions_last_activity') || 'آخرین فعالیت'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel
                      active={order.key === 'landing_page'}
                      direction={order.key === 'landing_page' ? order.direction : 'asc'}
                      onClick={() => handleRequestSort('landing_page')}
                    >
                      {t('admin_guest_sessions_landing_page') || 'صفحه ورود'}
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {t('admin_guest_sessions_actions') || 'عملیات'}
                  </TableCell>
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
                ) : sessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} align="center">
                      <Box sx={{ py: { xs: 4, sm: 6 } }}>
                        <Typography variant="body2" color="text.secondary">
                          {t('admin_guest_sessions_no_sessions') || 'هیچ نشست مهمان یافت نشد'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  sessions.map((session) => {
                    return (
                      <TableRow key={session.id} hover>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar sx={{ width: { xs: 32, sm: 36 }, height: { xs: 32, sm: 36 }, bgcolor: 'secondary.main' }}>
                              <GlobeIcon fontSize="small" />
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" fontWeight={500} sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {session.session_id?.length > 20 ? `${session.session_id.substring(0, 20)}...` : session.session_id || '—'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                {session.device_fingerprint ? (session.device_fingerprint.length > 16 ? `${session.device_fingerprint.substring(0, 16)}...` : session.device_fingerprint) : '—'}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {session.ip_address || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {session.country_code ? (
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <span>{session.country_code}</span>
                                {session.city && <Typography component="span" variant="body2" color="text.secondary">({session.city})</Typography>}
                              </Box>
                            ) : (
                              '—'
                            )}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              {getDeviceIcon(session.user_agent)}
                              <span>{getDeviceInfo(session.user_agent)}</span>
                            </Box>
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {getBrowserInfo(session.user_agent)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={500}>
                            {session.page_views}
                          </Typography>
                          {session.is_bounce && (
                             <Chip label={t('admin_guest_sessions_bounce') || 'پرش'} size="small" color="warning" variant="outlined" sx={{ mt: 0.5 }} />
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip label={tl(`admin_guest_sessions_status_${session.status}`, session.status)} color={getStatusColor(session.status)} size="small" />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {session.first_visit ? formatDateTime(session.first_visit, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {session.last_activity ? formatDateTime(session.last_activity, settings?.dateFormat) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {session.landing_page || '/'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Tooltip title={t('view_details') || 'مشاهده جزئیات'}>
                            <IconButton size="small" color="primary" aria-label="View Details" onClick={() => handleViewDetails(session)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {session.status === 'active' && (
                             <Tooltip title={t('view_session') || 'مشاهده نشست'}>
                              <IconButton size="small" color="secondary" aria-label="View Session" onClick={() => handleViewSession(session)}>
                                <GlobeIcon fontSize="small" />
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

        <Dialog open={Boolean(selectedSession)} onClose={handleCloseDetails} fullWidth maxWidth="sm">
          <DialogTitle>{t('view_details') || 'View Details'}</DialogTitle>
          <DialogContent dividers>
            {selectedSession && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' }, rowGap: 1.5, columnGap: 2 }}>
                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_session_id') || 'Session ID'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{selectedSession.session_id || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_ip') || 'IP'}</Typography>
                <Typography variant="body2">{selectedSession.ip_address || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_device') || 'Device'}</Typography>
                <Typography variant="body2">{getDeviceInfo(selectedSession.user_agent)}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_browser') || 'Browser'}</Typography>
                <Typography variant="body2">{getBrowserInfo(selectedSession.user_agent)}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_status') || 'Status'}</Typography>
                <Box>
                  <Chip label={tl(`admin_guest_sessions_status_${selectedSession.status}`, selectedSession.status)} color={getStatusColor(selectedSession.status)} size="small" />
                </Box>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_page_views') || 'Page Views'}</Typography>
                <Typography variant="body2">{selectedSession.page_views}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_first_visit') || 'First Visit'}</Typography>
                <Typography variant="body2">{selectedSession.first_visit ? formatDateTime(selectedSession.first_visit, settings?.dateFormat) : '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_last_activity') || 'Last Activity'}</Typography>
                <Typography variant="body2">{selectedSession.last_activity ? formatDateTime(selectedSession.last_activity, settings?.dateFormat) : '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_landing_page') || 'Landing Page'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedSession.landing_page || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_current_page') || 'Current Page'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedSession.current_page || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_referrer') || 'Referrer'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedSession.referrer || '-'}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_guest_sessions_country') || 'Country'}</Typography>
                <Typography variant="body2">{[selectedSession.city, selectedSession.country_code].filter(Boolean).join(', ') || '-'}</Typography>

                <Divider sx={{ gridColumn: '1 / -1' }} />

                <Typography variant="body2" color="text.secondary">ID</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{selectedSession.id}</Typography>

                <Typography variant="body2" color="text.secondary">{t('admin_login_logs_user_agent') || 'User agent'}</Typography>
                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{selectedSession.user_agent || '-'}</Typography>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDetails}>{t('close') || 'Close'}</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default AdminGuestSessions;
