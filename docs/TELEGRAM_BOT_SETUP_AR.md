# إعداد بوت DARK REPORTS على Telegram

## الوظيفة
- يستقبل Telegram Webhook محميًا.
- الأمر `/start` يعرض تعليمات الاستخدام.
- الأمر `/new https://...` ينشئ مسودة في جدول البلاغات داخل D1.
- لا يرسل بلاغات إلى TikTok ولا ينفذ إجراءات جماعية أو آلية.

## الأسرار
من مجلد server نفّذ:
```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```
لا تضع هذه القيم في GitHub أو ملفات الواجهة.

## تسجيل Webhook
بعد نشر Worker:
```bash
curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -H "content-type: application/json" \
  -d '{"url":"https://YOUR-WORKER-DOMAIN/api/bot/telegram","secret_token":"YOUR_WEBHOOK_SECRET"}'
```

## قبل التشغيل الحي
1. إنشاء D1 باسم dark-emperor-db وضبط database_id الحقيقي في wrangler.toml.
2. تطبيق migrations بالترتيب.
3. ضبط ADMIN_API_KEY وأسرار Telegram.
4. نشر Worker واختبار /api/health ثم Webhook.
