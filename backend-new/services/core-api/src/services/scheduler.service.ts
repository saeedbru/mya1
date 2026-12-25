import { CronJob } from 'cron';
import { getDatabase } from '@shared/database/connection';
import { formatEmailDate, formatEmailDateTime } from '@shared/services/email-template.service';
import { sendEmail } from '../services/email.service';
import inboxService, { getRecipientLocale } from '@shared/services/inbox.service';
import { i18nService } from '@shared/i18n/i18n.service';

export type ScheduledJobName = 
  | 'daily-deadline-reminders'
  | 'weekly-activity-report'
  | 'overdue-task-notifications';

interface ScheduledJob {
  name: ScheduledJobName;
  cronExpression: string;
  handler: () => Promise<void>;
}

const jobs: ScheduledJob[] = [
  {
    name: 'daily-deadline-reminders',
    cronExpression: '0 8 * * *', // Every day at 08:00
    handler: sendDailyDeadlineReminders,
  },
  {
    name: 'weekly-activity-report',
    cronExpression: '0 9 * * 1', // Every Monday at 09:00
    handler: sendWeeklyActivityReports,
  },
  {
    name: 'overdue-task-notifications',
    cronExpression: '0 10 * * *', // Every day at 10:00
    handler: sendOverdueTaskNotifications,
  },
];

let cronJobs: CronJob[] = [];

export function startScheduledJobs(): void {
  if (cronJobs.length > 0) {
    console.log('[Scheduler] Jobs already started');
    return;
  }

  for (const job of jobs) {
    const cronJob = new CronJob(job.cronExpression, async () => {
      console.log(`[Scheduler] Running job: ${job.name}`);
      try {
        await job.handler();
        console.log(`[Scheduler] Job completed: ${job.name}`);
      } catch (error) {
        console.error(`[Scheduler] Job failed: ${job.name}`, error);
      }
    }, null, true, 'Asia/Tehran');

    cronJobs.push(cronJob);
    console.log(`[Scheduler] Started job: ${job.name} (${job.cronExpression})`);
  }
}

export function stopScheduledJobs(): void {
  for (const job of cronJobs) {
    job.stop();
  }
  cronJobs = [];
  console.log('[Scheduler] All jobs stopped');
}

