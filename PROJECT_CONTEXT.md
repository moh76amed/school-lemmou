# SchoolLemmou — سياق المشروع

## 📌 معلومات أساسية
- **الاسم:** SchoolLemmou
- **المالك:** Mohamed Lemmou
- **الهدف:** نظام ذكي لتوليد التوقيت المدرسي للمؤسسات التربوية الجزائرية
- **الفئة:** ابتدائي + متوسط + ثانوي (عام وخاص)
- **المرحلة الحالية:** اختبار الاتصال بقاعدة البيانات

## 🛠️ التقنيات
- **Frontend:** React 19 + TypeScript + Vite 8
- **Backend:** Supabase (PostgreSQL)
- **Linter:** Oxlint
- **Editor:** VS Code على Windows
- **Terminal:** PowerShell

## 🔗 روابط مهمة
- **Supabase URL:** https://sgczpwzsparsqcusaxmw.supabase.co
- **Supabase Project:** SchoolLemmou
- **Organization:** LEMMOU-Ark
- **Local Dev:** http://localhost:5174

## 💻 أوامر أساسية
```bash
npm run dev          # تشغيل السيرفر
npm install <pkg>    # تثبيت مكتبة
npm run build        # بناء للإنتاج
dir *.md             # عرض ملفات markdown
## 👥 الأدوار والصلاحيات

# SchoolLemmou — سياق المشروع

## 📌 معلومات أساسية
- **الاسم:** SchoolLemmou
- **المالك:** Mohamed Lemmou
- **الهدف:** نظام ذكي لتوليد التوقيت المدرسي للمؤسسات التربوية الجزائرية
- **الفئة:** ابتدائي + متوسط + ثانوي (عام وخاص)
- **المرحلة الحالية:** اختبار الاتصال بقاعدة البيانات ✅

## 🛠️ التقنيات
- **Frontend:** React 19 + TypeScript + Vite 8
- **Backend:** Supabase (PostgreSQL)
- **Linter:** Oxlint
- **Editor:** VS Code على Windows
- **Terminal:** PowerShell

## 🔗 روابط مهمة
- **Supabase URL:** https://sgczpwzsparsqcusaxmw.supabase.co
- **Supabase Project:** SchoolLemmou
- **Organization:** LEMMOU-Ark
- **Local Dev:** http://localhost:5174

## 💻 أوامر أساسية

```bash
npm run dev          # تشغيل السيرفر
npm install <pkg>    # تثبيت مكتبة
npm run build        # بناء للإنتاج
dir *.md             # عرض ملفات markdown

## 🆕 تحديثات جلسة 9/10/2026 (صباحًا):

### قاعدة البيانات:
- [x] إضافة `school_id` لـ 7 جداول (subjects, classes, teachers, subject_hours, breaks, rooms, timetable_entries)
- [x] ربط 11 مادة بـ "متوسطة الأمير عبد القادر"
- [x] منح صلاحيات GRANT + RLS لـ subjects, classes, teachers

### الواجهات المنجزة:
- [x] `SchoolsList.tsx` — إدارة المؤسسات
- [x] `AddSchoolForm.tsx` — إضافة مؤسسة
- [x] `EditSchoolForm.tsx` — تعديل/حذف/تعطيل مؤسسة
- [x] `SchoolDataPage.tsx` — صفحة بيانات المؤسسة (مع Tabs)
- [x] `Layout.tsx` — أضفت عنصر "بيانات المؤسسة"
- [x] `App.tsx` — ربط كل الصفحات

### المؤسسات في قاعدة البيانات:
1. مخرف عمر (ابتدائي — البويرة)
2. متوسطة الأمير عبد القادر (متوسط — الجزائر) ← لها 11 مادة
3. مدرسة الجزائري (ثانوي — الجزائر)

### 🔴 الخطوة التالية:
- [ ] إصلاح GRANT لـ subjects (قيد التنفيذ)
- [ ] نموذج إضافة مادة جديدة
- [ ] نموذج تعديل/حذف مادة
- [ ] تبويبة الأقسام
- [ ] تبويبة الأساتذة

## 📅 جلسة 9/10/2026 (بعد الجمعة)

### ✅ ما أُنجز:

#### المصادقة والنظام:
- [x] تسجيل الدخول بـ Supabase Auth
- [x] الأدوار (super_admin, school_admin, teacher)
- [x] `is_super_admin()` دالة تتجاوز RLS بأمان
- [x] `.env` + `.gitignore` لحماية المفاتيح

#### إدارة المؤسسات (CRUD كامل):
- [x] `SchoolsList.tsx` — قائمة المؤسسات
- [x] `AddSchoolForm.tsx` — إضافة مؤسسة
- [x] `EditSchoolForm.tsx` — تعديل + حذف + تعطيل
- [x] 3 مؤسسات تجريبية (ابتدائي، متوسط، ثانوي)

#### إدارة المواد (CRUD كامل):
- [x] `AddSubjectForm.tsx` — إضافة مادة
- [x] `EditSubjectForm.tsx` — تعديل + حذف مادة
- [x] `SchoolDataPage.tsx` — صفحة مركزية مع Tabs
- [x] 12 مادة مربوطة بـ "متوسطة الأمير عبد القادر"
- [x] عزل Multi-Tenant عبر `school_id`

#### Git/GitHub:
- [x] ربط المشروع بـ GitHub (Private repo)
- [x] أول commits مرفوعة

