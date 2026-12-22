# ربط لوحتي البلاغات — DARK EMPEROR CORE

## القرار المعماري
- الخادم الموحد: `server/src/index.ts` (DARK EMPEROR CORE).
- قاعدة البيانات الوحيدة: D1 باسم `dark-emperor-db`.
- جدول `reports` واحد يخدم لوحتين عبر `board_key`:
  - `dark_emperor`
  - `dark_reports_pro`
- مصادر البيانات تُقرأ من `data_sources` نفسها؛ لا توجد قاعدة منفصلة أو نسخ بيانات بين اللوحتين.
- كل إنشاء سجل يكتب حدثاً في `audit_events`.

## مسارات الإدارة الجديدة
كل المسارات التالية محمية بمفتاح `ADMIN_API_KEY`:
- `GET /api/admin/reports?board=dark_emperor`
- `GET /api/admin/reports?board=dark_reports_pro`
- `POST /api/admin/reports` بجسم JSON يحتوي `board`, `reportType`, `subjectRef`، وحقولاً اختيارية `customerId`, `result`.
- `GET /api/admin/sources`

## الترحيل
نفّذ `server/migrations/0002_shared_report_boards.sql` على قاعدة D1 نفسها بعد ترحيل `0001_init.sql`.

## حدود الجاهزية
رفع هذه التعديلات إلى GitHub لا ينشر Worker ولا ينفذ ترحيل D1 تلقائياً. لا تزال الواجهتان بحاجة إلى ربط API بمصادقة عميل آمنة قبل الاستخدام العام. لا تضع `ADMIN_API_KEY` في HTML أو JavaScript بالمتصفح. مصادر TikTok الخارجية لا تُعد متصلة لمجرد تسجيلها في جدول المصادر؛ يجب تفعيل كل موصل رسمي/مرخص واختباره منفرداً.
