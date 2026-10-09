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