### 🎯 الخطوة التالية:
- [ ] تبويبة **الأقسام** (`classes`)
- [ ] تبويبة **الأساتذة** (`teachers`)
- [ ] ربط الأساتذة بالمواد (`teacher_subjects`)
- [ ] ثم **محرّك التوليد** 🧠

### 📝 ملاحظات تقنية مهمة:
- كل جدول جديد يحتاج: `GRANT` + `POLICY` + `GRANT ON SEQUENCES`
- `school_id` مضاف لكل الجداول المرتبطة بمؤسسة
- `profiles` مربوط بـ `schools` عبر `school_id`
- دالة `is_super_admin()` ضرورية لتفادي infinite recursion في RLS

### 🌿 Git Workflow:
بعد كل ميزة، نفّذ (كل أمر وحده):


## 📅 جلسة 9/10/2026 (مساءً - بعد الجمعة)

### ✅ ما أُنجز:

#### إدارة الأقسام (Classes):
- [x] `AddClassForm.tsx` — إضافة قسم مع معاينة الاسم تلقائيًا
- [x] `ClassesTab` — عرض الأقسام (اسم، مستوى، ذكور، إناث، مجموع)
- [x] صيغة الاسم: `[المستوى] [رقم الفوج]` (مثال: `السنة الأولى ابتدائي 1`)
- [x] قسمان تجريبيان في "متوسطة الأمير عبد القادر"

#### إدارة الأساتذة (Teachers):
- [x] تحديث جدول `teachers`:
  - `contract_type` (permanent/contract/vacation)
  - `min_hours_per_week`, `max_hours_per_week`, `max_hours_per_day`
  - `is_teacher`
- [x] `id` أصبح له `DEFAULT gen_random_uuid()`
- [x] `AddTeacherForm.tsx` — نموذج متكامل:
  - اللقب أولًا، الاسم ثانيًا
  - نوع التوظيف (3 خيارات)
  - الحجم الساعاتي (min/max week + max day)
  - المواد (checkboxes مع ألوان)
- [x] `TeachersTab` — عرض الأساتذة:
  - الاسم واللقب (اللقب أولًا)
  - نوع التوظيف (badge ملون: 🟢 دائم، 🟡 متعاقد، 🔵 استخلاف)
  - المواد (badges بألوانها)
  - الساعات الأسبوعية
  - الهاتف
- [x] أستاذ تجريبي: **بن علي محمد** (دائم، اللغة العربية، 11-30 ساعة)

#### قاعدة البيانات (تحديثات):
- [x] GRANT + RLS لـ `teacher_subjects`
- [x] GRANT + RLS لـ `teachers`
- [x] `GRANT USAGE, SELECT ON ALL SEQUENCES` (احتياطي)
- [x] `ALTER DEFAULT PRIVILEGES` للـ sequences المستقبلية
- [x] `teachers.id` له DEFAULT تلقائي

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Add Classes management`
  - `Add Teachers management`

### 🎯 الخطوة التالية:
- [ ] `EditTeacherForm.tsx` (تعديل/حذف أستاذ)
- [ ] تحديث `TeachersTab` بزر تعديل
- [ ] `EditClassForm.tsx` (تعديل/حذف قسم)
- [ ] تبويبة الإعدادات
- [ ] ثم **محرّك التوليد** 🧠

### 📝 ملاحظات تقنية:
- كل جدول جديد = `GRANT` + `POLICY` + (إذا فيه SERIAL/UUID DEFAULT) `GRANT ON SEQUENCES`
- `teachers.id` كان يحتاج `DEFAULT gen_random_uuid()`
- `teacher_subjects` المفتاح الأساسي مركب (لا يحتاج id)
- ترتيب العرض: **اللقب قبل الاسم** (الثقافة الجزائرية)
- `schoolType` قد يظهر تحذير — سُنستخدمه لاحقًا لفلترة المستويات

### 📁 الملفات الجديدة في هذه الجلسة:

## 📅 جلسة 9/10/2026 (الليل) — إدارة متقدمة

### ✅ ما أُنجز:

#### إدارة الأساتذة (كاملة):
- [x] `AddTeacherForm.tsx` — إضافة أستاذ:
  - اللقب أولًا، الاسم ثانيًا
  - نوع التوظيف (دائم/متعاقد/استخلاف)
  - الحجم الساعاتي (min/max week + max day)
  - المواد (checkboxes مع ألوان)
- [x] `EditTeacherForm.tsx` — تعديل + حذف
- [x] `TeachersTab` — عرض الأساتذة مع badges ملونة
- [x] `teachers.id` له `DEFAULT gen_random_uuid()`

#### الحجم الساعي (كامل):
- [x] `SubjectHoursTab.tsx` — جدول Grid (المواد × المستويات)
- [x] فلترة المستويات حسب طور المؤسسة
- [x] حفظ + قراءة من `subject_hours`

#### إدارة الفسح (كاملة):
- [x] جدولان جديدان:
  - `break_groups` (فسحة/غداء)
  - `break_group_classes` (ربط بأقسام)
- [x] `BreakManager.tsx`:
  - إضافة فسحة (نوع/وقت/يوم/أقسام)
  - تعديل + حذف
  - ربط بأقسام محددة أو "كل الأقسام"

#### إدارة الشعب (Tracks — للمرحلة الثانوية):
- [x] جدول `tracks` جديد:
  - `school_id`, `level_id`, `name`, `code`, `color`
- [x] عمود `classes.track_id` (ربط القسم بالشعبة)
- [x] `AddTrackForm.tsx` — إضافة شعبة:
  - فلترة ذكية: مستويات الثانوي فقط
- [x] `TracksTab` — عرض الشعب
- [x] 7 تبويبات في `SchoolDataPage`:
  - 📚 المواد | 🎓 الأقسام | 🎯 الشعب | 👨‍🏫 الأساتذة | ⏱️ الحجم الساعي | ☕ الفسح | ⚙️ الإعدادات

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Add EditTeacherForm`
  - `Add SubjectHoursTab`
  - `Add BreakManager`
  - `Add Tracks management`

