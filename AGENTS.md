# AGENTS.md — A1 Platform (قوانین دائمی کار روی این پروژه)

> این فایل در هر سشن به‌صورت خودکار خوانده می‌شود. هدف: تغییرات حداقلی، بهینه، بدون
> حذف عملکرد، بدون تکرار کد و بدون تغییر ناخواسته در بقیه سیستم و سرویس‌ها.
> اگر کاربر در پیامش چیز دیگری گفته، دستور صریح کاربر مقدم است؛ در غیر این صورت این
> قوانین مقدم بر عادت‌های پیش‌فرض تو هستند. نسخه کامل و قابل‌کپی: `ENHANCE_PROMPT.md`

## 1) سیستم را بشناس — از کاربر نپرس، از کد بخوان

- پروژه: **A1 Platform** — پلتفرم مدیریت/همکاری پروژه‌ها. ریشه کار: `D:\Mya1`
- فرانت‌اند (`frontend-new/`): React 18 + TypeScript + Vite 5 + MUI 5 + Zustand +
  TanStack Query 5 + React Router 6 + React Hook Form/Yup + i18next (fa/en) +
  socket.io-client + Leaflet. پورت dev: **3007**. ایمپورت‌ها با aliasهای `@`, `@shared`,
  `@features`, `@store`, `@config`, `@app` (تعریف‌شده در `vite.config.ts`).
- بک‌اند (`backend-new/`): Node ≥18 / npm ≥9، TypeScript، npm workspaces، Express —
  میکروسرویس‌ها پشت API Gateway. پورت‌ها (منبع معتبر `package.json` هر سرویس است، نه README):
  Gateway **3000** · Auth **3001** · Core-API **3002** · Media **3003** · Messaging **3004** ·
  Search **3005** · Notifications **3006** · Network **3008**. دیتابیس PostgreSQL 15، کش/صف Redis 7.
- کد مشترک بک‌اند: `backend-new/shared/` (types, middleware, services, database, events, i18n).
  خروجی آن `dist/` است؛ بعد از تغییر shared اول آن را build کن، بعد سرویس‌ها را بررسی کن.
- پکیج قوانین نقش مشترک: `shared/role-rules` (`@a1/role-rules`)، توسط فرانت و core-api از طریق وابستگی
  `file:` و اسکریپت `build:role-rules` (در `predev`/`prebuild`/`pretype-check`) قبل از build/type-check ساخته می‌شود.
  هر تغییر در فهرست forbidden فقط در `shared/role-rules/src/roleRestrictions.ts` انجام شود و `npm run verify:role-rules`
  در هر دو مصرف‌کننده اجرا شود.
- همه سرویس‌ها از یک `.env` مشترک در `backend-new/.env` می‌خوانند
  (`DOTENV_CONFIG_PATH=..\.env`). کلید جدید = اضافه‌کردن به `.env.example` + جستجوی همه مصرف‌کننده‌ها.
- زیرساخت: `infrastructure/` (Terraform/AWS). بدون اجازه صریح دست نزن.

## 2) قانون طلایی: حداقل تغییر، حداکثر سازگاری

1. **فقط همان چیزی را عوض کن که وظیفه خواسته.** هیچ refactor، rename، format، جابه‌جایی یا
   «بهبود» نامربوطی در همان تغییر انجام نده؛ موارد خوبِ بیرون از اسکوپ را فقط به‌صورت
   «follow-up» در گزارش نهایی بنویس، اجرا نکن.
2. **هیچ عملکرد/فایل/روت/خروجیِ سالمی را حذف یا غیرفعال نکن** مگر وظیفه صریحاً گفته باشد.
3. هر خطِ دیف باید قابل دفاع باشد با این جمله: «این خط چون وظیفه صریحاً خواسته وجود دارد.»
4. تغییر باید کوچک، برگشت‌پذیر و قابل بازبینی در چند دقیقه باشد. اگر راه‌حل ساده و راه‌حل
   «تمیزترِ پرحاشیه» هر دو کار می‌کنند، ساده را انتخاب کن.
5. سه خط مشابه بهتر از یک abstraction عجولانه است؛ helper جدید فقط وقتی بساز که واقعاً
   تکرارِ موجود را حذف کند (بند ۴) یا وظیفه خواسته باشد.

