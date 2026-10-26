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

// نوع القاعة المطلوبة للمادة: null = قاعة عادية (القسم نفسه)
export type RequiredRoomType = 'lab' | 'gym' | null

export type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
  school_id: string | null
  required_room_type?: RequiredRoomType   // ← جديد (عمود في جدول subjects)
  priority?: number | null
}

export type Teacher = {
  id: string
  first_name: string
  last_name: string
  contract_type: string | null
  max_hours_per_week: number | null
  max_hours_per_day: number | null
    max_parallel_classes?: number | null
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
// ملاحظة: نفس البنية تُستعمل لحجب أي وقت لا يداوم فيه القسم
// (نهاية يوم قصير، الفوج المسائي في نظام الدوامين...)
export type BreakSlot = {
  class_id: number
  day: number
  start_slot: number    // 1..38
  end_slot: number      // 1..38
}

// ← جديد: قاعة
export type RoomType = 'regular' | 'lab' | 'gym'

export type Room = {
  id: string
  name: string
  room_type: RoomType
  capacity: number | null
  school_id: string | null
}

// ← جديد: عطلة/عدم توفر أستاذ (يوم كامل = 1..SLOTS_PER_DAY)
export type TeacherUnavailability = {
  teacher_id: string
  day: number
  start_slot: number
  end_slot: number
}

// مهمة توزيع: "أستاذ X يدرّس مادة Y لقسم Z"
export type Assignment = {
  class_id: number
  subject_id: number
  teacher_id: string
  sessions_needed: number   // عدد الحصص المطلوبة
  session_duration: number  // أطول حصة (slots) — للتوافق مع الكود القديم
  is_lab: boolean
  durations?: number[]      // ← جديد: مدة كل حصة بالخانات (مجموعها = الحجم الأسبوعي بدقة)
  is_core?: boolean         // ← جديد: مادة أساسية (حجم ساعي كبير)
}

// ← جديد: مهمة لم تُوزّع مع سبب الفشل
export type UnplacedAssignment = Assignment & { reason: string }

// الحصة بعد التوزيع النهائي
export type ScheduledEntry = {
  class_id: number
  subject_id: number
  teacher_id: string
  day: number
  start_slot: number
  duration_slots: number
  room: string | null       // اسم القاعة
  room_id?: string | null   // ← جديد
  is_break: boolean
}

// ← جديد: خيارات المحرّك (كلها اختيارية)
export type GenerationOptions = {
  timeBudgetMs?: number            // أقصى زمن للبحث (افتراضي 4000)
  maxAttempts?: number             // أقصى عدد محاولات (افتراضي 40)
  polishAttempts?: number          // محاولات تحسين إضافية بعد أول حل كامل (افتراضي 4)
  seed?: number                    // لنتائج قابلة للتكرار
  autoAssignMissing?: boolean      // إسناد أستاذ تلقائياً للمواد التي بلا أستاذ (افتراضي true)
  coreThresholdMinutes?: number    // الحجم الأسبوعي الذي تُعتبر بعده المادة أساسية (افتراضي 180)
  allowConsecutiveDouble?: boolean // السماح بحصتين متتاليتين في اليوم للمواد الأساسية (افتراضي true)
  assignRegularRooms?: boolean     // إسناد قاعات عادية إن وُجدت في جدول rooms (افتراضي true)
}

// مدخلات المحرّك (كل ما يحتاجه ليبدأ العمل)
export type GenerationInput = {
  schoolId: string
  schoolType: Stage
  classes: ClassRow[]
  subjects: Subject[]
  teachers: Teacher[]
  teacherSubjects: TeacherSubject[]
  teacherClasses: TeacherClass[]
  subjectHours: SubjectHour[]
  breaks: BreakSlot[]
  rooms: Room[]                                  // ← جديد
  teacherUnavailability: TeacherUnavailability[] // ← جديد
  classSchedules: ClassSchedule[]
  levels: Level[]
  loadWarnings?: string[]                        // ← جديد
  options?: GenerationOptions                    // ← جديد
}

// مخرجات المحرّك
export type GenerationResult = {
  entries: ScheduledEntry[]
  unplaced: UnplacedAssignment[]
  stats: {
    total_assignments: number
    placed: number
    unplaced: number
    duration_ms: number
    attempts: number           // ← جديد
  }
  classNames: { [id: number]: string }
  subjectNames: { [id: number]: string }
  teacherNames: { [id: string]: string }
  classOrders: { [id: number]: number }
  warnings: string[]           // ← جديد: مشاكل في البيانات قبل التوزيع
  autoAssigned: { class_id: number; subject_id: number; teacher_id: string }[] // ← جديد
}

// ============================================================
// ثوابت
// ============================================================
export const DAYS_COUNT = 5              // الأحد → الخميس
export const SLOTS_PER_DAY = 38          // 08:00 → 17:30 (خانة 15 دقيقة)
export const SLOT_DURATION_MIN = 15      // كل خانة = 15 دقيقة

export type ClassSchedule = {
  class_id: number
  day_of_week: number
  start_slot: number
  end_slot: number
}