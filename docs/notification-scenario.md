# سناریوی حرفه‌ای: یکپارچه‌سازی کانال‌های اعلان (همهٔ انتیتی‌ها/سرویس‌ها/حالت‌ها)

## 1. انتیتی‌ها و رویدادهای اعلان (Inbox types)
| انتیتی | Inbox type | رویداد | پیام i18n key | کانال‌های فعلی |
|---|---|---|---|---|
| Project | project / projectAssignment | تخصیص نقش، تغییر نقش، ارجاع مالک هنگام ساخت یا انتقال | notification.user_assigned_project | Inbox + Email/SMS بر اساس ترجیحات گیرنده |
| Activity | activity / activityProjectLink / teamAssignment | تخصیص نقش، تغییر نقش، ارجاع هماهنگ‌کننده هنگام ساخت یا انتقال | notification.user_assigned_activity, notification.user_assigned_to_team | Inbox + Email/SMS بر اساس ترجیحات گیرنده |
| Resource | resource | تخصیص نقش، تغییر نقش، ارجاع ارائه‌دهنده هنگام ساخت یا انتقال | notification.user_assigned_resource | Inbox + Email/SMS بر اساس ترجیحات گیرنده |
| User/Social | follow | دنبال‌کردن کاربر | notification.follow_notification | Inbox |
| Conversation | conversation / dm | اضافه به مکالمه، پیام مستقیم | notification.user_added_to_conversation | Inbox |
| Role | role_assignment | تخصیص نقش سیستمی | — | Inbox |
| Invitation | invitation | دعوت به پلتفرم/پروژه | — | Inbox + Email + SMS |
| Request | request | درخواست دسترسی/تأیید | — | Inbox |
| Notification (generic) | notification | اعلان عمومی سیستم | notification.generic_notification | Inbox |

## 2. سرویس‌ها و نقاط ارسال
- **auth-service**: ثبت‌نام/ورود (email verify code, MFA OTP, password reset, invite) → Email + SMS.
- **core-api**: project/activity/resource controllers/services → Inbox + Email + SMS.
- **notifications-service**: Inbox CRUD + admin Email/SMS send + follow/conversation notifications.
- **messaging-service**: WS events (پیام‌ها) — بدون اعلان کانالی.
- **network-service**: follow → Inbox.

زبان پیام‌های سیستمی باید از زبان ترجیحی گیرنده (`fa` یا `en`) گرفته شود. برچسب‌های کنترل‌شدهٔ ذخیره‌شده در دیتابیس، مانند نقش، نوع موجودیت و نوع تغییر پست، هنگام نمایش/ارسال از کلیدهای i18n ترجمه می‌شوند؛ نام اشخاص، نام پروژه/فعالیت/منبع و متن آزاد کاربران ترجمهٔ خودکار نمی‌شوند.

## 3. حالت‌ها (States)
- in-app: on/off per category (projectUpdates, activityReminders, mentions, comments, systemAlerts)
- email: on/off per category
- sms: ترجیح کاربر برای پیام‌های سیستمی اعمال می‌شود؛ OTP ثبت‌نام پیش از ساخت حساب مستثنا است.
- push: ارسال فعال است و ترجیح پوش کاربر اعمال می‌شود.
- هنگام تخصیص یا تغییر نقش، ایمیل و پیامک مستقل از هم و بر اساس تنظیم همان دستهٔ گیرنده ارسال می‌شوند؛ نبود اطلاعات تماس یا غیرفعال‌بودن کانال، فقط همان کانال را متوقف می‌کند.
- اعلان تخصیص و تغییر نقش در اینباکس بر اساس ترجیح in-app همان دسته ثبت می‌شود؛ پوش مستقل از in-app و بر اساس ترجیح push ارسال می‌شود. لینک نام انتیتی در اینباکس به صفحه همان پروژه، فعالیت یا ریسورس می‌رود.
- اگر نقش برای خود کاربر ارجاع شود، ایمیل و پیامک ارسال نمی‌شوند. نقش‌های ارجاع‌شده به کاربر دیگر به‌صورت پیش‌فرض masking خصوصی دارند؛ مقدار صریح masking حفظ می‌شود.
- ساخت انتیتی فقط برای نقش اصلیِ کاربر دیگری اعلان می‌فرستد: Project Owner، Activity Coordinator یا Resource Provider.

