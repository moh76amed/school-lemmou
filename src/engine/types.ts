// ============================================================
// أنواع البيانات الأساسية للمحرّك
// ============================================================

export type Stage = 'primary' | 'middle' | 'secondary'

export type School = {
  id: string
  name: string
  school_type: Stage
}

export type Level = {
  id: number
  name: string
  code: string | null
  stage: Stage
  order_index: number
}

export type ClassRow = {
  id: number
  name: string
  level_id: number | null
  school_id: string | null
  student_count: number | null
  track_id: number | null
}

export type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
  school_id: string | null
}

export type Teacher = {
  id: string
  first_name: string
  last_name: string
  contract_type: string | null
  max_hours_per_week: number | null
  max_hours_per_day: number | null
}

// ربط الأستاذ بالمادة (علاقة many-to-many)
export type TeacherSubject = {
  teacher_id: string
  subject_id: number
}

// ربط الأستاذ بالقسم والمادة
export type TeacherClass = {
  teacher_id: string
  class_id: number
  subject_id: number
  weekly_minutes: number
}

// بيانات الحجم الساعي
export type SubjectHour = {
  class_id: number
  subject_id: number
  weekly_minutes: number    // إجمالي الدقائق الأسبوعية
  session_minutes: number   // مدة الحصة الواحدة (افتراضي 60)
}

// فسحة محددة (بعد التجميع)
export type BreakSlot = {
  class_id: number
  day: number
  start_slot: number    // 1..38
  end_slot: number      // 1..38
}

// مهمة توزيع: "أستاذ X يدرّس مادة Y لقسم Z"
export type Assignment = {
  class_id: number
  subject_id: number
  teacher_id: string
  sessions_needed: number   // عدد الحصص المطلوبة
  session_duration: number  // مدة الحصة (slots)
  is_lab: boolean
}

// الحصة بعد التوزيع النهائي
export type ScheduledEntry = {
  class_id: number
  subject_id: number
  teacher_id: string
  day: number
  start_slot: number
  duration_slots: number
  room: string | null
  is_break: boolean
}

// مدخلات المحرّك (كل ما يحتاجه ليبدأ العمل)
export type GenerationInput = {
  schoolId: string
  schoolType: Stage
  classes: ClassRow[]
  subjects: Subject[]
  teachers: Teacher[]
  teacherSubjects: TeacherSubject[]
  teacherClasses: TeacherClass[]   // ← هذا السطر
  subjectHours: SubjectHour[]
  breaks: BreakSlot[]
}

// مخرجات المحرّك
export type GenerationResult = {
  entries: ScheduledEntry[]
  unplaced: Assignment[]
  stats: {
    total_assignments: number
    placed: number
    unplaced: number
    duration_ms: number
  }
  classNames: { [id: number]: string }       // ← جديد
  subjectNames: { [id: number]: string }     // ← جديد
}

// ============================================================
// ثوابت
// ============================================================
export const DAYS_COUNT = 5              // الأحد → الخميس
export const SLOTS_PER_DAY = 38          // 08:00 → 17:30 (خانة 15 دقيقة)
export const SLOT_DURATION_MIN = 15      // كل خانة = 15 دقيقة