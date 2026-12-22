# تشغيل DARK EMPEROR CORE على Cloudflare

هذا الدليل ينقل المشروع من ملفات GitHub إلى Worker وقاعدة D1. لا تعتبر الخدمة منشورة حتى تنجح الترحيلات واختبار الصحة.

## 1) المتطلبات
- Node.js وnpm على الكمبيوتر.
- حساب Cloudflare وصلاحية Workers وD1.
- مستودع المشروع محلياً أو نسخة منه.
- لا تضع أي Secret في GitHub أو ملفات HTML أو JavaScript.

## 2) إنشاء قاعدة D1
من مجلد `server` نفّذ:

```bash
npx wrangler login
npx wrangler d1 create dark-emperor-db
```

انسخ `database_id` الذي تعرضه Cloudflare، ثم استبدل القيمة التجريبية `REPLACE_WITH_D1_DATABASE_ID` في `wrangler.toml`. لا تخترع هذا المعرّف ولا تستخدم معرّف قاعدة أخرى.

## 3) تطبيق ترحيلات قاعدة البيانات
من مجلد `server`:

```bash
npx wrangler d1 migrations apply dark-emperor-db --remote
```

يجب أن تُطبّق الترحيلات بالترتيب: 0001 ثم 0002 ثم 0003 ثم 0004. إذا ظهر خطأ، أوقف النشر ولا تتجاوز الترحيل الفاشل.

## 4) ضبط الأسرار
من مجلد `server` أضف القيم السرية تفاعلياً:

```bash
npx wrangler secret put ADMIN_API_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

استخدم مفتاحاً عشوائياً قوياً لـ `ADMIN_API_KEY` وسراً عشوائياً مستقلاً لـ `TELEGRAM_WEBHOOK_SECRET`. لا ترسل هذه القيم في المحادثة ولا تضعها في الواجهة الأمامية.

## 5) ضبط أصل الواجهة
حدّث `ALLOWED_ORIGIN` في `wrangler.toml` إلى أصل الموقع الفعلي الذي سيستضيف واجهة التقارير، مثل نطاق Cloudflare Pages الذي تملكه. لا تضع مسار صفحة داخل قيمة الأصل. إذا كانت الواجهة ستعمل على أكثر من نطاق، يلزم تنفيذ قائمة سماح صريحة في الخادم بدلاً من قيمة واحدة.

## 6) النشر
بعد نجاح الترحيلات وضبط الإعدادات:

```bash
npx wrangler deploy
```

احتفظ بعنوان Worker الذي تعرضه Cloudflare.

## 7) اختبار الصحة
افتح:

```
https://WORKER_HOST/api/health
```

النتيجة المطلوبة تتضمن `status: online` و`database: connected`. إذا كانت قاعدة البيانات `unavailable` فلا تعتبر النشر مكتملاً.

## 8) ربط Telegram webhook
بعد النشر، اضبط Webhook من BotFather/Telegram باستخدام عنوان:

```
https://WORKER_HOST/api/bot/telegram
```

يجب إرسال `TELEGRAM_WEBHOOK_SECRET` في حقل `secret_token` عند ضبط Webhook، وأن يطابق السر الذي أُدخل في Cloudflare. لا تضع Bot Token في رابط عام أو سجل أو لقطة شاشة.

## 9) حدود النسخة الحالية — مهمة
- واجهة `reports/index.html` تحفظ المسودات محلياً في المتصفح حالياً؛ لم يتم ربطها بعد بقاعدة D1.
- واجهات `/api/admin/*` محمية بمفتاح إداري. لا تضع `ADMIN_API_KEY` في HTML أو JavaScript ولا تجعل المتصفح يستدعي هذه المسارات مباشرة.
- يلزم إضافة تسجيل دخول وصلاحيات مستخدمين آمنة قبل فتح البيانات المركزية للعملاء أو بيع الاشتراكات.
- Telegram ينشئ مسودات ويضيف وصفاً للمراجعة البشرية فقط. لا يرسل بلاغات إلى TikTok.
- ربط الحسابات الوكيلة مشروط بتفويض موثق، وحالة الربط `review_only`. الإرسال النهائي يدوي من صاحب الحساب أو العميل عبر قنوات TikTok الرسمية.
- لا يوجد تكامل موثق هنا لإرسال بلاغات Community Guidelines عبر API عامة من TikTok.

## قائمة التحقق قبل إعلان التشغيل
- [ ] استبدال D1 database_id بمعرّف حقيقي.
- [ ] نجاح جميع الترحيلات الأربع على D1 remote.
- [ ] ضبط الأسرار الثلاثة كـ Cloudflare secrets.
- [ ] ضبط ALLOWED_ORIGIN على نطاق الواجهة الحقيقي.
- [ ] نجاح نشر Worker.
- [ ] ظهور `database: connected` في /api/health.
- [ ] اختبار Telegram /start و/new و/describe على مسودة تجريبية.
- [ ] إضافة مصادقة مستخدمين قبل ربط واجهة العملاء بواجهات الإدارة.