## 4. موارد باقی‌مانده
1. برای follow و conversation، ارسال Email/SMS در حال حاضر فعال نیست.
2. retry/queue مرکزی و audit یکپارچه برای همهٔ کانال‌ها نیازمند پیگیری است.

## 5. سناریوهای End-to-End (نمونه)

### A. تخصیص کاربر به فعالیت
1. مدیر کاربر X را به فعالیت A با نقش R اضافه می‌کند.
2. core-api رویداد `user_assigned_activity` تولید می‌کند.
3. Orchestrator:
   - inApp فعال → Inbox (en+fa) ✅
   - email فعال → Email (subject+body locale X) ✅
   - sms فعال → SMS (locale X) ✅
4. audit log ثبت.

### B. تخصیص کاربر به منبع
- همانند بالا با key `user_assigned_resource`؛ Email/SMS با زبان گیرنده ارسال می‌شوند.

### C. دنبال‌کردن کاربر
- کاربر Y، X را follow می‌کند.
- Inbox (notification.follow_notification) ✅. Email/SMS در حال حاضر ❌.

### D. اضافه به مکالمه
- Inbox ✅. Email/SMS در حال حاضر ❌.

### E. دعوت (Invite)
- Inbox + Email + SMS ✅ (قالب‌های سیستمی از زبان گیرنده استفاده می‌کنند).

### F. Auth flows (verify/MFA/reset)
- Email/SMS ✅ (قالب‌های سیستمی از locale کاربر استفاده می‌کنند).

## 6. پیشنهادات اصلاح (همهٔ سطوح)

### P1 (فوری)
- دوزبانه‌سازی قالب‌های سیستمی و اعمال ترجیح SMS پیاده‌سازی شده است.
- Email/SMS برای follow/conversation همچنان بر اساس نیاز محصول قابل بررسی است.

### P2
- Orchestrator مرکزی (`notification-orchestrator.service.ts`) که بر اساس رویداد + preference تصمیم می‌گیرد.
- retry queue (Bull/Redis) برای email/sms.
- audit log جدول `notification_logs`.

### P3
- Push delivery پیاده‌سازی شده است.
- متن آزاد ایمیل/SMS پنل ادمین عین ورودی مدیر می‌ماند و ترجمهٔ خودکار نمی‌شود.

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

### Push (Web Push) — پیاده‌سازی‌شده
- Service Worker + VAPID keys و جدول `push_subscriptions(user_id, endpoint, keys, locale)`.
- ارسال payload دوزبانه `{ title, body, icon, url, locale }`.
- رعایت ترجیحات `push` کاربر و حذف subscription منقضی.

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

## 10. پیاده‌سازی انجام‌شده (این وظیفه)

