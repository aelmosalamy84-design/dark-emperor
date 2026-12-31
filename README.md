# DARK EMPEROR — Foundation Build

## ما الذي تم تسليمه؟
- واجهة عربية RTL متجاوبة ومهيأة للهاتف والكمبيوتر.
- تعمل كتطبيق ويب تقدمي PWA ويمكن إضافتها للشاشة الرئيسية عند نشرها عبر HTTPS.
- وضع تضمين داخل لوحة المشروع: افتح `index.html?embed=1` داخل iframe.
- وحدات تأسيسية: Social Intelligence، Global Search، Business Intelligence، Phone Intelligence، Report Engine، Admin & Subscriptions.
- حفظ عداد التقارير محليًا في المتصفح، وطباعة/حفظ البطاقة كـ PDF.
- Service Worker للتشغيل الأساسي دون اتصال بعد أول زيارة.

## التشغيل
افتح `index.html` للمعاينة. خصائص PWA والتخزين المؤقت تحتاج استضافة HTTPS مثل Cloudflare Pages.

## الحالة التقنية
هذه نسخة Frontend تأسيسية فقط. لا تحتوي حتى الآن على Backend أو قاعدة بيانات مركزية أو تسجيل دخول أو API حقيقية أو اشتراكات مدفوعة. لا تعرض نتائج بحث حقيقية. لا تضع مفاتيح API في الواجهة الأمامية. الخطوة التالية هي إنشاء Backend آمن وربط مزودين رسميين/مرخصين، مع صلاحيات وسجل تدقيق وتشفير.


## DARK APP REPORT — case management MVP
- Open `dark-app-report.html` for the Arabic-first case and evidence workspace.
- Homepage link added in `index.html`.
- Scope and production limitations: `docs/DARK_APP_REPORT_MVP_AR.md`.

## DARK EMPEROR Executive Command Center
- New responsive owner dashboard: `command-center.html`.
- Includes navigation for Social Growth, Data Intelligence, Reports, AI Engineer, Sources, and Admin.
- Interactive local demo controls are clearly labeled; no external APIs, live account data, or production backend are implied.
- Open `command-center.html` directly or use the entry link from `index.html`.


## DARK AI ENGINEER
- Engineering workflow, permission boundaries, security requirements, and implementation roadmap: `docs/AI_ENGINEER_OPERATING_MODEL_AR.md`.


## Independent workspaces and command orchestration
- Every main sector opens in its own browser tab through `workspace.html?module=<name>`.
- The command center includes **تشغيل الكل** to open the six workspaces and coordinate a sequential local readiness pass over a same-origin BroadcastChannel.
- Each workspace returns a task result to the command center; missing tabs, blocked pop-ups, or timeouts are reported instead of being marked successful.
- Current orchestration is browser-local and demonstrative: it does not yet execute remote API jobs, deploy code, fetch TikTok data, or submit reports. Those require the deployed backend, authenticated connectors, and explicit owner approval for production actions.


## Durable job queue API (MVP)
- Authenticated endpoints to enqueue, inspect, and cancel queued jobs are available under `/api/admin/jobs`.
- D1 migration: `server/migrations/0002_job_queue_indexes.sql`.
- API contract and limits: `docs/JOB_QUEUE_API_AR.md`.
- This is persistent job intake only: no worker/consumer executes queued jobs yet; no TikTok reporting is automated.


## التنقل الموحد
- تمت إضافة `portal-nav.js` كشريط تنقل موحد يربط الصفحة الرئيسية ومركز القيادة ولوحة الإدارة ومركز البلاغات ومساحة المهندس.
- يتم تحميل الشريط في صفحات الوحدات، ويُنسخ ضمن حزمة Cloudflare Pages بواسطة Workflow النشر.
- هذا الربط يوحّد الوصول بين الواجهات، ولا يعني أن التخزين المحلي أصبح قاعدة بيانات مشتركة أو أن محرك AI أصبح متصلًا.


## DARK CONTROL CENTER — integrated module
- Open `dark-control-center.html` directly or from the main `index.html` homepage.
- This is a module inside the existing DARK EMPEROR repository; no separate Replit project was created.
- Current module stores links, review cards, and draft text in browser-local storage. Shared authentication, central D1 persistence, and live TikTok/provider APIs are not connected yet.
