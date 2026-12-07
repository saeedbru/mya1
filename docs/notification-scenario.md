# سناریوی حرفه‌ای: یکپارچه‌سازی کانال‌های اعلان (همهٔ انتیتی‌ها/سرویس‌ها/حالت‌ها)

## 1. انتیتی‌ها و رویدادهای اعلان (Inbox types)
| انتیتی | Inbox type | رویداد | پیام i18n key | کانال‌های فعلی |
|---|---|---|---|---|
| Project | project / projectAssignment | تخصیص کاربر به پروژه، تغییر نقش، حذف | notification.user_assigned_project | Inbox + Email + SMS |
| Activity | activity / activityProjectLink / teamAssignment | تخصیص کاربر به فعالیت، اضافه به تیم فعالیت | notification.user_assigned_activity, notification.user_assigned_to_team | Inbox + Email + SMS |
| Resource | resource | تخصیص کاربر به منبع | notification.user_assigned_resource | Inbox + Email |
| User/Social | follow | دنبال‌کردن کاربر | notification.follow_notification | Inbox |
| Conversation | conversation / dm | اضافه به مکالمه، پیام مستقیم | notification.user_added_to_conversation | Inbox |
| Role | role_assignment | تخصیص نقش سیستمی | — | Inbox |
| Invitation | invitation | دعوت به پلتفرم/پروژه | — | Inbox + Email + SMS |
| Request | request | درخواست دسترسی/تأیید | — | Inbox |
| Notification (generic) | notification | اعلان عمومی سیستم | notification.generic_notification | Inbox |

## 2. سرویس‌ها و نقاط ارسال
- **auth-service**: ثبت‌نام/ورود (email verify code, MFA OTP, password reset, invite) → Email + SMS.
- **core-api**: project/activity/resource controllers/services → Inbox + Email (+SMS برای project).
- **notifications-service**: Inbox CRUD + admin Email/SMS send + follow/conversation notifications.
- **messaging-service**: WS events (پیام‌ها) — بدون اعلان کانالی.
- **network-service**: follow → Inbox.

## 3. حالت‌ها (States)
- in-app: on/off per category (projectUpdates, activityReminders, mentions, comments, systemAlerts)
- email: on/off per category
- sms: **بدون preference** (مشکل)
- push: تعریف‌شده ولی بدون delivery (مشکل)

## 4. مشکلات (همهٔ انتیتی‌ها)
1. SMS/email برای بسیاری از انتیتی‌ها (activity, resource, follow, conversation, invitation) ارسال نمی‌شوند.
2. متون hard-coded (فارسی/انگلیسی) در auth/project/activity/resource.
3. SMS بدون ترجیح کاربر و بدون i18n.
4. Push بدون delivery.
5. عدم retry/queue/audit.
6. Email برای assignment فقط project (activity/resource ندارند).

## 5. سناریوهای End-to-End (نمونه)

### A. تخصیص کاربر به فعالیت
1. مدیر کاربر X را به فعالیت A با نقش R اضافه می‌کند.
2. core-api رویداد `user_assigned_activity` تولید می‌کند.
3. Orchestrator:
   - inApp فعال → Inbox (en+fa) ✅
   - email فعال → Email (subject+body locale X) ✅ (در حال حاضر ❌)
   - sms فعال → SMS (locale X) ✅ (در حال حاضر ❌)
4. audit log ثبت.

### B. تخصیص کاربر به منبع
- همانند بالا با key `user_assigned_resource`. Email/SMS در حال حاضر ❌.

### C. دنبال‌کردن کاربر
- کاربر Y، X را follow می‌کند.
- Inbox (notification.follow_notification) ✅. Email/SMS در حال حاضر ❌.

### D. اضافه به مکالمه
- Inbox ✅. Email/SMS در حال حاضر ❌.

### E. دعوت (Invite)
- Inbox + Email + SMS ✅ (اما متون hard-coded فارسی).

### F. Auth flows (verify/MFA/reset)
- Email/SMS ✅ اما متون یک‌زبانه و بدون i18n.

## 6. پیشنهادات اصلاح (همهٔ سطوح)

### P1 (فوری)
- دوزبانه کردن همهٔ متون Email/SMS (i18n keys en/fa).
- افزودن `isSmsEnabled` preference + چک قبل از ارسال.
- Email/SMS برای activity/resource/follow/conversation (اختیاری بر اساس preference).

### P2
- Orchestrator مرکزی (`notification-orchestrator.service.ts`) که بر اساس رویداد + preference تصمیم می‌گیرد.
- retry queue (Bull/Redis) برای email/sms.
- audit log جدول `notification_logs`.

### P3
- Push delivery یا حذف تنظیمات.
- templating برای admin email/sms.

## 7. جدول کانال × انتیتی (هدف To-Be)
| انتیتی | Inbox | Email | SMS | Push |
|---|---|---|---|---|
| Project assignment | ✅ | ✅ | ✅ | ✅ |
| Activity assignment | ✅ | ✅ | ✅ | ✅ |
| Resource assignment | ✅ | ✅ | ✅ | ✅ |
| Team assignment (activity) | ✅ | ✅ | ✅ | ✅ |
| Follow | ✅ | ✅ (opt) | ❌ | ✅ |
| Conversation/DM | ✅ | ✅ (opt) | ❌ | ✅ |
| Invitation | ✅ | ✅ | ✅ | ✅ |
| Role assignment | ✅ | ✅ | ❌ | ✅ |
| Request | ✅ | ✅ (opt) | ❌ | ✅ |
| Auth (verify/MFA/reset) | — | ✅ | ✅ | — |

### Push (Web Push) — الزامی
- پیاده‌سازی Service Worker + VAPID keys.
- جدول `push_subscriptions(user_id, endpoint, keys, locale)`.
- ارسال payload دوزبانه `{ title, body, icon, url, locale }`.
- احترام به ترجیحات `push` کاربر.
- retry + حذف subscription منقضی.

## 9. چرا SMS برای همهٔ حالت‌ها فعال نیست؟
- **هزینه**: SMS هزینهٔ مستقیم دارد؛ ارسال برای هر follow/comment/DM هزینهٔ غیرضروری.
- **اسپم/مزاحمت**: کاربران اعلان‌های کم‌اهمیت را SMS نمی‌خواهند.
- **ترجیح کاربر**: باید انتخاب کنند کدام رویدادها SMS بگیرند.
- **محدودیت اپراتور**: حجم بالا ممکن است بلاک شود.
- SMS فقط برای شماره‌های ایرانی (+98 یا 98) ارسال می‌شود؛ برای سایر کشورها (به دلیل نبود پنل بین‌المللی) ارسال نمی‌شود.

## 8. گام‌های اجرا (پس از تأیید)
1. i18n keys برای email/sms/push همهٔ رویدادها (en+fa).
2. preference SMS + Push + چک.
3. Orchestrator.
4. retry queue + audit log.
5. Push delivery (Service Worker + VAPID).
6. تست end-to-end هر سناریو.

---
**تأیید شما برای شروع اصلاحات لازم است.**