### 🎯 الخطوة التالية:
- [ ] تحديث `AddClassForm` لدعم الشعب (للثانوي)
- [ ] ربط الأقسام بالشعب
- [ ] ثم ملء بيانات "مدرسة العباقرة" (ثانوي)
- [ ] ثم **محرّك التوليد** 🧠

### 📝 ملاحظات تقنية مهمة:
- جدول `tracks` جديد لإدارة الشعب (مرن لكل مؤسسة)
- `classes.track_id` يشير إلى شعبة (للثانوي فقط)
- الفسح نوعان: `break` (فسحة) / `lunch` (غداء)
- مستويات الفسح: 38 خانة × 15 دقيقة (08:00 → 17:30)
- الحجم الساعي: Grid تفاعلي (input لكل خلية)
- كل جدول جديد = `GRANT` + `POLICY` + `GRANT ON SEQUENCES`

### 📁 الملفات الجديدة في هذه الجلسة:

✅ AddClassForm (فلترة + شعبة)
✅ EditClassForm (تعديل + حذف)
✅ AddTrackForm
✅ EditTrackForm (حماية)
✅ التحضيري
✅ تنظيف قاعدة البيانات

⏳ تحديث AddSubjectForm (مرونة كاملة)
⏳ إضافة مواد الثانوي لمدرسة العباقرة
⏳ إضافة أساتذة الثانوي
⏳ إكمال الحجم الساعي للثانوي
⏳ ثم محرّك التوليد 🧠


## 📅 جلسة 12/10/2026 (اليوم)

### ✅ ما أُنجز:

#### تحديث `AddSubjectForm` (مرونة كاملة):
- [x] حذف حقل "الطور" من النموذج
- [x] حذف عمود `stage` من قاعدة البيانات
- [x] كل مادة تُضاف لمؤسستها فقط (بدون قيد الطور)
- [x] **نظام اقتراحات ذكي**: عند كتابة اسم المادة، يظهر الرمز واللون تلقائيًا
  - مثال: "الرياضيات" → `MATH` (أخضر)
  - مثال: "اللغة الفرنسية" → `FR` (وردي)
  - مثال: "السوروبان" → `SORO` (سماوي)
  - 40+ مادة في قاعدة الاقتراحات

#### تحديث `EditSubjectForm`:
- [x] حذف حقل "الطور"
- [x] حذف `stage` من Type

#### تحديث `SchoolDataPage`:
- [x] حذف عمود "الطور" من جدول المواد
- [x] إخفاء تبويبة "🎯 الشعب" للمؤسسات غير الثانوية:
  - ✅ ابتدائي: لا تظهر
  - ✅ متوسط: لا تظهر
  - ✅ ثانوي: تظهر
- [x] إصلاح زر `➕ إضافة مادة` في الحالات الفارغة

#### قاعدة البيانات:
- [x] حذف عمود `subjects.stage`
- [x] تنظيف بيانات `subjects` (حذف الأعمدة القديمة)

#### بيانات "مدرسة العباقرة" (ثانوي):
- [x] **15 مادة** (باقتراحات تلقائية):
  - ARB, FR, EN, MATH, HIST, SCI, PHY, INFO, SPO, ISL, TECH, ESP, PHIL, GEST, ECO
- [x] **10 شعب** (1AS, 2AS, 3AS):
  - ج م ع ت، ج م آداب، تسيير وإقتصاد، رياضيات، علوم طبيعية، لغات، هندسة
- [x] **12 قسم** (موزّعة على الشعب)
- [x] **2 أساتذة**:
  - رحمانية محمد (دائم، لغة عربية)
  - رقيق محمد (دائم، رياضيات)

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Add smart suggestions for subjects`
  - `Remove stage column and add 15 secondary subjects`
  - `Show Tracks tab only for secondary schools`

### 🎯 الخطوة التالية:
- [ ] إكمال **أساتذة الثانوي** (10-15 أستاذ)
- [ ] إكمال **الحجم الساعي** للثانوي
- [ ] إكمال **الفسح** (فسحة + غداء)
- [ ] ثم **محرّك التوليد** 🧠

### 📝 ملاحظات تقنية:
- **جدول `subjects`** (بعد التحديث): `id`, `name`, `code`, `color`, `created_at`, `school_id`
- **بدون** عمود `stage` نهائيًا
- **قاعدة الاقتراحات**: `SUBJECT_SUGGESTIONS` في `AddSubjectForm.tsx`
  - 40+ مادة مع رموز وألوان
  - منطق: عند تغيير الاسم → اقتراح فوري
- **تبويبة "الشعب"**: شرط `selectedSchool?.school_type === 'secondary'`

### 📁 الملفات المُحدَّثة في هذه الجلسة:


## 📅 جلسة 12/10/2026 (الجزء الثاني)

### ✅ ما أُنجز:

#### تحديث كبير لـ `SubjectHoursTab.tsx`:
- [x] **تحويل من مستوى → قسم:**
  - قبل: عمود لكل مستوى (1AP، 2AP، ...)
  - بعد: عمود لكل **قسم** (السنة الأولى 1، السنة الأولى 2، ...)
- [x] **رأس الجدول في سطرين:**
  - السطر 1: اسم السنة/الشعبة
  - السطر 2: رقم الفوج (بلون أصفر)
- [x] **عرض ضيق:**
  - الأعمدة: 60px (بدل 90px)
  - عمود المادة: 120-140px (بدل 180px)
- [x] **يظهر في الشاشة بدون تمرير:**
  - 8 أقسام (ابتدائي) ✅
  - 4 أقسام (متوسط) ✅
  - 10+ شعب (ثانوي) ✅

#### تحديث قاعدة البيانات:
- [x] `subject_hours.class_id` مُضاف
- [x] UNIQUE: `(school_id, class_id, subject_id)`
- [x] `level_id` و `track_id` **يُتجاهلان** (لكن موجودان)

#### ملاحظات تقنية:
- عمود المادة **ثابت (sticky)** عند التمرير الأفقي
- أرقام الفوج **بالأصفر** (`#FBBF24`) للتمييز
- كل خلية input **11px** (ضيق ومقروء)