async function sendDailyDeadlineReminders(): Promise<void> {
  const db = getDatabase();
  
  // Find activities with due dates in the next 1-3 days that are not completed
  const result = await db.query(`
    SELECT 
      a.id as activity_id,
      a.title as activity_title,
      a.due_date,
      p.id as project_id,
      p.title as project_title,
      u.id as user_id,
      u.email,
      u.name,
      u.language,
      am.role
    FROM entity_assignments am
    JOIN activities a ON a.id = am.entity_id AND am.entity_type = 'activity'
    JOIN projects p ON p.id = a.project_id
    JOIN users u ON u.id = am.user_id
    WHERE a.due_date IS NOT NULL
      AND a.due_date >= CURRENT_DATE
      AND a.due_date <= CURRENT_DATE + INTERVAL '3 days'
      AND a.status != 'completed'
      AND am.status != 'rejected'
      AND u.email IS NOT NULL
      AND u.deleted_at IS NULL
    ORDER BY a.due_date ASC
  `);

  const now = new Date();
  const groupedByUser = new Map<string, typeof result.rows>();

  for (const row of result.rows) {
    const key = row.user_id;
    if (!groupedByUser.has(key)) groupedByUser.set(key, []);
    groupedByUser.get(key)!.push(row);
  }

  for (const [userId, activities] of groupedByUser) {
    const user = activities[0];
    const locale = await getRecipientLocale(userId, user.language === 'en' ? 'en' : 'fa');
    const isFa = locale === 'fa';

    const items = activities.map(a => {
      const dueDate = formatEmailDate(a.due_date, locale);
      const daysLeft = Math.ceil((new Date(a.due_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return isFa
        ? `<li><strong>${a.activity_title}</strong> (پروژه: ${a.project_title}) — مهلت: ${dueDate} (${daysLeft} روز باقی‌مانده)</li>`
        : `<li><strong>${a.activity_title}</strong> (Project: ${a.project_title}) — Due: ${dueDate} (${daysLeft} days left)</li>`;
    }).join('');

    const subject = isFa ? 'یادآوری مهلت‌های نزدیک' : 'Upcoming Deadline Reminders';
    const html = isFa
      ? `<p>سلام ${user.name || ''}،</p>
         <p>شما فعالیت‌های زیر با مهلت نزدیک دارید:</p>
         <ul>${items}</ul>
         <p>لطفاً برای مدیریت وظیفه‌ها به پلتفرم مراجعه کنید.</p>`
      : `<p>Hi ${user.name || ''},</p>
         <p>You have the following activities with upcoming deadlines:</p>
         <ul>${items}</ul>
         <p>Please visit the platform to manage your tasks.</p>`;

    await sendEmail(user.email, subject, html, locale);
    
    // Also create inbox notification
    await inboxService.sendInboxNotification(
      userId,
      'notification',
      subject,
      isFa ? `شما ${activities.length} فعالیت با مهلت نزدیک دارید` : `You have ${activities.length} activities with upcoming deadlines`,
      isFa ? `شما ${activities.length} فعالیت با مهلت نزدیک دارید` : `You have ${activities.length} activities with upcoming deadlines`,
      undefined,
      undefined,
      'system',
      { key: 'deadline_reminder_daily', params: { count: activities.length } }
    );
  }
}

async function sendWeeklyActivityReports(): Promise<void> {
  const db = getDatabase();

  // Get users with active assignments
  const result = await db.query(`
    SELECT DISTINCT
      u.id as user_id,
      u.email,
      u.name,
      u.language
    FROM users u
    JOIN entity_assignments am ON am.user_id = u.id AND am.entity_type = 'activity'
    JOIN activities a ON a.id = am.entity_id
    WHERE am.status != 'rejected'
      AND a.status IN ('active', 'in_progress')
      AND u.email IS NOT NULL
      AND u.deleted_at IS NULL
  `);

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  for (const user of result.rows) {
    const locale = await getRecipientLocale(user.user_id, user.language === 'en' ? 'en' : 'fa');
    const isFa = locale === 'fa';

    // Get user's activities updated in the last week
    const activitiesResult = await db.query(`
      SELECT 
        a.id, a.title, a.status, a.due_date, a.updated_at,
        p.title as project_title
      FROM activities a
      JOIN projects p ON p.id = a.project_id
      JOIN entity_assignments am ON am.entity_id = a.id AND am.entity_type = 'activity'
      WHERE am.user_id = $1
        AND am.status != 'rejected'
        AND a.updated_at >= $2
      ORDER BY a.updated_at DESC
      LIMIT 20
    `, [user.user_id, oneWeekAgo]);

    const completedResult = await db.query(`
      SELECT COUNT(*) as count
      FROM activities a
      JOIN entity_assignments am ON am.entity_id = a.id AND am.entity_type = 'activity'
      WHERE am.user_id = $1
        AND am.status != 'rejected'
        AND a.status = 'completed'
        AND a.actual_finish_date >= $2
    `, [user.user_id, oneWeekAgo]);

    const completedCount = parseInt(completedResult.rows[0]?.count || '0', 10);

    if (activitiesResult.rows.length === 0 && completedCount === 0) continue;

    const items = activitiesResult.rows.map(a => {
      const updatedAt = formatEmailDateTime(a.updated_at, locale);
      const dueDate = a.due_date ? formatEmailDate(a.due_date, locale) : (isFa ? 'تعیین نشده' : 'Not set');
      const statusLabel = i18nService.t(a.status, locale);
      return isFa
        ? `<li><strong>${a.title}</strong> (${a.project_title}) — وضعیت: ${statusLabel} — مهلت: ${dueDate} — بروزرسانی: ${updatedAt}</li>`
        : `<li><strong>${a.title}</strong> (${a.project_title}) — Status: ${statusLabel} — Due: ${dueDate} — Updated: ${updatedAt}</li>`;
    }).join('');

    const subject = isFa ? 'گزارش هفتگی فعالیت‌ها' : 'Weekly Activity Report';
    const html = isFa
      ? `<p>سلام ${user.name || ''}،</p>
         <p>خلاصه فعالیت‌های شما در هفته گذشته:</p>
         <p><strong>وظیفه‌های تکمیل‌شده:</strong> ${completedCount}</p>
         <p><strong>فعالیت‌های به‌روزرسانی‌شده:</strong></p>
         <ul>${items || (isFa ? '<li>بدون تغییر</li>' : '<li>No changes</li>')}</ul>
         <p>برای جزئیات بیشتر به پلتفرم مراجعه کنید.</p>`
      : `<p>Hi ${user.name || ''},</p>
         <p>Summary of your activities in the past week:</p>
         <p><strong>Completed tasks:</strong> ${completedCount}</p>
         <p><strong>Updated activities:</strong></p>
         <ul>${items || (isFa ? '<li>بدون تغییر</li>' : '<li>No changes</li>')}</ul>
         <p>Visit the platform for more details.</p>`;

    await sendEmail(user.email, subject, html, locale);

    await inboxService.sendInboxNotification(
      user.user_id,
      'notification',
      subject,
      isFa ? `گزارش هفتگی: ${completedCount} وظیفه تکمیل، ${activitiesResult.rows.length} فعالیت به‌روزرسانی` : `Weekly report: ${completedCount} completed, ${activitiesResult.rows.length} updated`,
      isFa ? `گزارش هفتگی: ${completedCount} وظیفه تکمیل، ${activitiesResult.rows.length} فعالیت به‌روزرسانی` : `Weekly report: ${completedCount} completed, ${activitiesResult.rows.length} updated`,
      undefined,
      undefined,
      'system',
      { key: 'weekly_activity_report', params: { completed: completedCount, updated: activitiesResult.rows.length } }
    );
  }
}

async function sendOverdueTaskNotifications(): Promise<void> {
  const db = getDatabase();

  const result = await db.query(`
    SELECT 
      a.id as activity_id,
      a.title as activity_title,
      a.due_date,
      p.id as project_id,
      p.title as project_title,
      u.id as user_id,
      u.email,
      u.name,
      u.language,
      am.role
    FROM entity_assignments am
    JOIN activities a ON a.id = am.entity_id AND am.entity_type = 'activity'
    JOIN projects p ON p.id = a.project_id
    JOIN users u ON u.id = am.user_id
    WHERE a.due_date IS NOT NULL
      AND a.due_date < CURRENT_DATE
      AND a.status != 'completed'
      AND am.status != 'rejected'
      AND u.email IS NOT NULL
      AND u.deleted_at IS NULL
    ORDER BY a.due_date ASC
  `);

  const groupedByUser = new Map<string, typeof result.rows>();

  for (const row of result.rows) {
    const key = row.user_id;
    if (!groupedByUser.has(key)) groupedByUser.set(key, []);
    groupedByUser.get(key)!.push(row);
  }

  for (const [userId, activities] of groupedByUser) {
    const user = activities[0];
    const locale = await getRecipientLocale(userId, user.language === 'en' ? 'en' : 'fa');
    const isFa = locale === 'fa';

    const items = activities.map(a => {
      const dueDate = formatEmailDate(a.due_date, locale);
      const daysOverdue = Math.ceil((new Date().getTime() - new Date(a.due_date).getTime()) / (1000 * 60 * 60 * 24));
      return isFa
        ? `<li><strong>${a.activity_title}</strong> (پروژه: ${a.project_title}) — مهلت گذشته: ${dueDate} (${daysOverdue} روز تاخیر)</li>`
        : `<li><strong>${a.activity_title}</strong> (Project: ${a.project_title}) — Overdue: ${dueDate} (${daysOverdue} days late)</li>`;
    }).join('');

    const subject = isFa ? 'وظیفه‌های معوقه' : 'Overdue Tasks';
    const html = isFa
      ? `<p>سلام ${user.name || ''}،</p>
         <p>شما وظیفه‌های زیر معوقه هستند و نیاز به اقدام فوری دارند:</p>
         <ul>${items}</ul>
         <p>لطفاً وضعیت آن‌ها را به‌روزرسانی کنید.</p>`
      : `<p>Hi ${user.name || ''},</p>
         <p>The following tasks are overdue and require immediate attention:</p>
         <ul>${items}</ul>
         <p>Please update their status.</p>`;

    await sendEmail(user.email, subject, html, locale);

    await inboxService.sendInboxNotification(
      userId,
      'notification',
      subject,
      isFa ? `شما ${activities.length} وظیفه معوقه دارید` : `You have ${activities.length} overdue tasks`,
      isFa ? `شما ${activities.length} وظیفه معوقه دارید` : `You have ${activities.length} overdue tasks`,
      undefined,
      undefined,
      'system',
      { key: 'overdue_task_notification', params: { count: activities.length } }
    );
  }
}

export async function runJobManually(name: ScheduledJobName): Promise<void> {
  const job = jobs.find(j => j.name === name);
  if (!job) throw new Error(`Job not found: ${name}`);
  console.log(`[Scheduler] Manual run: ${name}`);
  await job.handler();
}