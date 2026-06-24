# Build Commands Reference

## برای VPS:

```bash
# روش 1: استفاده از smart build (پیشنهادی)
npm run build:smart

# روش 2: استفاده از VPS-specific build
npm run build:vps

# روش 3: دستی تنظیم environment
NODE_ENV=production npm run build
```

## برای Development:

```bash
# Build برای development
npm run build:dev

# یا
NODE_ENV=development npm run build
```

## تشخیص مشکل:

اگر هنوز از localhost استفاده می‌کند:

1. مطمئن شوید که از دستور درست استفاده می‌کنید
2. فایل `.env.production` وجود داشته باشد
3. بررسی کنید که NODE_ENV=production تنظیم شده باشد

## بررسی build شده:

```bash
# مشاهده محتویات build
grep -r "localhost" build/ 2>/dev/null || echo "No localhost found"
grep -r "45.84.156.110" build/ 2>/dev/null || echo "No VPS address found"
```