### 🎯 الخطوة التالية:
- [ ] **محرّك التوليد** 🧠
  - البدء بـ `src/engine/types.ts`
  - ثم `loader.ts` (تحميل البيانات)
  - ثم `scheduler.ts` (الخوارزمية)
  - ثم واجهة `GeneratePage.tsx`

### 📝 ملاحظات مهمة:
- `subject_hours` يعتمد الآن على **`class_id`** فقط
- البيانات القديمة (بـ `level_id`) لن تظهر — تحتاج إعادة إدخال
- كل قسم له **حجم ساعي مستقل** (مرونة كاملة)


## 📅 جلسة 12/10/2026 (الجزء الثاني)

### ✅ ما أُنجز:

#### إعادة تصميم `SubjectHoursTab.tsx`:
- [x] **تحويل من مستوى → قسم:**
  - قبل: عمود لكل مستوى (1AP، 2AP، ...)
  - بعد: عمود لكل **قسم** (السنة الأولى 1، السنة الأولى 2، ...)
- [x] **رأس الجدول في سطرين:**
  - السطر 1: اسم السنة/الشعبة (10px، عادي)
  - السطر 2: رقم الفوج (13px، **أصفر `#FBBF24`**، bold)
- [x] **عرض ضيق:**
  - الأعمدة: 60px (بدل 90px)
  - عمود المادة: 120-140px (بدل 180px) + sticky
- [x] **يظهر في الشاشة بدون تمرير:**
  - 8 أقسام (ابتدائي — مخرف عمر) ✅
  - 4 أقسام (متوسط — الأمير عبد القادر) ✅
  - 10+ شعب (ثانوي — العباقرة) ✅

#### تحديث `index.html`:
- [x] العنوان: `SchoolLemmou — نظام تسيير المؤسسات التربوية`
- [x] `lang="ar"` + `dir="rtl"`
- [x] SEO: `description`, `keywords`, `author`
- [x] Open Graph: `og:title`, `og:description`, `og:type`

#### تحديث قاعدة البيانات:
- [x] `subject_hours.class_id` مُضاف (integer, FK to classes)
- [x] فهرس `idx_subject_hours_class`
- [x] UNIQUE constraint جديد: `(school_id, class_id, subject_id)`
- [x] `level_id` و `track_id` **يبقيان موجودين** (لكن لا يُستخدمان في الكود الجديد)

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Add smart suggestions for subjects`
  - `Remove stage column and add 15 secondary subjects`
  - `Show Tracks tab only for secondary schools`
  - `Rewrite SubjectHoursTab with per-class columns and compact layout`
  - `Update index.html with new title and SEO metadata`

### 🎯 الخطوة التالية:
- [ ] **محرّك التوليد** 🧠
  - `src/engine/types.ts` — الأنواع
  - `src/engine/loader.ts` — تحميل البيانات
  - `src/engine/scheduler.ts` — الخوارزمية (Backtracking)
  - `src/engine/generator.ts` — الواجهة الرئيسية
  - `src/components/GeneratePage.tsx` — زر التوليد + المعاينة

### 📝 ملاحظات مهمة:
- **`subject_hours`** يعتمد الآن على **`class_id`** فقط
- البيانات القديمة (المخزنة بـ `level_id`) **لن تظهر** — تحتاج إعادة إدخال
- كل قسم له **حجم ساعي مستقل** (مرونة كاملة)
- `sticky columns` تعمل عند التمرير الأفقي
- رأس عمود القسم **مقروء في سطرين** دائماً

### 📁 الملفات المُحدَّثة في هذه الجلسة:


## 📅 جلسة 16/10/2026 (اليوم)

### ✅ ما أُنجز:

#### تحديث `SubjectHoursTab.tsx` (نظام HH:MM + المجموع):
- [x] **تنسيق الإدخال الجديد `HH:MM`:**
  - يقبل: `5` (5 ساعات)، `4:30` (4 سا 30 د)، `22:45` (22 سا 45 د)
  - يُحوَّل تلقائيًا إلى دقائق عند الحفظ (`weekly_minutes`)
  - يُعرض بـ `HH:MM` عند التحميل
- [x] **إضافة دالة `minutesToHM`:** دقائق → نص `HH:MM`
- [x] **إضافة دالة `hmToMinutes`:** نص `HH:MM` → دقائق
- [x] **إضافة حماية عند الإدخال:**
  - إذا كانت الصيغة خاطئة → يُعاد للقيمة السابقة
  - عند الحفظ: تحقق من كل الحقول
- [x] **إضافة صف المجموع** في أسفل الجدول:
  - يحسب مجموع الساعات لكل قسم
  - خلفية رمادية (`#f1f5f9`) + نص أزرق (`#1e40af`)
  - داخل `<tbody>` (إصلاح بنيوي)