- **برندینگ**: در متن‌های ارسالی، فارسی «ایوان» و انگلیسی «A1» استفاده می‌شود (OTPها، خوش‌آمد، SMSهای اختصاص، قالب ایمیل).
- **SMS**: قالب‌های سیستمی بر اساس زبان گیرنده (`users.locale` و سپس `user_settings.language`) فارسی یا انگلیسی هستند؛ متن آزاد پنل ادمین عین ورودی ادمین است.
- **ایمیل**: ایمیل‌های سیستمی با قالب مشترک (`backend-new/shared/services/email-template.service.ts`) ارسال می‌شوند: لوگوی سایت (`/logo.svg`)، متن ایمیل، و فوتر شامل معرفی کوتاه پلتفرم، قابلیت‌ها، لینک‌های ورود/ثبت‌نام/راهنما/مستندات/بازارگاه و ایمیل پشتیبانی. زبان پیام از زبان گیرنده (`users.locale` و سپس `user_settings.language`) گرفته می‌شود؛ در جریان‌هایی که حساب هنوز ساخته نشده، locale انتخاب‌شدهٔ همان جریان استفاده می‌شود. فوتر، هم نسخهٔ HTML و هم متن ساده را پوشش می‌دهد.
- **Push (Web Push)**: جدول `push_subscriptions` (مایگریشن `091_create_push_subscriptions.sql`)، endpointهای `GET /push/vapid-public-key`، `POST /push/subscriptions`، `DELETE /push/subscriptions` در notifications-service (+ روت Gateway و پراکسی Vite)، ارسال از `backend-new/shared/services/push.service.ts` با احترام به ترجیحات پوش کاربر و حذف اشتراک منقضی؛ کلیدهای VAPID از env خوانده می‌شوند (`VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` در `backend-new/.env.example`) و در نبود آن‌ها ارسال شبیه‌سازی و لاگ می‌شود. Service Worker و اشتراک مرورگر در فرانت‌اند (`frontend-new/public/sw.js`، `frontend-new/src/utils/push.ts`) پیاده شده است.
- تریگر پوش: ساخت آیتم Inbox در notifications-service و مسیرهای shared (اختصاص پروژه/فعالیت/منبع، فالو، گفتگو، بازارگاه از مسیر inbox عمومی).

## 11. پیاده‌سازی بند ۴ و اصلاحات تکمیلی

- **ذخیره‌سازی قالب در دیتابیس (مایگریشن‌های `092` و `093`)**: روی `inbox` ستون‌های `template_key`، `template_params` (JSONB) و `locale` اضافه شد و ستون `title` با کد موجود هم‌تراز شد؛ متن رندرشده (`message`/`message_fa`) همچنان به‌عنوان snapshot تاریخی ذخیره می‌شود. ستون `users.locale` اضافه و از `pending_registrations.locale` و سپس `user_settings.language` backfill شد تا زبان گیرنده منبع واحد باشد. هنگام خواندن/ارسال اعلان در notifications-service، اگر `template_key` موجود باشد پیام بر اساس زبان گیرنده یا بیننده بازرندر می‌شود و در غیر این صورت snapshot نمایش داده می‌شود. برچسب‌های کنترل‌شدهٔ نقش‌ها، نوع موجودیت، وضعیت و نوع تغییر پست نیز از ترجمه‌های backend استفاده می‌کنند؛ نام اشخاص/پروژه‌ها و متن آزاد ترجمه نمی‌شوند. مسیرهای Smart-Post هم به ستون‌های استاندارد inbox یکدست شدند (کلیدهای `notification.post_*` در fa/en).
- روی `sms_logs` و `email_logs` ستون‌های `template_key` و `locale` اضافه شد؛ نویسنده‌های Auth/Core/Notifications آن‌ها را پر می‌کنند و ارسال‌های SMS در Core-API هم از این پس در `sms_logs` ثبت می‌شوند.
- **ترجیح SMS کاربر** اعمال می‌شود (`isSmsEnabledForUser` در shared): در Auth برای بازیابی رمز و خوش‌آمد، و در Core-API برای همه SMSهای اختصاص. (OTP ثبت‌نام چون کاربر هنوز ساخته نشده، مشمول تنظیمات نیست و پیش‌فرض ارسال است.)
- متن SMS اختصاص فعالیت/پروژه/منبع شامل **نقش اختصاص‌یافته و لینک مستقیم** انتیتی است (`/activities/:id`، `/projects/:id`، `/resources/:id`). چون در پروژه‌ها وظیفه وجود ندارد، ارسال SMS/ایمیل «اختصاص وظیفه در پروژه» حذف شد (خود endpoint به‌روزرسانی وظیفه دست نخورده است).
- کلید گمشده `notification.user_added_to_conversation` به fa/en اضافه و باگ ذخیره‌شدن UUID فالوکننده در `message_fa` اعلان فالو اصلاح شد.
- `debug_otp` از پاسخ بازیابی رمز حذف شد و سه متد بدون فراخواننده ایمیل در Notifications-Service حذف شدند.
- **push_logs**: جدول ممیزی ارسال پوش (مایگریشن `093` + ساخت خودکار تنبل در سرویس) و یک retry با وقفه یک ثانیه برای خطاهای موقت.
- **ریل‌تایم اینباکس**: تریگر `notify_inbox_change` روی جدول `inbox` (مایگریشن `094_add_inbox_change_notify_trigger.sql`) روی هر INSERT/UPDATE/DELETE یک `pg_notify('inbox_changes', …)` با شناسهٔ گیرنده می‌فرستد؛ سرویس پیام‌رسانی روی همین کانال LISTEN می‌کند و ایونت `inbox-notification` را به روم کاربر (`user:{id}`) emit می‌کند تا فرانت (MainLayout) شمارندهٔ خوانده‌نشدهٔ هدر و سایدبار را فوراً تازه کند. لیست اعلان‌های هوم و صفحهٔ اینباکس هنگام mount/ناوبری بارگذاری می‌شوند و در لحظهٔ دریافت ایونت رفرش نمی‌شوند.
- **زبان پیش‌فرض کاربر جدید و پاپ‌آپ اولین بازدید**: انتخاب صریح کاربر (پاپ‌آپ اولین بازدید ناشناس یا تغییر زبان قبلی؛ فلگ `locale-explicit` در localStorage) برای کاربران عادی مقدم است؛ اما شمارهٔ موبایل با کد ایران (`+98` یا `98`) همیشه زبان پیام‌های سیستمی را فارسی می‌کند و حتی انتخاب انگلیسی را نادیده می‌گیرد. در نبود شمارهٔ ایرانی یا انتخاب صریح، دامنهٔ ایمیل `.ir` یا تشخیص مرورگر (timezone ‏Asia/Tehran یا زبان مرورگر fa) فارسی و در غیر این صورت انگلیسی انتخاب می‌شود. فرانت هنگام ثبت‌نام بدون انتخاب صریح `detectedLocale` می‌فرستد و بک‌اند (`resolveNewUserLocale` در auth-service) locale نهایی را هم در `pending_registrations` و هم هنگام ساخت کاربر در `users.locale` ذخیره می‌کند. این اولویت شماره در اعلان‌های ایمیل، SMS، Inbox و Push برای کاربران موجود نیز اعمال می‌شود.

