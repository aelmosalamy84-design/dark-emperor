# DARK EMPEROR — خطوات تفعيل الخادم والربط

هذه الخطوات هي الحد الفاصل بين ملفات المشروع المنشورة على GitHub وبين Backend يعمل فعليًا. لا تعتبر الخدمة متصلة قبل نجاح اختبار الصحة وظهور قاعدة البيانات connected.

## 1) إعداد D1 مرة واحدة

من Cloudflare Dashboard افتح Workers & Pages ثم D1 SQL Database وأنشئ قاعدة باسم `dark-emperor-db`. انسخ Database ID وضعه بدل `REPLACE_WITH_D1_DATABASE_ID` في `server/wrangler.toml`.

## 2) نشر قاعدة البيانات

افتح Terminal داخل مجلد `server` في المستودع ثم نفّذ:

```bash
npx wrangler d1 migrations apply dark-emperor-db --remote
```

راجع أن Migration رقم `0001_init.sql` تم تطبيقها بنجاح.

## 3) إضافة مفتاح المدير ونشر Worker

أنشئ قيمة طويلة وعشوائية لمفتاح المدير، ثم نفّذ داخل مجلد `server`:

```bash
npx wrangler secret put ADMIN_API_KEY
npx wrangler deploy
```

ألصق قيمة المفتاح في موجه Wrangler فقط. لا تضعها في GitHub أو ملفات المشروع أو صور الشاشة أو رسائل المحادثة.

## 4) اختبار الخدمة

افتح عنوان Worker الذي يظهر بعد النشر وأضف إليه:

```
/api/health
```

النتيجة المطلوبة:
- `status: online`
- `database: connected`

إذا ظهرت `database: unavailable` فتوقف وراجع D1 binding وDatabase ID وتطبيق migration.

## 5) ربط مركز القيادة

افتح مركز القيادة `command-center.html` بعد نشر الواجهة، وفي بطاقة **ربط DARK EMPEROR CORE API**:
1. ضع عنوان Worker الخاص بـ `dark-emperor-core`.
2. اضغط **فحص الاتصال**.
3. أدخل `ADMIN_API_KEY` في خانة المفتاح واضغط **تحميل ملخص الإدارة**.

المفتاح يبقى في ذاكرة الصفحة فقط ولا تحفظه في المتصفح. امسح الخانة وأغلق الصفحة بعد الانتهاء. لا تستخدم لوحة الإدارة مع عملاء حقيقيين قبل إضافة تسجيل دخول وصلاحيات مستخدمين ومراجعة أمنية.

## ملاحظة نشر الواجهة

ملفات مركز القيادة موجودة في جذر المستودع. تأكد أن إعداد Cloudflare Pages/Workers Static Assets ينشر ملفات الجذر، وأن `command-center.html` متاح على نفس النطاق المتوقع. إعداد Worker API مستقل عن نشر الواجهة.

## ما لا يزال غير مفعّل

- تسجيل الدخول وOAuth للعملاء.
- بوابة الدفع والاشتراكات الفعلية.
- موصلات TikTok أو مصادر البيانات.
- بوت Telegram والـWebhook.
- تشغيل وكيل AI أو تنفيذ تغييرات تلقائيًا.

كل هذه عناصر لاحقة؛ لا تعرضها للعملاء على أنها تعمل قبل تنفيذها واختبارها.
