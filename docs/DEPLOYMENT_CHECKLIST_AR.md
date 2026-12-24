# DARK EMPEROR — خطوات تفعيل النشر السحابي

## ما أصبح مجهزًا في المستودع
- واجهة الموقع وملفات PWA.
- وحدة `dark-app-report.html` مع manifest مستقل.
- Cloudflare Worker في `server/` وقاعدة D1 ومigrations.
- Workflow لنشر الموقع على Cloudflare Pages.
- Workflow مستقل لتطبيق migrations ونشر Worker.

## 1) إنشاء قاعدة D1
1. افتح Cloudflare Dashboard.
2. اختر Workers & Pages ثم D1 SQL Database.
3. أنشئ قاعدة باسم `dark-emperor-db`.
4. انسخ Database ID (معرّف UUID) واحتفظ به.

## 2) إنشاء Cloudflare API Token
أنشئ API Token مخصصًا للمشروع وبصلاحيات الحساب اللازمة:
- Cloudflare Pages: Edit.
- Workers Scripts: Edit.
- D1: Edit.

لا تستخدم Global API Key. لا ترسل التوكن في المحادثة أو تضعه داخل ملفات المستودع.

## 3) إضافة GitHub Actions Secrets
افتح المستودع ثم Settings → Secrets and variables → Actions → New repository secret.
أضف الأسماء التالية كما هي:

| Secret name | القيمة |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API Token الذي أنشأته |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID من Cloudflare |
| `CLOUDFLARE_D1_DATABASE_ID` | Database ID لقاعدة `dark-emperor-db` |
| `ADMIN_API_KEY` | مفتاح عشوائي طويل لا يقل عن 32 حرفًا |

أنشئ مفتاح المدير محليًا في جهازك مثلًا باستخدام:
```bash
openssl rand -hex 32
```
أدخل الناتج مباشرة في GitHub Secret باسم `ADMIN_API_KEY`. لا ترسله هنا ولا تحفظه في HTML أو JavaScript أو Git.

## 4) تشغيل نشر الموقع
بعد إضافة أول 3 أسرار، افتح GitHub → Actions → Deploy DARK EMPEROR website to Cloudflare Pages → Run workflow.
سينشئ الـWorkflow مشروع Pages باسم `dark-emperor` إذا لم يكن موجودًا ثم ينشر ملفات الواجهة. عنوان الموقع المتوقع يكون على نطاق `pages.dev` ويظهر في سجل تشغيل الـWorkflow.

## 5) تشغيل نشر الخادم
بعد إضافة الأسرار الأربعة، افتح GitHub → Actions → Deploy DARK EMPEROR to Cloudflare → Run workflow.
سيقوم الـWorkflow بتطبيق migrations على D1، وتعيين `ADMIN_API_KEY` كـWorker encrypted secret، ثم نشر Worker.

## 6) اختبار الاتصال
بعد نجاح النشر، افتح عنوان Worker الذي يظهر في سجل النشر ثم أضف:
```
/api/health
```
النتيجة المطلوبة:
- `status: online`
- `database: connected`

إذا ظهرت `database: unavailable`، توقف وراجع D1 binding وDatabase ID ونتيجة migrations.

## 7) حدود النسخة الحالية
- واجهة DARK APP REPORT تحفظ بياناتها محليًا في المتصفح، ولم يتم ربطها بعد بمزامنة D1.
- API الحالية محمية بمفتاح مدير واحد؛ لا توجد بعد مصادقة عملاء أو موظفين أو عزل multi-tenant production.
- لا توجد بوابة دفع أو اشتراكات حقيقية.
- لا يوجد تكامل TikTok API أو إرسال بلاغات تلقائي.
- لا تدخل بيانات عملاء حقيقية قبل تنفيذ المصادقة والصلاحيات والمزامنة الآمنة ومراجعة الأمان.

## ملاحظة CORS
إعداد Worker الحالي يسمح بطلبات CORS من الواجهة باستخدام Bearer key. بعد معرفة عنوان Pages النهائي، يُفضّل استبدال `ALLOWED_ORIGIN = "*"` في `server/wrangler.toml` بعنوان موقعك الدقيق وإعادة نشر Worker.