#### تحديث قاعدة البيانات:
- [x] **إضافة `subject_hours.weekly_minutes`** (integer)
  - يحفظ الوقت بالدقائق (مثال: 270 = 4 سا 30 د)
  - تحويل القيم القديمة: `weekly_minutes = weekly_hours * 60`
- [x] **`weekly_hours` أصبح اختياريًا** (nullable)
- [x] **`subject_hours` يعتمد على `class_id`** (بدل `level_id` + `track_id`)
- [x] UNIQUE constraint: `(school_id, class_id, subject_id)`

#### بيانات "مخرف عمر" (ابتدائي):
- [x] **حذف المواد المدمجة** (بناءً على النظام الجزائري):
  - ❌ الرياضيات
  - ❌ التربية الإسلامية
  - ❌ التربية المدنية
  - ❌ التاريخ والجغرافيا
  - ❌ التربية العلمية
  - ❌ التربية الفنية
  - ❌ التربية التكنولوجية
- [x] **إبقاء 4 مواد فقط:**
  - ✅ اللغة العربية (`ARB`)
  - ✅ اللغة الفرنسية (`FR`)
  - ✅ اللغة الإنجليزية (`EN`)
  - ✅ التربية البدنية (`SPO`)
- [x] **إدخال الحجم الساعي** بصيغة `HH:MM` لكل قسم (8 أقسام)

#### ملاحظات مهمة عن النظام الجزائري:
- **في الابتدائي:** المواد الأساسية مدمجة في "اللغة العربية"
  - قراءة، كتابة، محفوظات، تعبير، خط، إملاء، **رياضيات**، إسلامية، مدنية، تاريخ، علوم
