# نقشه اجرای تبلیغات درون‌پلتفرمی A1 (MVP)

> وضعیت: MVP فنی پیاده‌سازی شد (P1/P2/P3) — این سند مرجع فروش/عملیات است.

## ۱) جایگاه‌های فعال (MVP)

| کد | جایگاه | فرمت | محل | قانون نمایش | وضعیت فنی |
|---|---|---|---|---|---|
| P1 | بنر درون‌لیست مارکت‌پلیس (Native) | کارت اسپانسری با لیبل «اسپانسر» | بین کارت‌های Marketplace (بعد از آیتم ۳، سپس هر ۶ آیتم)؛ در موبایل هم بین کارت‌ها | فقط وقتی کمپین فعال وجود دارد؛ چرخش از بین adهای فعال | فعال (`frontend-new/src/features/resources/pages/Marketplace.tsx`) |
| P2 | اسلاید-این گوشه (هدفمند/کم‌مزاحمت) | باکس کوچک گوشه با CTA + بستن + «دیگر نشان نده» | لایه اصلی اپ (`MainLayout`) | ۱ بار در روز؛ نمایش بعد از ۲۰ ثانیه؛ «بعداً» = سرکوب همان سشن؛ «دیگر نشان نده» = ۳۰ روز؛ برای پلن `unlimited` نمایش داده نمی‌شود (MVP personalization) | فعال (`frontend-new/src/components/common/AdCornerSlideIn.tsx`) |
| P3 | پیشنهاد ویژه مارکت‌پلیس (Featured Resource) | همان کارت منبع فروشـی با نشان ستاره/ویژه در سکشن «پیشنهادهای ویژه» | بالای نتایج Marketplace (scope = all)؛ منبع باید for_sale و is_featured باشد | حداکثر ۳ مورد ویژه | فعال (`frontend-new/src/features/resources/pages/Marketplace.tsx`) + endpoint ادمین `PATCH /api/v1/marketplace/listings/:id/featured` |
| P4 | پاپ‌آپ هدفمند محدود | مودال کوچک (تصویر+عنوان+CTA+بستن/عدم نمایش) | فقط مسیرهای امن `/` و `/dashboard` | ۱ بار در ۷ روز؛ suppress ۳۰ روز؛ dismiss فقط همین سشن؛ عدم نمایش برای `unlimited`؛ هدف‌گیری همان context (plan/locale/domain/role) | فعال (`frontend-new/src/components/common/AdPopup.tsx` + mount در `MainLayout`) |

## ۲) منبع داده و ردیابی (موجود)
- منبع کمپین P1/P2: `GET /api/v1/ads/active` (عمومی). فیلترهای اختیاری: `placement`, `plan`, `locale`, `domain`, `role` (domain/role می‌توانند comma-separated باشند).
- ثبت نمایش/کلیک P1/P2: `POST /ads/:id/views` ، `POST /ads/:id/clicks` (سازگار با قبل) + بدنه اختیاری `{ "placement": "..." }`.
- ثبت رویداد عمومی: `POST /ads/:id/events` با بدنه `{ "type": "view|click|dismiss|hide", "placement": "..." }` (برای P2 dismiss/hide و همچنین view/click).
- گزارش ادمین: `GET /admin/ads/report?from=&to=` (per-ad + byPlacement + daily: views/clicks/CTR/dismiss/hide) + UI فیلتر بازه زمانی/placement، جدول per-ad و per-placement، نمودار روند روزانه/CTR، و Export CSV در AdsManager.
- مدیریت کمپین P1/P2: پنل ادمین (`/admin/ads` → `AdsManager`) برای تصویر/لینک/بازه (تاریخ شروع و پایان اجباری)/وضعیت/ترتیب + targeting + **گزارش عملکرد**.
- منبع P3 (Featured): منابع for_sale موجود در مارکت‌پلیس با فیلد `is_featured`.
- مدیریت P3 توسط ادمین: دکمه ستاره روی کارت/ردیف منبع در مارکت‌پلیس (فقط ادمین) یا API `PATCH /api/v1/marketplace/listings/:id/featured` با بدنه `{ "isFeatured": true|false }`.
- منبع truth هدف‌گیری کاربر: `GET /api/v1/ads/targeting-context` (auth) — ترکیب (union) سیگنال‌های پروژه (domain از `projects.project_domain`، role از عضویت تیم/owner) + **پروفایل ساخت‌یافته کاربر** در `user_targeting_profiles`.
- پروفایل ساخت‌یافته کاربر: `GET/PUT /api/v1/ads/targeting-profile` (auth) با بدنه `{ "domains": [...], "roles": [...] }` ذخیره در جدول `user_targeting_profiles`.
- UI کاربر: بخش «ترجیحات هدف‌گیری تبلیغات» در `frontend-new/src/features/users/components/Settings.tsx` (تب Account) برای انتخاب domain/role.
- مهاجرت DB: `101_add_featured_to_resources.sql` (`resources.is_featured`) + `102_add_targeting_to_ads.sql` (`placement/target_plans/target_locale`) + `103_add_domain_role_targeting_to_ads.sql` (`target_domains/target_roles`) + `104_create_user_targeting_profiles.sql` (پروفایل ساخت‌یافته domain/role) + `105_create_ad_events.sql` (رویدادهای view/click/dismiss/hide با placement).

