import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, Typography, List, ListItem, Box, Chip, Avatar, Button, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import {
  TaskAltRounded as ActivityIcon,
  WorkspacesRounded as ProjectIcon,
  Flag as MilestoneIcon,
  CheckCircle as TaskIcon,
  AccessTime as TimeIcon,
  CalendarMonth as CalendarIcon,
  KeyboardArrowLeft,
  KeyboardArrowRight,
} from '@mui/icons-material';

import { UpcomingDeadline } from '../types/home.types';
import { toDisplayDate, getJalaliParts, jalaliMonthDays, toPersianDigits, MONTH_NAMES_FA } from '@/utils/date';
import EmptyState from '@/components/common/EmptyState';

interface UpcomingDeadlinesProps {
  deadlines: UpcomingDeadline[];
  onNavigate: (route: string) => void;
  isGuest?: boolean;
}

const UpcomingDeadlines: React.FC<UpcomingDeadlinesProps> = ({ deadlines, onNavigate, isGuest }) => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');
  const [visibleCount, setVisibleCount] = React.useState(5);
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const [calendarDate, setCalendarDate] = React.useState(new Date());
  const displayJalali = getJalaliParts(calendarDate);

  const shiftCalendarMonth = (delta: number) => {
    setCalendarDate((prev) => {
      if (isFa) {
        const { jy, jm, jd } = getJalaliParts(prev);
        const firstOfMonth = new Date(prev);
        firstOfMonth.setDate(prev.getDate() - (jd - 1));
        const prevJy = jm === 1 ? jy - 1 : jy;
        const prevJm = jm === 1 ? 12 : jm - 1;
        const daysToMove = delta > 0 ? jalaliMonthDays(jy, jm) : -jalaliMonthDays(prevJy, prevJm);
        firstOfMonth.setDate(firstOfMonth.getDate() + daysToMove);
        return firstOfMonth;
      }
      const d = new Date(prev);
      d.setMonth(d.getMonth() + delta);
      return d;
    });
  };

  const getCalendarWeeks = () => {
    if (isFa) {
      const { jy, jm, jd } = displayJalali;
      const firstOfMonth = new Date(calendarDate);
      firstOfMonth.setDate(calendarDate.getDate() - (jd - 1));
      const startOffset = (firstOfMonth.getDay() + 1) % 7;
      const start = new Date(firstOfMonth);
      start.setDate(firstOfMonth.getDate() - startOffset);
      const cellCount = Math.ceil((startOffset + jalaliMonthDays(jy, jm)) / 7) * 7;
      const weeks = [];
      let currentWeek = [];
      for (let i = 0; i < cellCount; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        currentWeek.push(d);
        if (currentWeek.length === 7) {
          weeks.push(currentWeek);
          currentWeek = [];
        }
      }
      return weeks;
    }
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay();
    const weeks = [];
    let currentWeek = [];
    for (let i = 0; i < startOffset; i++) {
      const d = new Date(year, month, -startOffset + i + 1);
      currentWeek.push(d);
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      currentWeek.push(new Date(year, month, d));
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      let nextDay = 1;
      while (currentWeek.length < 7) {
        currentWeek.push(new Date(year, month + 1, nextDay++));
      }
      weeks.push(currentWeek);
    }
    return weeks;
  };
  const getIcon = (type: string) => {
    switch (type) {
      case 'activity': return <ActivityIcon />;
      case 'project': return <ProjectIcon />;
      case 'milestone': return <MilestoneIcon />;
      case 'task': return <TaskIcon />;
      default: return <ActivityIcon />;
    }
  };

  const isOverdue = (dueDate: string) => {
    return new Date(dueDate) < new Date();
  };

  const safeDeadline = (deadline: UpcomingDeadline) => ({
    ...deadline,
    title: deadline.title || t('activities_untitled'),
    description: deadline.description || '',
    priority: deadline.priority || 'medium',
    dueDate: deadline.dueDate || new Date().toISOString(),
    type: deadline.type || 'activity',
    status: deadline.status || 'pending',
  });

  const getNavigationRoute = (item: ReturnType<typeof safeDeadline>) => {
    if (item.type === 'task' && item.activityId) {
      return `/activities/${item.activityId}`;
    }
    if (item.type === 'milestone') {
      if (item.activityId) {
        return `/activities/${item.activityId}`;
      }
      if (item.projectId) {
        return `/projects/${item.projectId}`;
      }
    }
    if (item.type === 'project' && item.projectId) {
      return `/projects/${item.projectId}`;
    }
    if (item.type === 'activity' && item.activityId) {
      return `/activities/${item.activityId}`;
    }
    return `/activities/${item.id}`;
  };

  const safeDeadlines = deadlines || [];

  if (safeDeadlines.length === 0) {
    if (isGuest) {
      return (
        <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
          <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CalendarIcon sx={{ fontSize: 24, color: 'primary.main' }} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                  {t('home_upcoming_deadlines')}
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setCalendarOpen(true)}
                sx={{ color: 'primary.main', borderColor: 'primary.main' }}
              >
                {t('calendar_view') || 'Calendar View'}
              </Button>
            </Box>
            <EmptyState
              icon={<TimeIcon sx={{ fontSize: 48 }} />}
              title={t('home_no_upcoming_deadlines')}
              description={t('home_guest_deadlines_description')}
            />
          </CardContent>
        </Card>
      );
    }

    return (
      <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <CalendarIcon sx={{ fontSize: 24, color: 'primary.main' }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {t('home_upcoming_deadlines')}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCalendarOpen(true)}
              sx={{ color: 'primary.main', borderColor: 'primary.main' }}
            >
              {t('calendar_view') || 'Calendar View'}
            </Button>
          </Box>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <TimeIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
              {t('home_no_upcoming_deadlines')}
            </Typography>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <CalendarIcon sx={{ fontSize: 24, color: 'primary.main' }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {t('home_upcoming_deadlines')}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCalendarOpen(true)}
              sx={{ color: 'primary.main', borderColor: 'primary.main' }}
            >
              {t('calendar_view') || 'Calendar View'}
            </Button>
          </Box>
          <List sx={{ p: 0, flex: 1, minHeight: 0, overflow: 'auto' }}>
            {safeDeadlines.slice(0, visibleCount).map((deadline) => {
              const item = safeDeadline(deadline);
              const overdue = isOverdue(item.dueDate);
              return (
                <ListItem
                  key={item.id}
                  sx={{
                    mb: 1.5,
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: overdue ? 'error.light' : 'primary.light',
                    bgcolor: overdue ? 'error.lighter' : 'background.paper',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: 'primary.main',
                      bgcolor: 'action.hover',
                    },
                  }}
                  onClick={() => onNavigate(getNavigationRoute(item))}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%' }}>
                    <Avatar
                      sx={{
                        width: 36,
                        height: 36,
                        bgcolor: 'primary.light',
                        color: 'primary.dark',
                        flexShrink: 0,
                      }}
                    >
                      {getIcon(item.type)}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          mb: 0.5,
                        }}
                      >
                        {item.title}
                      </Typography>
                      {item.type === 'task' && item.activityTitle && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {item.activityTitle}
                        </Typography>
                      )}
                      {item.type === 'milestone' && item.activityId && item.activityTitle && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {item.activityTitle}
                        </Typography>
                      )}
                      {item.projectName && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {item.projectName}
                        </Typography>
                      )}
                      {item.startDate && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {t('home_start_date') || 'Start'}: {toDisplayDate(item.startDate)}
                        </Typography>
                      )}
                      {(item.type === 'project' || item.type === 'activity') && item.plannedStartDate && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {t('home_planned_start') || 'Planned Start'}: {toDisplayDate(item.plannedStartDate)}
                        </Typography>
                      )}
                      {(item.type === 'project' || item.type === 'activity') && item.actualStartDate && item.actualStartDate !== item.plannedStartDate && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {t('home_actual_start') || 'Actual Start'}: {toDisplayDate(item.actualStartDate)}
                        </Typography>
                      )}
                      {(item.type === 'project' || item.type === 'activity') && item.plannedFinishDate && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {t('home_planned_finish') || 'Planned Finish'}: {toDisplayDate(item.plannedFinishDate)}
                        </Typography>
                      )}
                      {(item.type === 'project' || item.type === 'activity') && item.actualFinishDate && item.actualFinishDate !== item.plannedFinishDate && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            mb: 0.5,
                          }}
                        >
                          {t('home_actual_finish') || 'Actual Finish'}: {toDisplayDate(item.actualFinishDate)}
                        </Typography>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        {overdue && (
                          <Chip
                            label={t('home_overdue')}
                            size="small"
                            color="error"
                            sx={{ height: 20, fontSize: '0.7rem', fontWeight: 500 }}
                          />
                        )}
                        <Chip
                          label={
                            item.status === 'completed' ? t('home_completed') :
                            item.status === 'blocked' ? t('home_blocked') :
                            item.status === 'in_progress' ? t('home_in_progress') : t('home_pending')
                          }
                          size="small"
                          color={
                            item.status === 'completed' ? 'success' :
                            item.status === 'blocked' ? 'warning' :
                            item.status === 'in_progress' ? 'success' : 'info'
                          }
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.7rem', fontWeight: 500 }}
                        />
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <TimeIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
                          <Typography variant="caption" color="text.secondary">
                            {t('home_end_date') || 'End'}: {toDisplayDate(item.dueDate)}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                </ListItem>
              );
            })}
          </List>
          {(visibleCount < safeDeadlines.length || visibleCount > 5) && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2, flexShrink: 0 }}>
              {visibleCount < safeDeadlines.length ? (
                <Button
                  variant="outlined"
                  onClick={() => setVisibleCount((prev) => prev + 5)}
                  sx={{ borderRadius: 2 }}
                >
                  {t('showMore')}
                </Button>
              ) : (
                <Button
                  variant="text"
                  onClick={() => setVisibleCount(5)}
                  sx={{ borderRadius: 2 }}
                >
                  {t('showLess')}
                </Button>
              )}
            </Box>
          )}
        </CardContent>
      </Card>

      <Dialog open={calendarOpen} onClose={() => setCalendarOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'space-between', width: '100%' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarIcon />
            <Typography variant="h6">{t('calendar_view') || 'Calendar View'}</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button size="small" variant="outlined" onClick={() => shiftCalendarMonth(-1)}>
              <KeyboardArrowLeft />
            </Button>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, minWidth: 120, textAlign: 'center' }}>
              {isFa
                ? `${MONTH_NAMES_FA[displayJalali.jm - 1]} ${toPersianDigits(displayJalali.jy)}`
                : calendarDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </Typography>
            <Button size="small" variant="outlined" onClick={() => shiftCalendarMonth(1)}>
              <KeyboardArrowRight />
            </Button>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3, maxHeight: 600, overflowY: 'auto' }}>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">
              {t('calendar_instruction') || 'Click on a deadline to navigate to its page'}
            </Typography>
          </Box>
          <Box sx={{ width: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              {(isFa ? ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).map((day, i) => (
                <Box key={i} sx={{ width: '14.28%', textAlign: 'center', fontWeight: 600, color: 'text.secondary', fontSize: '0.85rem' }}>
                  {day}
                </Box>
              ))}
            </Box>
            {getCalendarWeeks().map((week, weekIdx) => (
              <Box key={weekIdx} sx={{ display: 'flex', justifyContent: 'center', mb: 1 }}>
                {week.map((day) => {
                  const cellJalali = isFa ? getJalaliParts(day) : null;
                  const isCurrentMonth = cellJalali
                    ? cellJalali.jy === displayJalali.jy && cellJalali.jm === displayJalali.jm
                    : day.getMonth() === calendarDate.getMonth();
                  const dayDeadlines = safeDeadlines.filter(d => {
                    const due = new Date(d.dueDate);
                    return due.getDate() === day.getDate() && due.getMonth() === day.getMonth() && due.getFullYear() === day.getFullYear();
                  });
                  return (
                    <Box key={day.getTime()} sx={{ width: '14.28%', p: 0.5, position: 'relative' }}>
                      <Box sx={{
                        border: isCurrentMonth ? '1px solid' : 'none',
                        borderColor: 'divider',
                        borderRadius: 1,
                        p: 1,
                        textAlign: 'center',
                        cursor: 'pointer',
                        bgcolor: isCurrentMonth ? 'background.paper' : 'action.disabled',
                        color: isCurrentMonth ? 'text.primary' : 'text.disabled',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                      onClick={() => onNavigate('/calendar')}
                      >
                        <Box sx={{ mb: 0.5 }}>
                          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.8rem' }}>
                            {cellJalali ? toPersianDigits(cellJalali.jd) : day.getDate()}
                          </Typography>
                        </Box>
                        {dayDeadlines.length > 0 && (
                          <Box sx={{ mt: 0.5 }}>
                            {dayDeadlines.slice(0, 3).map((item) => {
                              const typeColor = item.type === 'task' ? 'success' : item.type === 'milestone' ? 'warning' : item.type === 'project' ? 'primary' : 'info';
                              return (
                                <Box key={item.id} sx={{ mt: 0.25 }} onClick={(e) => { e.stopPropagation(); onNavigate(getNavigationRoute(item)); setCalendarOpen(false); }}>
                                  <Chip
                                    label={item.title.length > 12 ? item.title.substring(0, 12) + '...' : item.title}
                                    size="small"
                                    color={typeColor}
                                    variant="outlined"
                                    sx={{ fontSize: '0.65rem', height: 16, padding: '0 4px', cursor: 'pointer', display: 'block', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                  />
                                </Box>
                              );
                            })}
                            {dayDeadlines.length > 3 && (
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.65rem', mt: 0.25 }}>
                                +{isFa ? toPersianDigits(dayDeadlines.length - 3) : dayDeadlines.length - 3} more
                              </Typography>
                            )}
                          </Box>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'flex-end', p: 2 }}>
          <Button variant="outlined" onClick={() => setCalendarOpen(false)}>
            {t('close') || 'Close'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default UpcomingDeadlines;