- **المواد المستقلة فعليًا:** اللغة العربية، الفرنسية، الإنجليزية، التربية البدنية
- **الحجم الساعي للعربية:** ~19:00 سا (يقل في 3AP-5AP إلى 14-17 سا)
- **الحماية:** المدير يحذف المواد المدمجة يدويًا من تبويبة "📚 المواد"

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Increase max hours limit to 60`
  - `Add HH:MM input format for subject hours`
  - `Add total hours row to SubjectHoursTab`

### 🎯 الخطوة التالية:
- [ ] **إكمال بيانات الثانوي** (أساتذة + حجم ساعي)
- [ ] **إكمال بيانات المتوسط**
- [ ] **إكمال الفسح** (فسحة + غداء)
- [ ] ثم **محرّك التوليد** 🧠

### 📝 ملاحظات تقنية:
- `subject_hours` الآن يحتوي على **11 عمودًا**:
  - `id`, `level_id`, `subject_id`, `weekly_hours` (nullable), `session_minutes`, `allows_double`, `is_lab`, `preferred_time`, `school_id`, `track_id`, **`weekly_minutes`** (جديد)
- **الحقول المستخدمة حاليًا:**
  - `school_id`, `class_id`, `subject_id`, `weekly_minutes`, `session_minutes`
- **الحقول المهجورة:**
  - `level_id`, `track_id`, `weekly_hours` (تبقى للتوافق فقط)
- **دالة `hmToMinutes` تقبل:**
  - `5` → 300
  - `5:00` → 300
  - `4:30` → 270
  - `22:45` → 1365
- **دالة `minutesToHM` تعرض:**
  - 300 → `5:00`
  - 270 → `4:30`
  - 1365 → `22:45`
  - 0 → `` (فارغ)

### 📁 الملفات المُحدَّثة في هذه الجلسة:


## 📅 جلسة 16/10/2026 (الجزء الثاني)

### ✅ ما أُنجز:

#### تحديث `BreakManager.tsx` (اختيار متعدد الأيام):
- [x] **تحويل حقل "اليوم" من `<select>` إلى checkboxes:**
  - قبل: يوم واحد فقط أو "كل الأيام"
  - بعد: **اختيار متعدد** (الأحد + الثلاثاء + الخميس)
- [x] **تحديث قاعدة البيانات:**
  - إضافة `break_groups.days` (JSONB — مصفوفة أرقام)
  - حذف `break_groups.day_of_week`
- [x] **منطق العمل:**
  - مصفوفة فارغة `[]` = كل الأيام
  - مصفوفة `[0, 2, 4]` = الأحد، الثلاثاء، الخميس
- [x] **العرض في الجدول:**
  - يوم واحد: `الأحد`
  - متعدد: `الأحد • الثلاثاء • الخميس`
  - فارغة: badge `كل الأيام` (لون بنفسجي)
- [x] **أنماط جديدة:**
  - `daysBoxStyle` (شبكة 5 أعمدة)
  - `dayCheckboxStyle`
  - `hintStyle` (تلميح "اتركها فارغة")
  - `allDaysBadgeStyle` (لون بنفسجي)
- [x] **الملف 1073 سطرًا** (كل الأنماط محفوظة)

#### حالة مثبتة الآن في "مخرف عمر":
- ✅ **فسحة "فسحة الصباح":**
  - 3 أيام: **الأحد • الاثنين • الثلاثاء**
  - الوقت: `08:00 — 10:30`
  - المدة: **150 د**
  - 5 أقسام

#### Git/GitHub:
- [x] commit: `Add multi-day selection for breaks with checkboxes`

### 📝 ملاحظات تقنية مهمة:
- **`break_groups.days`** (JSONB):
  - نوع: `jsonb` (يخزن مصفوفة أرقام)
  - مثال: `[0, 2, 4]` = الأحد، الثلاثاء، الخميس
  - مثال: `[]` = كل الأيام
- **في الكود:**
  - `days: number[]` في TypeScript
  - Supabase يحوّلها تلقائيًا من/إلى JSONB
- **`NOTIFY pgrst, 'reload schema'`** ضروري بعد حذف عمود
- **الفسح الآن يمكن أن تكون:**
  - يوم واحد
  - عدة أيام محددة
  - كل الأيام

### 🎯 الخطوة التالية:
- [ ] **محرّك التوليد** 🧠
  - `src/engine/types.ts` — الأنواع
  - `src/engine/loader.ts` — تحميل البيانات
  - `src/engine/scheduler.ts` — الخوارزمية (Backtracking)
  - `src/engine/generator.ts` — الواجهة الرئيسية
  - `src/components/GeneratePage.tsx` — زر التوليد + المعاينة

### 📁 الملفات المُحدَّثة في هذه الجلسة:


## 📅 جلسة 19/10/2026 (المحرّك)

### ✅ ما أُنجز:

#### إنشاء مجلد `src/engine/`:
- [x] **`types.ts`** — الأنواع الأساسية:
  - `School`, `Level`, `ClassRow`, `Subject`, `Teacher`
  - `TeacherSubject`, `SubjectHour`, `BreakSlot`
  - `Assignment`, `ScheduledEntry`
  - `GenerationInput`, `GenerationResult`
  - ثوابت: `DAYS_COUNT=5`, `SLOTS_PER_DAY=38`, `SLOT_DURATION_MIN=15`

- [x] **`loader.ts`** — جسر البيانات:
  - `loadGenerationInput()` — 6 استعلامات Supabase
  - `validateInput()` — التحقق من البيانات (مواد بدون أستاذ...)
  - `computeSessionsNeeded()` — دقائق → حصص
  - `computeDurationSlots()` — دقائق → خانات
  - `isSlotBlockedByBreak()` — هل الخانة فسحة؟
  - `getBreaksForClass()` — فسح قسم في يوم

- [x] **`scheduler.ts`** — القلب النابض:
  - `generateTimetable()` — الخوارزمية الرئيسية
  - `buildAssignments()` — بناء المهام
  - `tryPlaceOne()` — محاولة وضع حصة
  - `canPlace()` — فحص القيود
  - `markPlacement()` — تحديث الشبكات
  - **استراتيجية:** Greedy + Backtracking
  - **ترتيب:** الأصعب أولاً (المخابر + الحصص الأكثر)
  - **شبكات:** `classGrid` + `teacherGrid` (O(1) فحص)
  - **حدود الأستاذ:** يومي + أسبوعي

- [x] **`generator.ts`** — الواجهة الرئيسية:
  - `generate(schoolId, schoolType)` — يُنسّق العملية
  - `saveTimetable(schoolId, result, supabase)` — يحفظ في `timetable_entries`

#### إنشاء `GeneratePage.tsx`:
- [x] **واجهة التوليد:**
  - اختيار المؤسسة (dropdown)
  - زر `🚀 ابدأ التوليد`
  - عرض الإحصائيات (المدة، الإجمالي، الموزّع، غير الموزّع)
  - زر `💾 حفظ التوقيت`
  - معاينة التوقيت (أول 5 أقسام × 5 أيام)
- [x] **مكون `GenerationPreview`:**
  - يعرض الحصص لكل قسم
  - أوقات بصيغة `HH:MM`

#### Git/GitHub:
- [x] commits مرفوعة:
  - `Add engine types and loader`
  - `Add scheduler engine with greedy backtracking`
  - `Add generator and GeneratePage UI for timetable generation`

### 🎯 الخطوة التالية:
- [ ] **ربط `GeneratePage` بـ `App.tsx` + `Layout.tsx`**
  - إضافة `'generate'` لـ `Page` type
  - إضافة زر `🚀 توليد التوقيت` في الشريط الجانبي
- [ ] **اختبار أول توليد حقيقي** على "مخرف عمر"
- [ ] **حل مشاكل التوزيع** (إن وُجدت)
- [ ] **إكمال بيانات الثانوي** (أساتذة + حجم ساعي)
- [ ] **النشر على Vercel** (بعد الاختبار الكامل)

### 📝 ملاحظات تقنية:
- **الخوارزمية:** Greedy + Backtracking
  - يبدأ بالأصعب (المخابر أولاً)
  - يجرّب كل الأيام والخانات
  - يتراجع إذا فشل
- **الأداء المتوقع:** < 1 ثانية لـ 11 قسم × 4 مواد
- **الحدود:**
  - `max_hours_per_day` (افتراضي: 6)
  - `max_hours_per_week` (افتراضي: 30)
- **الفسح:** يُحترم من `BreakSlot[]`
- **`unplaced`:** الحصص التي لم تُوزّع (تعارضات)

### 📁 الملفات الجديدة في هذه الجلسة:


## 📅 جلسة 19/10/2026 (الجزء الثاني) — إصلاح المحرّك

### ✅ ما أُنجز:

#### جدول `teacher_classes` جديد:
- [x] **إنشاء الجدول:**
  - `id`, `school_id`, `teacher_id`, `class_id`, `subject_id`, `weekly_minutes`
  - UNIQUE: `(teacher_id, class_id, subject_id)`
  - فهارس على `school_id`, `teacher_id`, `class_id`
- [x] **RLS + GRANT** للجدول

#### تحديث `types.ts`:
- [x] إضافة `TeacherClass` type:
  ```typescript
  export type TeacherClass = {
    teacher_id: string
    class_id: number
    subject_id: number
    weekly_minutes: number
  }
  