## ۳) قوانین نمایش
- برچسب شفاف «تبلیغ/اسپانسر/ویژه» همیشه قابل مشاهده باشد.
- P2: بدون مزاحمت در فرم حساس؛ frequency cap محلی (`localStorage` + `sessionStorage`).
- عدم نمایش P2/P4 برای کاربران پلن‌های پولی (`professional`/`unlimited`).
- توقف کمپین: غیرفعال‌سازی/حذف/تنظیم بازه در پنل ادمین.
- داده ردیابی: فقط view/click تجمیعی (بدون داده شخصی جدید).

## ۴) بسته‌های فروش (MVP)

| بسته | محتوا | مدل قیمت | KPI |
|---|---|---|---|
| S1 ورود مارکت‌پلیس | P3 (۳۰ روز) | ثابت ماهانه | view/click/CTR |
| S2 دیده‌شدن | P3 + P1 (سهم نمایش) | ثابت + سقف نمایش | impression/click/CTR |
| S3 هدفمند | P1 + P2 | ثابت/CPM | impression/click/CTR به تفکیک جایگاه |
| S4 کمپین سفارشی (فاز ۲) | P1+P2+P4 | CPM/CPC/ثابت | + conversion (در صورت تعریف) |

فرمول: `CTR = clicks / impressions` ، `CPM = (هزینه/نمایش)*1000`.

## ۵) مشخصات کریتیو
- P1/P3: تصویر 1200×628 (1.91:1)، حداکثر 300KB، JPG/PNG/WebP. عنوان ≤ ۴۰/۵۰، توضیح ≤ ۸۰/۹۰.
- P2: تصویر 320×160 یا 120×120، حداکثر 150KB. عنوان ≤ ۳۵، توضیح ≤ ۷۰، CTA ≤ ۱۶.
- بنر عمومی AdSlot: 1200×300 دسکتاپ / 768×300 موبایل (safe area).
- لینک مقصد فقط `https`.

## ۶) سیاست پذیرش کریتیو (خلاصه)
- تأیید/نیاز به اصلاح/رد طی ۱ روز کاری.
- ممنوع: محتوای غیرقانونی، گمراه‌کننده، بدافزار/فیشینگ، نقض IP، محتوای حساس بدون مجوز.
- ۱ تعویض کریتیو رایگان در ماه.
- توقف فوری در صورت تخلف/ریسک امنیتی.

## ۷) قالب گزارش هفتگی
```text
موضوع: گزارش هفتگی کمپین [نام] — [بازه]
جایگاه: [P1/P2/P3]
نمایش: [n] | کلیک: [n] | CTR: [%]
بهترین جایگاه: [..]
مصرف سهم نمایش: [%]
پیشنهاد بهینه‌سازی: [...]
اقدام لازم مشتری: [...]
```

## ۸) گام بعد (فنی/محصول)
- [انجام شد - MVP] فیلد `placement/target_plans/target_locale/target_domains/target_roles` به ads + فیلتر سروری + UI ادمین + context کاربر از عضویت پروژه.
- رویداد `ad_dismiss/ad_hide` برای اندازه‌گیری مزاحمت P2.
- گزارش تجمیعی per placement/campaign در ادمین.
- A/B متن/کریتیو و سپس P4 (پاپ‌آپ محدود) فقط در صورت CTR مثبت.
