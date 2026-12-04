# رفع خطای «Could not load CAPTCHA» روی VPS

## ریشه مشکل (تأییدشده)
`backend-new/shared/middleware/https-enforcement.middleware.ts` در حالت production هر درخواستی که
`x-forwarded-proto` آن دقیقاً `https` نباشد را ریدایرکت می‌کند:

```ts
if (!isInternalHost && xForwardedProto !== 'https' && xForwardedProto !== 'https,http') {
  return res.redirect(`https://${req.hostname}${req.url}`);
}
```

مشکل: فراخوانی‌های داخلی service-to-service (gateway→auth-service) و تست `wget` این هدر را
نمی‌فرستند، پس `xForwardedProto === undefined` شده و middleware به
`https://api-gateway/auth/captcha` (هاست داخلی بدون TLS) ریدایرکت می‌کند →
`connection refused`/hang → مرورگر با `timeout of 15000ms exceeded` مواجه می‌شود →
`Captcha.tsx:59` پیام «Could not load CAPTCHA» را نشان می‌دهد.

تأیید:
- `docker exec a1-web wget http://api-gateway:3000/auth/captcha` → `302 Location: https://api-gateway/auth/captcha` سپس `Connection refused`.
- تست داخلی gateway به `localhost:3000` (Host=localhost) → `200` + SVG (چون isInternalHost بود).
- مرورگر روی `http://5.202.19.41` (HTTP خام) بود.

## راه‌حل

### ۱) اصلاح دائمی middleware (فایل: backend-new/shared/middleware/https-enforcement.middleware.ts)
منطق را به‌گونه‌ای تغییر بده که فقط وقتی ریدایرکت کند که لبه (nginx) صراحتاً `http` گزارش داده؛
هدر غایب = فراخوانی داخلی ⇒ بدون ریدایرکت.

```ts
import { Request, Response, NextFunction } from 'express';

const httpsEnforcementMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (process.env.NODE_ENV === 'production') {
    const xForwardedProto = req.headers['x-forwarded-proto'];
    // فقط وقتی ریدایرکت کن که پروتکل صریحاً http باشد.
    // هدر غایب یعنی ترافیک داخلی service-to-service → هرگز ریدایرکت نکن.
    if (xForwardedProto === 'http') {
      return res.redirect(301, `https://${req.hostname}${req.originalUrl}`);
    }
  }
  next();
};

export default httpsEnforcementMiddleware;
```

توضیح: nginx در لبه، HTTP را خودش با `301` به HTTPS می‌برد (server بلوک پورت ۸۰). پس
gateway/auth-service هرگز ترافیک HTTP واقعی لبه را نمی‌بینند؛ این middleware فقط باید
ترافیک داخلی (بدون هدر) را عبور دهد.

### ۲) دسترسی درست به سایت (تأیید فوری، بدون rebuild)
از `https://mya1.ir` استفاده کن، نه `http://<IP>`. مسیر HTTPS روی nginx هدر
`X-Forwarded-Proto: https` را ست می‌کند و کل زنجیره `200` برمی‌گرداند (تست ۲ این را ثابت کرد).
این یک workaround است؛ fix دائمی همان بند ۱ است.

### ۳) اعمال تغییر روی VPS (بیلد مجدد ایمیج، چون source mount نشده)
```bash
cd /opt/a1/infrastructure/vps
docker compose -f docker-compose.prod.yml build a1-backend
docker compose -f docker-compose.prod.yml up -d api-gateway auth-service
```

## اعتبارسنجی
```bash
# الف) نباید دیگر 302 بدهد؛ باید 200 + SVG + X-Captcha-Id باشد
docker exec a1-web sh -c 'wget -S -O- http://api-gateway:3000/auth/captcha 2>&1 | head -15'

# ب) از طریق nginx
curl -ik --resolve mya1.ir:443:127.0.0.1 https://mya1.ir/auth/captcha | head -15

# ج) مرورگر: DevTools → Network → /auth/captcha باید 200 باشد و تصویر CAPTCHA نمایش داده شود.
```

## ملاحظات جانبی (غیرمرتبط با خطا)
- هشدار CSP برای فونت `fonts.googleapis.com` (style-src) فقط cosmetic است و ربطی به CAPTCHA ندارد.
- هشدار `vm.overcommit_memory` در Redis صرفاً توصیه‌ی سیستم‌عامل است.