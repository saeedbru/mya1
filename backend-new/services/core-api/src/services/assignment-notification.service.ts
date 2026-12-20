import { getDatabase } from '@shared/database/connection';
import { i18nService, Locale } from '@shared/i18n/i18n.service';
import { getRecipientLocale, isEmailEnabledForUser, isSmsEnabledForUser } from '@shared/services/inbox.service';
import { getUserDisplayName } from '@shared/services/masking.service';
import { translateRoleLabel } from '@shared/services/inbox-template.service';
import { sendEmail } from './email.service';
import { sendSms } from '@shared/services/sms.service';

type AssignmentEntity = 'project' | 'activity' | 'resource';

interface AssignmentNotificationInput {
  entityType: AssignmentEntity;
  entityId: string;
  entityName: string;
  targetUserId: string;
  assignedByUserId: string;
  assignedByEmail?: string;
  role: string;
  locale: Locale;
}

export async function sendAssignmentNotifications({
  entityType,
  entityId,
  entityName,
  targetUserId,
  assignedByUserId,
  assignedByEmail,
  role,
  locale,
}: AssignmentNotificationInput): Promise<void> {
  if (!targetUserId || targetUserId === assignedByUserId) return;

  const db = getDatabase();
  let recipientResult;
  try {
    recipientResult = await db.query(
      'SELECT email, phone FROM users WHERE id = $1',
      [targetUserId]
    );
  } catch (error) {
    console.error(`Failed to load ${entityType} assignment recipient:`, error);
    return;
  }
  const recipient = recipientResult.rows[0];
  if (!recipient) {
    console.error(`Cannot notify assigned ${entityType} role: user ${targetUserId} was not found`);
    return;
  }

  let assignedByName = assignedByEmail || i18nService.t('system', locale);
  try {
    const assignedByResult = await db.query(
      'SELECT name, display_name, username, email FROM users WHERE id = $1',
      [assignedByUserId]
    );
    assignedByName = getUserDisplayName(assignedByResult.rows[0], assignedByName);
  } catch (error) {
    console.error(`Failed to load ${entityType} assignment actor name:`, error);
  }

  const recipientLocale = await getRecipientLocale(targetUserId, locale);
  const roleName = translateRoleLabel(role, recipientLocale);
  const assignmentKey = `notification.user_assigned_${entityType}`;
  const emailSubject = i18nService.t(assignmentKey, recipientLocale, {
    userName: assignedByName,
    [`${entityType}Name`]: entityName,
    role: roleName,
  });
  const escapedEmailBody = emailSubject.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);

  if (recipient.email && await isEmailEnabledForUser(targetUserId, entityType)) {
    try {
      const result = await sendEmail({
        to: recipient.email,
        subject: emailSubject,
        html: `<p>${escapedEmailBody}</p>`,
        text: emailSubject,
        locale: recipientLocale,
        templateKey: `${entityType}_role_assignment`,
      });
      if (!result.queued) {
        console.error(`Email delivery was not queued for ${entityType} assignment notification`);
      }
    } catch (error) {
      console.error(`Failed to send ${entityType} assignment email:`, error);
    }
  }

  if (recipient.phone && await isSmsEnabledForUser(targetUserId, entityType)) {
    const appUrl = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
    const entityPath = entityType === 'activity' ? 'activities' : `${entityType}s`;
    const smsText = i18nService.t('notification.assignment_sms', recipientLocale, {
      entityType: i18nService.t(entityType, recipientLocale),
      entityName,
      role: roleName,
      url: `${appUrl}/${entityPath}/${entityId}`,
    });

    try {
      const result = await sendSms(recipient.phone, smsText, {
        templateKey: `${entityType}_assignment_sms`,
        locale: recipientLocale,
      });
      if (!result.queued) {
        console.error(`SMS delivery attempt failed for ${entityType} assignment notification; retry handling was triggered`);
      }
    } catch (error) {
      console.error(`Failed to send ${entityType} assignment SMS:`, error);
    }
  }
}