## 📅 جلسة 19/10/2026 (الجزء الثالث) — عرض الأسماء في التوقيت

### ✅ ما أُنجز:

#### تحديث `types.ts`:
- [x] إضافة `classNames` إلى `GenerationResult`:
  ```typescript
  classNames: { [id: number]: string }

  ## 📅 جلسة 19/10/2026 (الجزء الرابع) — الترقية الاحترافية للمحرّك (V2)

### ✅ ما أُنجز:
#### 1. قاعدة البيانات (Supabase):
- [x] إنشاء جدول `rooms` (القاعات): `id`, `school_id`, `name`, `room_type` (regular/lab/gym), `capacity`.
- [x] إنشاء جدول `teacher_unavailability` (عطل الأساتذة): `id`, `school_id`, `teacher_id`, `day_of_week`, `start_slot`, `end_slot`.
- [x] إضافة عمود `required_room_type` لجدول `subjects` (لتحديد المواد التي تحتاج مخبراً أو قاعة رياضة).
- [x] تطبيق GRANT + RLS على الجداول الجديدة.

#### 2. المحرك الجديد (Scheduler V2):
- [x] **إدارة القاعات:** تخصيص قاعات (مخابر، رياضة) مع منع التعارض بين الأقسام.
- [x] **مراعاة العطل:** حجب أوقات عدم توفر الأستاذ بشكل صارم.
- [x] **التقييم بالنقاط (Heuristic Scoring):** بدلاً من "أول خانة فارغة"، أصبح المحرك يقيّم كل الاحتمالات لاختيار الأفضل (تفضيل الصباح للمواد الأساسية، منع الثغرات بين الحصص، توزيع الحمل بالتساوي).
- [x] **الإسناد التلقائي:** إذا وُجد حجم ساعي بلا أستاذ، يبحث المحرك عن أستاذ مختص متاح ويسنده له تلقائياً.
- [x] **محاولات متعددة (Multi-Attempts):** المحرك يكرر المحاولة حتى 40 مرة بترتيبات مختلفة للوصول لأفضل نتيجة.
- [x] **تقسيم الحصص:** تقسيم الحجم الساعي إلى حصص متتالية (مثلاً 150 دقيقة إلى حصتين: 90 + 60).

#### 3. الملفات المُحدَّثة:
- `src/engine/types.ts` — إضافة أنواع `Room`, `TeacherUnavailability`, `GenerationOptions`، وتحديث `Assignment` و `GenerationResult`.
- `src/engine/loader.ts` — جلب بيانات القاعات والعطل من Supabase (مع حماية في حال عدم وجود الجداول).
- `src/engine/scheduler.ts` — الخوارزمية الاحترافية الجديدة بالكامل.

### 🎯 الخطوة التالية:
- [ ] اختبار التوليد النهائي على بيانات "مخرف عمر".
- [ ] إنشاء واجهة إدارة القاعات (`RoomsManager.tsx`).
- [ ] إنشاء واجهة إدارة عطل الأساتذة (`TeacherUnavailability.tsx`).
- [ ] تحديث `GeneratePage.tsx` لعرض تحذيرات المحرك (`warnings`) وأسباب عدم التوزيع.

## 📅 جلسة 20/10/2026 — إصلاح السقوف وتطوير المحرك (V2.1)

### ✅ ما أُنجز:
- [x] تصحيح بيانات الأساتذة في Supabase (رفع السقف اليومي إلى 8 والأسبوعي إلى 30) لضمان توزيع الحصص.
- [x] تحديث `scheduler.ts` (نسخة كلود النهائية) ليتضمن:
  - الإسناد التلقائي لمعلم القسم في الابتدائي (للمواد التي بلا أستاذ).
  - أسباب فشل مفصلة بالأرقام (المدة المطلوبة، أكبر فترة فارغة، السقف اليومي).
  - تحذير مسبق إذا كان المطلوب أكبر من السقف اليومي × 5 أيام.
- [x] إصلاح مشكلة عرض التوقيت (عرض جميع الأقسام بدلاً من 5 فقط) في `GeneratePage.tsx`.
- [x] إضافة عرض تفاصيل الحصص غير الموزعة (باللون الأحمر) مع ذكر السبب.

### 🎯 الخطوة التالية (لجلسة قادمة):
- [ ] اختبار التوليد النهائي والتحقق من ظهور "السنة الثانية 2" بالكامل.
- [ ] حفظ التوقيت في قاعدة البيانات (زر حفظ التوقيت).
- [ ] بناء واجهة إدارة القاعات (`RoomsManager.tsx`).
- [ ] بناء واجهة إدارة عطل الأساتذة (`TeacherUnavailability.tsx`).

## 📅 جلسة 25/10/2026 — إدارة أوقات الدوام وربط المحرك

### ✅ ما أُنجز:
- [x] **إنشاء جدول `class_schedule` في Supabase:**
  - لتخزين وقت بداية ونهاية الدوام لكل قسم في كل يوم.
  - إضافة RLS + GRANT للجدول.
- [x] **إنشاء واجهة `ClassScheduleManager.tsx`:**
  - تتيح اختيار القسم وتحديد وقت البداية والنهاية لكل يوم (الأحد إلى الخميس).
  - إضافة التبويبة الجديدة "⏰ أوقات الدوام" في `SchoolDataPage.tsx`.
  - ترتيب الأقسام في القائمة المنسدلة حسب المستوى (order_index).
- [x] **تحديث المحرك (`scheduler.ts`):**
  - إضافة قراءة `classSchedules` من `class_schedule`.
  - حجب الأوقات التي لا يداوم فيها القسم (قبل البداية وبعد النهاية).
- [x] **تحديث `loader.ts`:**
  - جلب بيانات `class_schedule` من Supabase.
- [x] **تحديث `types.ts`:**
  - إضافة نوع `ClassSchedule` وإضافته إلى `GenerationInput`.
- [x] **إصلاح مشكلة الصلاحيات (RLS):**
  - حل مشكلة `new row violates row-level security policy` في جدول `class_schedule`.
  - استخدام سياسة `Enable all for authenticated` مؤقتاً للاختبار.

### 🎯 الخطوة التالية (لجلسة قادمة):
- [ ] حفظ التوقيت في قاعدة البيانات (زر حفظ التوقيت).
- [ ] طباعة التوقيت (PrintableTable).
- [ ] بناء واجهة إدارة القاعات (`RoomsManager.tsx`).
- [ ] بناء واجهة إدارة عطل الأساتذة (`TeacherUnavailability.tsx`).

## 📅 جلسة 25/10/2026 (الجزء الثاني) — إصلاحات الترتيب والاقتراحات

### ✅ ما أُنجز:
- [x] إضافة نظام الاقتراحات التلقائي للرمز واللون في `AddTrackForm` و `EditTrackForm`.
- [x] إصلاح ترتيب الأقسام (حسب المستوى) في `AddTeacherForm` و `EditTeacherForm`.
- [x] تصحيح مسار استيراد `supabase` في `ClassScheduleManager`.
- [x] إصلاح مشكلة RLS في جدول `class_schedule`.

### 🎯 الخطوة التالية:
- [ ] حفظ التوقيت في قاعدة البيانات.
- [ ] تصميم واجهة طباعة التوقيت (PrintableTable).

## 📅 جلسة 25/10/2026 (الجزء الثالث) — ترتيب الأقسام في المعاينة

### ✅ ما أُنجز:
- [x] إضافة `classOrders` إلى `GenerationResult` و `GenerationInput`.
- [x] تحديث `loader.ts` لجلب المستويات (`levels`).
- [x] تحديث `scheduler.ts` لبناء `classOrders` بناءً على `order_index` للمستوى.
- [x] تحديث `GeneratePage.tsx` لترتيب الأقسام في المعاينة (التحضيري ← الأولى ← الثانية... ← الخامسة).

## 📅 جلسة 25/10/2026 (الجزء الرابع) — عرض توقيت الأساتذة

### ✅ ما أُنجز:
- [x] إضافة زر للتبديل بين "توقيت الأقسام" و "توقيت الأساتذة" في صفحة التوليد.
- [x] إضافة مكون `TeacherSchedulePreview` لعرض التوقيت حسب كل أستاذ.
- [x] إضافة `teacherNames` إلى `GenerationResult` و `scheduler.ts` لعرض أسماء الأساتذة الحقيقية بدلاً من الـ ID.
## 📅 جلسة 26/10/2026 — عرض توقيت الأساتذة بأسمائهم الحقيقية

### ✅ ما أُنجز:
- [x] إضافة جلب أسماء الأساتذة من قاعدة البيانات مباشرة في `TeacherSchedulePreview`.
- [x] إصلاح مشكلة ظهور الأرقام بدلاً من الأسماء.
- [x] التبديل بين عرض "توقيت الأقسام" و "توقيت الأساتذة" في صفحة التوليد.
## 📅 جلسة 26/10/2026 — تحسينات الجودة والحصص الجماعية

### ✅ ما أُنجز:
- [x] إضافة جدول `max_parallel_classes` للأساتذة (الحصص الجماعية للتربية البدنية).
- [x] إضافة حقل "عدد الأقسام في نفس الحصة" في `EditTeacherForm.tsx`.
- [x] تحديث `loader.ts` و `types.ts` لدعم `max_parallel_classes`.
- [x] تحديث `scheduler.ts` بالكامل ليتضمن:
  - دالة `placeWithFallback` (3 مستويات صرامة).
  - دالة `repairMorning` (نقل الرياضيات للمساء إلى الصباح).
  - دالة `repairGaps` (سد الفراغات وسط اليوم).
  - تنويع أوقات البداية (عقوبة إذا تكرر نفس الوقت).
  - منع أكثر من ساعتين لنفس المادة في اليوم.
  - معالجة الرياضيات صباحاً (غير الأدبي) بقوة.
  - الإعلام الآلي: حصص من ساعة دون حذف أي جزء.
  - التربية البدنية: حصص مزدوجة.
  - الحصص الجماعية (نفس الأستاذ لأكثر من قسم في نفس الوقت).