## 2-ب) انتخاب ایجنت متخصص متناسب با وظیفه (اجباری برای کارهای غیربدیهی)

منبع ایجنت‌ها: ریپوی [`msitarzewski/agency-agents`](https://github.com/msitarzewski/agency-agents)
(دسته‌ها/divisionها: `engineering, design, testing, security, product, project-management,
support, specialized, research, gis, marketing, finance, ...`). بخشی از آن‌ها همین حالا به‌صورت
محلی در `.kilo/agent/*.md` نصب‌اند. قانون اجرا:

1. **اول نوع وظیفه را تشخیص بده، بعد ایجنت را انتخاب کن** — از روی جدول پایین. اگر کاربر در
   وظیفه نام ایجنت مشخصی را گفته («با ایجنت X انجام بده») یا گفته «خودت مستقیم انجام بده»،
   همان دستور مقدم است و جدول فقط پیشنهاد پیش‌فرض است.
2. **وظیفه‌های کوچک و بدیهی** (اصلاح ۱ فایل، typo، تغییر متن ساده، سؤال خواندن کد) را ایجنت
   اصلی مستقیم انجام می‌دهد؛ برایشان subagent نساز. ایجنت صدا کردن هزینه و ریسک تداخل دارد.
3. برای کارهای متوسط/بزرگ یا چنددامنه‌ای: **یک ایجنت اصلی** انتخاب کن و فقط اگر زیرکارها
   واقعاً مستقل و موازی‌پذیرند حداکثر ۲ ایجنت کمکی کنارش بیاور (مجموع ≤ ۳). ایجنت‌های موازی
   باید اسکوپ فایل جدا داشته باشند؛ اسکوپ مشترک = اجرای ترتیبی، نه موازی.
4. **نحوه استفاده در Kilo:** اگر معادل محلی در `.kilo/agent/` هست (ستون «ایجنت محلی») همان را
   با ابزار task صدا کن. اگر نیست، فایل ایجنت را از ریپو بخوان:
   `https://raw.githubusercontent.com/msitarzewski/agency-agents/main/<division>/<file>.md`
   و نقش/چک‌لیست/خروجی موردانتظارش را برای آن زیرکار به‌کار بگیر (یا همان پرسونای خوانده‌شده را
   داخل پرامپت subagent عمومی بگذار). نام ایجنت را از خودت نساز — اول وجود فایلش را در ریپو چک کن.
   کل ریپو را دانلود/کپی نکن و ایجنت‌ها را دسته‌جمعی وارد `.kilo/agent/` نکن مگر کاربر صریحاً بگوید.
5. **قوانین پروژه مقدم بر پرسونای ایجنت‌اند:** بندهای ۱ تا ۱۰ این فایل (حداقل تغییر، مناطق
   محافظت‌شده، همگام‌سازی اسناد، امنیت، راستی‌آزمایی) روی پیشنهاد هر ایجنتی اولویت دارند.
   اگر پرسونای یک ایجنت refactor گسترده پیشنهاد داد، طبق بند ۲ عمل کن و در گزارش بگو.
6. **شفافیت:** قبل از شروع کار غیربدیهی یک خط بگو: «ایجنت انتخابی: … (agency: …) چون …».
   در گزارش نهایی هم خط «ایجنت‌ها: …» بیاور. ایجنت اصلی (تو) مسئول یکپارچه‌سازی، بازبینی دیف
   و راستی‌آزمایی نهایی می‌مانی؛ خروجی subagent را کورکورانه قبول نکن.
7. ایجنتِ «پرس‌وجو/اکتشاف فقط‌خواندنی» (explore، codebase-onboarding) فایل تغییر نمی‌دهد؛
   برای فهمیدن کد، نقشه اثر و پیدا کردن مصرف‌کننده‌هاست (بند ۳).

**جدول نگاشت نوع وظیفه ← ایجنت (ستون agency نام فایل در ریپوست، بدون پسوند .md):**

| نوع درخواست | ایجنت اصلی | agency | ایجنت محلی Kilo |
|---|---|---|---|
| فرانت‌اند React/MUI، UI پیاده‌سازی، performance فرانت | Frontend Developer | `engineering/engineering-frontend-developer` | `frontend-developer` |
| بک‌اند، API، میکروسرویس، معماری سرویس‌ها | Backend Architect | `engineering/engineering-backend-architect` | `backend-architect` |
| تصمیم معماری کلان سیستم، DDD، trade-off | Software Architect | `engineering/engineering-software-architect` | — (از ریپو بخوان) |
| باگ‌فیکس کوچک، تغییر محدود، جلوگیری از scope creep | Minimal Change Engineer | `engineering/engineering-minimal-change-engineer` | `minimal-change` |
| پیاده‌سازی پیچیده چندبخشی | Senior Developer | `engineering/engineering-senior-developer` | `senior-developer` |
| نمونه اولیه سریع / MVP آزمایشی | Rapid Prototyper | `engineering/engineering-rapid-prototyper` | `rapid-prototyper` |
| بازبینی کد، quality gate قبل از تحویل | Code Reviewer | `engineering/engineering-code-reviewer` | `code-reviewer` |
| بهینه‌سازی PostgreSQL، کوئری کند، index/migration | Database Optimizer | `engineering/engineering-database-optimizer` | — |
| احراز هویت، JWT/MFA/session، RBAC | Identity & Access Engineer | `engineering/engineering-identity-access-engineer` | — |
| امنیت اپ، ممیزی امنیتی، OWASP | AppSec Engineer | `security/security-appsec-engineer` | — |
| حریم خصوصی، PII، حذف/نگهداری داده | Privacy Engineer | `engineering/engineering-privacy-engineer` | — |
| DevOps، Docker، دیپلوی، CI/CD، زیرساخت | DevOps Automator | `engineering/engineering-devops-automator` | — |
| قابلیت اطمینان پرود، مانیتورینگ، incident | SRE / Incident Response Commander | `engineering/engineering-sre` / `engineering-incident-response-commander` | — |
| پیام‌رسانی بلادرنگ، Socket.IO، همگام‌سازی | Realtime Collaboration Engineer | `engineering/engineering-realtime-collaboration-engineer` | — |
| جستجو، ranking و relevance | Search Relevance Engineer | `engineering/engineering-search-relevance-engineer` | — |
| درگاه/API Gateway، rate limiting، versioning | API Platform Engineer | `engineering/engineering-api-platform-engineer` | — |
| پرداخت/صورتحساب/اشتراک (بازار و پلن‌ها) | Payments & Billing Engineer | `engineering/engineering-payments-billing-engineer` | — |
| AI، دستیار هوشمند، RAG | AI Engineer / RAG Pipeline Engineer | `engineering/engineering-ai-engineer` / `engineering-rag-pipeline-engineer` | — |
| i18n، فارسی/RTL، فرمت تاریخ و عدد منطقه‌ای | Internationalization Engineer | `engineering/engineering-i18n-engineer` | — |
| نقشه Leaflet/GIS | Web GIS Developer | `gis/gis-web-gis-developer` | — |
| طراحی UI، دیزاین سیستم، کامپوننت بصری | UI Designer | `design/design-ui-designer` | `ui-designer` |
| UX، جریان کاربر، usability، research | UX Architect / UX Researcher | `design/design-ux-architect` / `design-design-ux-researcher` | `ux-architect` / `ux-researcher` |
| دسترسی‌پذیری (a11y/WCAG) | Accessibility Auditor | `testing/testing-accessibility-auditor` | — |
| تست API/end-to-end، استراتژی تست | API Tester / Test Automation Engineer | `testing/testing-api-tester` / `testing/testing-test-automation-engineer` | — |
| راستی‌آزمایی تحویل، «واقعاً کار می‌کند؟» | Reality Checker / Evidence Collector | `testing/testing-reality-checker` / `testing/testing-evidence-collector` | — |
| بنچمارک و performance | Performance Benchmarker | `testing/testing-performance-benchmarker` | — |
| اسناد فنی، راهنما، API reference | Technical Writer | `engineering/engineering-technical-writer` | — |
| آنبوردینگ/فهمیدن کدبیس ناآشنا، توضیح ساختار | Codebase Onboarding Engineer | `engineering/engineering-codebase-onboarding-engineer` | `explore` (فقط‌خواندنی) |
| تغییر قوانین/پرامپت خودِ ایجنت‌ها و این فایل‌ها | Prompt Engineer | `engineering/engineering-prompt-engineer` | — |
| چندایجته‌کردن یک وظیفه بزرگ، orchestration | Multi-Agent Systems Architect | `engineering/engineering-multi-agent-systems-architect` | — |
| اولویت‌بندی فیچر، برنامه محصول (غیرکدی/نیمه‌کدی) | Product Manager / Sprint Prioritizer | `product/product-manager` / `product/product-sprint-prioritizer` | — |
| مدیریت پروژه، پیگیری، تحویل | Senior Project Manager | `project-management/project-manager-senior` | — |
| تحقیق بازار/وب، جمع‌بندی منابع | Trend Researcher / Synthesist | `product/product-trend-researcher` / `research/research-synthesist` | — |
| بررسی حقوقی صفحات قوانین سایت | Legal Compliance Checker / Data Privacy Officer | `support/support-legal-compliance-checker` / `specialized/data-privacy-officer` | — |
| پشتیبانی/پاسخ‌گویی/گزارش مدیریتی | Support Responder / Analytics Reporter | `support/support-support-responder` / `support/support-analytics-reporter` | — |
| کارهای جنبی: git workflow، داده | Git Workflow Master / Data Engineer | `engineering/engineering-git-workflow-master` / `engineering/engineering-data-engineer` | — |

یادداشت: نام فایل‌های testing/support/specialized را قبل از استناد حتماً در ریپو چک کن
(ساختار نام‌گذاری به‌مرور عوض می‌شود)؛ اگر فایلی پیدا نشد نزدیک‌ترین ایجنت موجود همان
division را انتخاب و در گزارش ذکر کن، نام جعلی نساز.

## 3) قبل از هر ویرایش — پروتکل بررسی (اجباری)

قبل از اولین edit این‌ها را انجام بده و در ذهنت/گزارشت داشته باش:

0. **ایجنت را انتخاب کن** (بند ۲-ب): نوع وظیفه را مشخص کن؛ معلوم باشد ایجنت اصلی کدام
   است و آیا subagent لازم است یا نه. برای وظیفه بدیهی همین‌جا مستقیم شروع کن.
1. **کد موجود را پیدا کن:** grep کن روی نام تابع/روت/کمپوننت/هوک/تایپ/ثابت/env var/event
   و همه callerها و importکننده‌ها را مشخص کن. هیچ‌وقت فرض نکن چیزی وجود ندارد/استفاده نمی‌شود.
2. **Reuse قبل از نوشتن (به ترتیب):** کد موجود در همان فایل ← کد موجود در همان سرویس/feature ←
   `backend-new/shared/` یا فرانت (`src/shared*` عملاً: `components, hooks, utils, contexts, constants, features`)
   ← extend کردن abstraction موجود ← کد جدید (با دلیل در گزارش).
   مواردی که **هرگز تکرار نکن**: اعتبارسنجی (Joi در بک، Yup در فرانت)، لاگر، میدلورهای auth/error،
   pagination، کلاینت HTTP/axios، هوک‌های React Query، کامپوننت‌های MUI/تم، توابع تاریخ و فرمت،
   هندلرهای آپلود و کش Redis. اگر مشابهش در ۲+ سرویس هست و استخراجش اسکوپ را بزرگ می‌کند،
   بدون تأیید اجرا نکن؛ پیشنهاد بده.
3. **نقشه اثر (Impact Map)** را برای تغییرات بین‌لایه‌ای ترسیم کن:
   فرانت ↔ ‏`vite.config.ts` proxy ↔ ‏Gateway (3000) ↔ سرویس مقصد ↔ shared/DB/Redis/Socket.
   تغییر path روت، نام ایونت سوکت، شکل response یا نام فیلد دیتابیس یعنی باید **همه** مصرف‌کننده‌ها
   در هر سه لایه با grep پیدا و به‌روز شوند؛ وگرنه وظیفه ناتمام است.
   **اسناد و صفحات سایت هم جزو مصرف‌کننده‌ها هستند** — همیشه طبق بند ۷ (همگام‌سازی اسناد) چک‌شان کن.
4. **وضعیت فایل‌ها:** اگر git در دسترس است `git status` بگیر. روی فایل‌های dirty کاربر دست نزن مگر
   همان فایل هدف وظیفه باشد؛ در صورت تداخل، متوقف شو و گزارش بده. تغییر کاربر را overwrite/revert نکن.
5. چیزهایی که از روی کد قابل فهم است از کاربر نپرس. فقط وقتی بپرس که ابهام، رفتار/داده را عوض می‌کند
   یا عمل مخرب/برگشت‌ناپذیر لازم است.

## 4) مناطق محافظت‌شده — فقط با گزارش اثر و تأیید صریح

بدون اینکه قبلش در گزارش بنویسی «چه چیزی، چرا، و چه چیزی ممکن است بشکند» به این‌ها دست نزن:

- احراز هویت و امنیت: JWT/MFA/session، CORS، rate-limit، هدرهای امنیتی Gateway
- قراردادها: مسیر و متد روت‌ها، شکل response و کدهای خطا، نام ایونت‌های Socket.IO، پراپ‌های عمومی کامپوننت‌ها، خروجی‌های عمومی shared
- دیتابیس: اسکیما و migrationها (migration اجراشده را ویرایش نکن؛ تغییر جدید additive و backward-compatible باشد)، seedها
- پیکربندی: پورت‌ها، `.env`/`.env.example`، `vite.config*.ts` و proxyها، اسکریپت‌های dev/build
- وابستگی‌ها: `package.json` و lockfileها — پکیج جدید فقط با دلیل (نبود معادل موجود + اثر روی باندل/سرویس)؛ bump نسخه نامربوط ممنوع
- i18n: هر کلید جدید باید در **هر دو** `en` و `fa` باشد؛ کلید موجود را بی‌دلیل rename نکن
- زیرساخت Terraform و فایل‌های Docker مگر وظیفه مستقیماً درباره آن‌ها باشد

## 5) انضباط پیاده‌سازی

- سبک همان فایل را حفظ کن: نام‌گذاری، ترتیب import، الگوی خطا، الگوی کامپوننت/سرویسِ همسایه. کد را به سبک دلخواهت بازنویسی نکن.
- TypeScript: از `any` و `// @ts-ignore` فرار نکن؛ تایپ درست را از تایپ‌های موجود بگیر/بساز. خطای type-check سرکوب‌شده یعنی کار ناتمام.
- هیچ `console.log` دیباگ، کد کامنت‌شده، TODO جاافتاده یا `catch` خالی در خروجی نهایی نماند.
- رفتار قبلی را حفظ کن: status code، شکل خطا، ترتیب/صفحه‌بندی پیش‌فرض، پیام‌های کاربرنما و مقادیر پیش‌فرض — مگر وظیفه عوض‌کردنشان را خواسته باشد.
- اعتبارسنجی فقط در مرز سیستم (ورودی کاربر، API خارجی، آپلود فایل)؛ برای حالت‌های ناممکن کد دفاعی ننویس.
- امنیت: سکرت را لاگ/چاپ/کامیت نکن (مقدار `.env` را نخوان و نشان نده؛ فقط نام کلیدها از `.env.example`). کوئری پارامتریک، چک دسترسی سمت سرور (فرانت قابل اعتماد نیست)، خروجی‌ها مطابق الگوی موجود sanitize شوند.
- بهینه‌سازی فقط داخل اسکوپ لمس‌شده و فقط وقتی دلیلش روشن است: رفع N+1، حذف رندر/ری‌کوئری اضافه، استفاده از کش موجود، memo/code-split فقط در مسیر داغ یا پرتکرار. بهینه‌سازی فرضی و میکرو-اپتیمایز ناخوانا ممنوع.
- فرانت‌اند: حالت‌های loading/empty/error را با الگوی موجود پوشش بده، RTL و هر دو زبان را در نظر بگیر، از توکن‌های تم/cache key/store موجود استفاده کن؛ رنگ و استایل hardcoded جدید فقط اگر الگوی موجود چنین است.
- بک‌اند: منطق مشترک جدید بین سرویس‌ها را در shared بگذار (نه کپی در هر سرویس) ولی ساختن shared جدید برای یک مصرف‌کننده منفرد هم ممنوع است.

## 6) محیط ویندوز و ابزارها (درس‌های همین پروژه)

- شل پیش‌فرض PowerShell 5.1 است: `&&` ندارد؛ از `cmd1; if ($?) { cmd2 }` استفاده کن. مسیرهای فاصله‌دار را quote کن.
- `git` ممکن است در PATH نباشد. اول `Get-Command git` را چک کن؛ اگر نبود، وظیفه را به‌خاطرش متوقف نکن —
  با لیست‌کردن فایل‌ها و خواندن کد ادامه بده و در گزارش بگو git در دسترس نبوده. هرگز تغییر کاربر را با حدس برگردان.
- اسکریپت‌های dev قبل از اجرا پورت را با `scripts/kill-port.ps1` می‌کشند (3000 تا 3008، فرانت 3007). پورت‌ها را عوض نکن و پروسس نامربوط را kill نکن.
- در ریشه و بک‌اند فایل‌های آزمایشی/موقت پراکنده هست (`test-*.js`, `temp_*`, …). دست نزن و حذفشان نکن مگر وظیفه گفته باشد.
- تست رسمی سراسری وجود ندارد؛ وجود اسکریپت تست را در `package.json` همان workspace چک کن و چیزی را اختراع نکن (`npm test` فقط اگر تعریف شده).

## 7) همگام‌سازی اسناد — جزئی از «تمام شد» (اجباری)

هر تغییری که رفتار، قرارداد، روت، UI، پیکربندی یا متن قابل‌مشاهده‌ای را عوض کند،
**همزمان اسناد مرتبط را هم به‌روز کن**. این کار داخل اسکوپ وظیفه است، نه scope-creep، و
وظیفه قبل از چک‌کردن اسناد «تمام» نیست. فقط قسمت‌های کهنه‌شده را حداقل و دقیق ویرایش کن؛
بازنویسی کامل سند، reformat و تغییر لحن سند ممنوع.

**سطوح اسنادی که همیشه چک شوند (با grep روی نام/عبارت قدیمیِ تغییریافته، fa و en):**

| نوع تغییر | اسنادی که باید چک/به‌روز شوند |
|---|---|
| روت/API/response/ایونت سوکت/فیلد DB | `README.md` سرویس مربوطه، `features/pages/APIReference.tsx`، `.env.example`ها |
| رفتار/قابلیت/جریان کاربرنما، اعتبارسنجی، محدودیت، سطح دسترسی | `features/pages/HelpCenter.tsx`، `Documentation.tsx` و فایل سناریوی مربوط در `docs/` (مثل `smart-post-*`, `notification-scenario`, `visibility-masking-scenarios`, `post-display-pattern`, `popup-forms-uiux`) |
| داده شخصی/حریم خصوصی/کوکی/visibility-masking/آپلود/بازار (resources) | صفحات حقوقی: `PrivacyPolicy.tsx`, `CookiePolicy.tsx`, `TermsOfResource.tsx` |
| متن/برچسب کاربرنما | هر دو i18n: فرانت `src/i18n/locales/{fa,en}.json` و بک‌اند `shared/i18n/{fa,en}.json` (اگر مرتبط) |
| قوانین UI/فرم/رسپانسیو | `docs/form-layout-responsiveness-rules.md` و `docs/form-layout-prompt.md` |
| استک/پورت/env/اسکریپت اجرا/build/زیرساخت | `README.md` ریشه و `frontend-new`/`backend-new`/`infrastructure`، و بند ۱ همین `AGENTS.md` اگر fact سیستمی عوض شده |
| قوانین کاری خود پروژه | همین `AGENTS.md` و `ENHANCE_PROMPT.md` (هر دو را با هم همگام کن) |

قواعد اجرا:

1. قبل از edit روی نام قدیمی (روت/فیلد/متن fa/en) در `docs/`، همه `README.md`ها،
   `src/features/pages/` و فایل‌های i18n grep کن؛ بعد از edit دوباره grep کن تا ارجاع کهنه نماند.
2. اگر سندی رفتار جدید را پوشش نمی‌دهد، در همان سند موجود (Documentation/HelpCenter/APIReference)
   ورودی حداقل اضافه کن؛ فایل سند جدید در `docs/` نساز مگر کاربر خواسته باشد.
3. صفحات حقوقی (`PrivacyPolicy`, `CookiePolicy`, `TermsOfResource`): به‌روزرسانی **واقعی و خنثی**
   (شرح دقیق رفتار جدید) انجام بده، ولی تعهد/جریمه/حقوق حقوقی جدید از خودت جعل نکن؛
   اگر تغییر تعهد حقوقی تازه می‌سازد، متن پیشنهادی را بنویس، در گزارش پرچم بزن و تأیید کاربر را بگیر.
4. فایل‌های باینری (`docs/*.pptx`, `roadmap.docx`) و planهای تاریخی `.kilo/plans/` را ویرایش نکن؛
   در گزارش به‌عنوان follow-up اعلام کن.
5. در گزارش نهایی یک خط «اسناد همگام‌شده: …» بیاور؛ اگر هیچ سندی نیاز به تغییر نداشت،
   صریحاً بگو چرا (مثلاً refactor داخلی نامرئی برای کاربر).

## 8) راستی‌آزمایی — بدون آن «تمام شد» نگو

حداقلِ فضای تغییرت را اجرا و نتیجه دقیقش را گزارش کن (ن narrowترین دستورِ مرتبط):

- فرانت‌اند (در `frontend-new`): `npm run type-check`، `npm run lint`، و برای تغییر build/config: `npm run build`
- بک‌اند (در همان سرویس): `npm run type-check`، `npm run lint`، `npm run build`
- اگر `shared` تغییر کرد: اول در `shared` ‏`npm run build`، بعد type-check سرویس‌های مصرف‌کننده
- اگر چند سرویس/قرارداد تغییر کرد: `npm run build --workspaces` در `backend-new` به‌علاوه smoke دستی روت/صفحه/ایونت آسیب‌دیده
- قبل از تحویل دیف را خط‌به‌خط بازبینی کن: فایل ناخواسته؟ تغییر اتفاقی؟ خطای debug؟ حذف ناخواسته؟
- اگر چیزی قابل اجرا نبود (سرویس/DB بالا نیست، git نیست، دسترسی نیست) دقیقاً بگو چه چیزی و چرا راستی‌آزمایی نشد. موفقیت خیالی گزارش نکن.

## 9) شرایط توقف

در این موارد به‌جای حدس و ادامه‌دادن، متوقف شو، شواهد را بنویس و گزینه‌ها را بده:
تداخل با تغییرات dirty کاربر · نیاز به تغییر قرارداد/اسکیما/حذف عملکرد ·
ابهامِ تغییر‌دهنده رفتار یا داده · نبود دسترسی/سرویس لازم برای راستی‌آزماییِ تغییر پرریسک.

## 10) قالب گزارش نهایی (الزام)

```text
خلاصه: چه چیزی و چرا تغییر کرد (۱ تا ۳ خط)
ایجنت‌ها: کدام ایجنت(ها) از agency انتخاب/استفاده شد و چرا؛ یا صریحاً «مستقیم، وظیفه بدیهی» (بند ۲-ب)
فایل‌های تغییرکرده: هر فایل + دلیلش (با ارجاع file:line)
اسناد همگام‌شده: کدام سند/صفحه/راهنما به‌روز شد، یا صریحاً چرا هیچ‌کدام لازم نبود (بند ۷)
Reuse: چه کد/کامپوننت/هوک/تایپ موجودی استفاده شد؛ اگر کد جدید ساختی چرا معادل موجود نبود
دست‌نخورده‌ها: چه چیزهای مرتبطی را عمداً حفظ کردی (قرارداد‌/رفتار/فایل)
راستی‌آزمایی: دستورهای اجرا‌شده و نتیجه دقیق هرکدام؛ هرچه اجرا نشد و چرا
ریسک و برگشت: ریسک باقی‌مانده و روش rollback (مثلاً revert همان فایل‌ها)
Follow-up (انجام‌نشده): بهبودهای دیده‌شده بیرون از اسکوپ — فقط فهرست، بدون اجرا
```

پاسخ به فارسی وقتی کاربر فارسی می‌نویسد؛ کوتاه، فنی و بدون حاشیه. سؤال را با سؤال جواب نده —
اگر می‌شود با خواندن کد فهمید، بفهم و انجام بده.