## 12. صف retry مبتنی بر Redis/BullMQ

- ماژول مشترک `backend-new/shared/services/notification-queue.service.ts` با BullMQ روی Redis (همان `REDIS_URL`/`REDIS_HOST` موجود)؛ دو صف `a1-sms-retry` و `a1-push-retry` با ۳ تلاش و backoff نمایی از ۵ ثانیه. در نبود Redis اتصال تنبل است و صف خاموش می‌ماند (enqueue مقدار `false` برمی‌گرداند و رفتار فعلی بدون تغییر است).
- **SMS**: در Auth (همهٔ providerها در `sms.service.ts`) و در چهار نقطهٔ ارسال SMS اختصاص در Core-API (اختصاص وظیفه فعالیت، اختصاص فعالیت، اختصاص منبع، عضو تیم پروژه) هنگام خطا، ارسال در صف قرار می‌گیرد و خطای هر گیرنده حلقهٔ بقیه را قطع نمی‌کند. ورکر Auth با متن نهایی ذخیره‌شده در payload ارسال می‌کند (بدون افزودن دوبارهٔ URL سایت) و ورکر Core-API کانفیگ SMS را هنگام تحویل از دیتابیس می‌خواند و در `sms_logs` ثبت می‌کند؛ ارسال از صف دوباره صف نمی‌شود تا حلقه بی‌نهایت ساخته نشود.
- **Push**: پس از exhaust شدن retry فوری در `push.service.ts`، ارسال ناموفق در صف `a1-push-retry` قرار می‌گیرد (خروجی `sendPushToUser` شامل شمارندهٔ `failed` است)؛ ورکر notifications-service هنگام باقی‌ماندن خطا exception پرتاب می‌کند تا BullMQ تلاش بعدی را زمان‌بندی کند.
