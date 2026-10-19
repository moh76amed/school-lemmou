import { supabase } from '../lib/supabase'
import type {
  GenerationInput,
  ClassRow,
  Subject,
  Teacher,
  TeacherSubject,
  SubjectHour,
  BreakSlot,
  Stage,
} from './types'
import { DAYS_COUNT, SLOT_DURATION_MIN } from './types'

export async function loadGenerationInput(
  schoolId: string,
  schoolType: Stage
): Promise<GenerationInput> {
  // 1. تحميل الأقسام
  const { data: classesData, error: classesErr } = await supabase
    .from('classes')
    .select('id, name, level_id, school_id, student_count, track_id')
    .eq('school_id', schoolId)

  if (classesErr) throw new Error(`فشل تحميل الأقسام: ${classesErr.message}`)

  // 2. تحميل المواد
  const { data: subjectsData, error: subjectsErr } = await supabase
    .from('subjects')
    .select('id, name, code, color, school_id')
    .eq('school_id', schoolId)

  if (subjectsErr) throw new Error(`فشل تحميل المواد: ${subjectsErr.message}`)

  // 3. تحميل الأساتذة
  const { data: teachersData, error: teachersErr } = await supabase
    .from('teachers')
    .select('id, first_name, last_name, contract_type, max_hours_per_week, max_hours_per_day')
    .eq('school_id', schoolId)
    .eq('is_teacher', true)

  if (teachersErr) throw new Error(`فشل تحميل الأساتذة: ${teachersErr.message}`)

  // 4. تحميل ربط الأساتذة بالمواد
  const teacherIds = (teachersData || []).map((t: any) => t.id)
  let teacherSubjectsData: any[] = []
  if (teacherIds.length > 0) {
    const { data: tsData, error: tsErr } = await supabase
      .from('teacher_subjects')
      .select('teacher_id, subject_id')
      .in('teacher_id', teacherIds)

    if (tsErr) throw new Error(`فشل تحميل ربط الأساتذة بالمواد: ${tsErr.message}`)
    teacherSubjectsData = tsData || []
  }

  // 5. تحميل الحجم الساعي
  const { data: hoursData, error: hoursErr } = await supabase
    .from('subject_hours')
    .select('class_id, subject_id, weekly_minutes, session_minutes')
    .eq('school_id', schoolId)

  if (hoursErr) throw new Error(`فشل تحميل الحجم الساعي: ${hoursErr.message}`)

  // 6. تحميل الفسح (مع الأيام والوقت)
  const { data: breaksData, error: breaksErr } = await supabase
    .from('break_groups')
    .select(`
      id, name, days, start_slot, end_slot, break_type,
      break_group_classes(class_id)
    `)
    .eq('school_id', schoolId)

  if (breaksErr) throw new Error(`فشل تحميل الفسح: ${breaksErr.message}`)

  // 7. تحويل الفسح إلى BreakSlot[] (قسم + يوم + وقت)
  const breaks: BreakSlot[] = []
  for (const b of breaksData || []) {
    const classIds = (b.break_group_classes || []).map((bc: any) => bc.class_id)
    const days = Array.isArray(b.days) && b.days.length > 0
      ? b.days
      : Array.from({ length: DAYS_COUNT }, (_, i) => i) // فارغة = كل الأيام

    for (const classId of classIds) {
      for (const day of days) {
        breaks.push({
          class_id: classId,
          day,
          start_slot: b.start_slot,
          end_slot: b.end_slot,
        })
      }
    }
  }

  // 8. تحويل الحجم الساعي: ضمان أن weekly_minutes موجود
  const subjectHours: SubjectHour[] = (hoursData || [])
    .filter((h: any) => h.class_id && h.subject_id && h.weekly_minutes > 0)
    .map((h: any) => ({
      class_id: h.class_id,
      subject_id: h.subject_id,
      weekly_minutes: h.weekly_minutes,
      session_minutes: h.session_minutes || 60,
    }))

  // 9. التحقق من البيانات
  validateInput({
    schoolId,
    schoolType,
    classes: classesData || [],
    subjects: subjectsData || [],
    teachers: teachersData || [],
    teacherSubjects: teacherSubjectsData,
    subjectHours,
    breaks,
  })

  return {
    schoolId,
    schoolType,
    classes: (classesData || []) as ClassRow[],
    subjects: (subjectsData || []) as Subject[],
    teachers: (teachersData || []) as Teacher[],
    teacherSubjects: teacherSubjectsData as TeacherSubject[],
    subjectHours,
    breaks,
  }
}

// ============================================================
// التحقق من صحة البيانات قبل بدء التوليد
// ============================================================
function validateInput(input: GenerationInput) {
  const errors: string[] = []

  if (input.classes.length === 0) {
    errors.push('❌ لا توجد أقسام')
  }

  if (input.subjects.length === 0) {
    errors.push('❌ لا توجد مواد')
  }

  if (input.teachers.length === 0) {
    errors.push('❌ لا يوجد أساتذة')
  }

  if (input.subjectHours.length === 0) {
    errors.push('❌ لا يوجد حجم ساعي مُدخل')
  }

  // هل كل مادة لها أستاذ؟
  const subjectIds = new Set(input.subjects.map(s => s.id))
  const subjectsWithTeacher = new Set(input.teacherSubjects.map(ts => ts.subject_id))
  const subjectsWithoutTeacher = [...subjectIds].filter(id => !subjectsWithTeacher.has(id))

  if (subjectsWithoutTeacher.length > 0) {
    const names = subjectsWithoutTeacher
      .map(id => input.subjects.find(s => s.id === id)?.name)
      .filter(Boolean)
    errors.push(`⚠️ مواد بدون أستاذ: ${names.join('، ')}`)
  }

  if (errors.length > 0) {
    throw new Error(`بيانات ناقصة:\n${errors.join('\n')}`)
  }
}

// ============================================================
// حساب عدد الحصص المطلوبة من الحجم الساعي
// ============================================================
export function computeSessionsNeeded(
  weeklyMinutes: number,
  sessionMinutes: number
): number {
  return Math.ceil(weeklyMinutes / sessionMinutes)
}

export function computeDurationSlots(
  sessionMinutes: number,
  slotDuration: number = SLOT_DURATION_MIN
): number {
  // عدد الخانات = مدة الحصة ÷ 15
  return Math.ceil(sessionMinutes / slotDuration)
}

// ============================================================
// مساعدات للاستخدام الداخلي
// ============================================================
export function isSlotBlockedByBreak(
  breaks: BreakSlot[],
  classId: number,
  day: number,
  slot: number
): boolean {
  return breaks.some(b =>
    b.class_id === classId &&
    b.day === day &&
    slot >= b.start_slot &&
    slot <= b.end_slot
  )
}

export function getBreaksForClass(
  breaks: BreakSlot[],
  classId: number,
  day: number
): BreakSlot[] {
  return breaks.filter(b => b.class_id === classId && b.day === day)
}