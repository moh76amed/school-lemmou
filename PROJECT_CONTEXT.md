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
