# DARK EMPEROR — Job Queue API (MVP)

هذه الطبقة تضيف طابور مهام دائمًا في D1 باستخدام جدول `jobs` الموجود في الترحيل الأول.

## المصادقة
كل مسارات الإدارة تتطلب:
`Authorization: Bearer <ADMIN_API_KEY>`

لا ترسل المفتاح إلى الواجهة العامة أو تحفظه في تطبيق الهاتف. استخدمه من خادم موثوق فقط.

## إنشاء مهمة
`POST /api/admin/jobs`

مثال:
```json
{
  "jobType": "public_profile_analysis",
  "input": { "profileUrl": "https://www.tiktok.com/@example" }
}
```

الأنواع المقبولة حاليًا:
- `public_profile_analysis`
- `data_import_validate`
- `report_draft_prepare`
- `source_health_check`

تُحفظ المهمة بحالة `queued` ويُسجل الحدث في `audit_events`. الحد الأقصى لحجم JSON المدخل 12,000 حرف.

## قراءة المهام
- `GET /api/admin/jobs` — آخر 200 مهمة.
- `GET /api/admin/jobs?status=queued` — التصفية حسب الحالة.

الحالات المعروفة: `queued`, `running`, `completed`, `failed`, `cancelled`.

## إلغاء مهمة
`POST /api/admin/jobs/{id}/cancel`

يمكن إلغاء المهام التي ما زالت `queued` فقط.

## حدود التنفيذ الحالية
هذه الخطوة تنشئ سجل طابور دائمًا وتتيح قراءته وإلغاءه. لا يوجد مستهلك Queue أو Cloudflare Queues binding بعد، لذلك لا تبدأ المهام تلقائيًا ولا تدّعي اكتمال تحليل TikTok أو استيراد البيانات. لا بد من إضافة عامل تنفيذ منفصل، والتحقق من مصادر البيانات المصرح بها، وتحديث الحالة والنتيجة بعد التنفيذ. لا ترسل بلاغات TikTok آليًا؛ تجهيز المسودات يظل للمراجعة البشرية.
