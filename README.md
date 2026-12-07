# 🦊 Foxy AI Developer Panel

پنل توسعه‌دهندهٔ فاکسی با رابط فارسی، تم تاریک روباهی، و یک بات مدیریتی تلگرام با استفاده از Bot API رسمی.

> **وضعیت نسخه 0.1.0:** رابط کاربری اولیه و ساختار Worker آماده است. قبل از استفاده واقعی، D1 و Worker باید در حساب خودتان پیکربندی و Deploy شوند. اعداد داشبورد نمونه‌اند و داده زنده نیستند.

## بخش‌ها
- داشبورد فارسی و واکنش‌گرا
- صفحه راهنمای بات تلگرام
- صفحه وضعیت زیرساخت و نسخه‌ها
- تنظیمات پوسته و رنگ
- Worker برای webhook تلگرام
- محدودیت ارسال برای هر چت و رعایت retry_after در پاسخ HTTP 429
- محدودسازی به یک شناسه مدیر و چت خصوصی
- نگهداری توکن فقط در Cloudflare Worker Secrets

## اجرای محلی
فایل public/index.html را در مرورگر باز کنید. صفحه به داده بیرونی وابسته نیست.

## استقرار در Cloudflare Workers
1. از داشبورد Cloudflare یک D1 Database با نام foxy-ai-developer-panel بسازید.
2. شناسه D1 را بردارید و در wrangler.jsonc جایگزین REPLACE_WITH_YOUR_D1_DATABASE_ID کنید.
3. از محیط توسعه دارای Wrangler اجرا کنید:
   - npx wrangler d1 migrations apply foxy-ai-developer-panel --remote
   - npx wrangler secret put MANAGER_BOT_TOKEN
   - npx wrangler secret put WEBHOOK_SECRET
   - مقدار ADMIN_CHAT_ID و PANEL_URL را در تنظیمات Worker ثبت کنید.
   - npx wrangler deploy
4. MANAGER_BOT_TOKEN باید توکن یک باتی باشد که خودتان از BotFather ساخته‌اید. توکن را در GitHub، HTML، چت تلگرام یا پیام این گفتگو قرار ندهید.

## تنظیم webhook تلگرام
پس از Deploy، از یک محیط امن مدیریتی و با متغیرهای محیطی محرمانه، متد رسمی setWebhook را فراخوانی کنید. پارامتر url باید نشانی HTTPS مربوط به Worker به‌همراه /telegram/webhook باشد و مقدار secret_token دقیقاً همان WEBHOOK_SECRET باشد. allowed_updates را به message محدود کنید. توکن را در history ترمینال یا خروجی لاگ چاپ نکنید.

## فرمان‌های بات
- /start
- /help
- /panel
- /status

بات فقط به ADMIN_CHAT_ID در چت خصوصی پاسخ می‌دهد. این نسخه توکن بات‌های دیگر را از طریق پیام نمی‌گیرد و پنل‌های اشخاص دیگر را خودکار ایجاد نمی‌کند.

## خطاها، محدودیت نرخ و ایمنی
- پاسخ 429 و parameters.retry_after ثبت می‌شود و ارسال تا پایان دوره انتظار متوقف خواهد شد.
- پاسخ 403 برای آن چت باعث توقف ارسال مجدد می‌شود.
- هیچ تلاش برای دور زدن محدودیت نرخ، بن، مسدودسازی یا قوانین تلگرام وجود ندارد.
- «خطای ۱۱» به‌تنهایی کد استاندارد مشخصی برای بن در Telegram Bot API نیست؛ برای تشخیص، متن کامل خطا و مسیر Bot API یا MTProto لازم است.
- از UserBot، نشست حساب شخصی، ارسال انبوه، تعویض حساب برای ادامه پس از محدودیت یا دور زدن ban استفاده نمی‌شود.

## Secrets و حریم خصوصی
هیچ توکن یا رمز واقعی نباید در فایل‌های مخزن ثبت شود. از Cloudflare Worker Secrets استفاده کنید. لاگ‌ها نباید حاوی توکن، URL کامل Bot API یا متن پیام کاربران باشند.

## انتشار نسخه‌ها
در مخزن، به بخش Actions → Foxy Panel Release → Run workflow بروید و شماره نسخه سه‌قسمتی مانند 0.1.0 را وارد کنید. گردش‌کار یک تگ foxy-panel-vX.Y.Z می‌سازد و ZIP همان نسخه را در GitHub Releases منتشر می‌کند.


## انتشار خودکار روی Cloudflare
برای اجرای گردش‌کار Deploy، در GitHub به Settings → Secrets and variables → Actions بروید و این دو Repository Secret را بسازید:
- CLOUDFLARE_API_TOKEN با دسترسی‌های لازم برای Workers و D1
- CLOUDFLARE_ACCOUNT_ID شناسه حساب Cloudflare

سپس یک D1 با نام foxy-ai-developer-panel بسازید، شناسه آن را در wrangler.jsonc وارد کنید و از بخش Workers & Pages، مقادیر MANAGER_BOT_TOKEN و WEBHOOK_SECRET را به‌عنوان Secret و ADMIN_CHAT_ID و PANEL_URL را به‌عنوان Variable تنظیم کنید. در پایان از Actions → Deploy Foxy Panel to Cloudflare → Run workflow را اجرا کنید. قبل از آن مطمئن شوید که D1 و مقادیر Secret واقعاً آماده‌اند.

## ساختار
- public/index.html رابط داشبورد
- worker/index.js webhook و فرمان‌های بات
- migrations/0001_init.sql جدول کنترل نرخ ارسال
- wrangler.jsonc تنظیمات Cloudflare
- .github/workflows/release.yml انتشار نسخه
- .github/workflows/deploy-cloudflare.yml استقرار دستی روی Cloudflare
- CHANGELOG.md یادداشت تغییرات
