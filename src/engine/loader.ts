import { supabase } from '../lib/supabase'
import type {
  GenerationInput,
  ClassRow,
  Subject,
  Teacher,
  TeacherSubject,
  TeacherClass,
  SubjectHour,
  BreakSlot,
  Room,
  TeacherUnavailability,
  ClassSchedule,
  Level,
  Stage,
} from './types'
import { DAYS_COUNT, SLOT_DURATION_MIN } from './types'

// الجدول غير موجود في قاعدة البيانات (Postgres أو PostgREST)
function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|Could not find the table/i.test(err.message ?? '')
  )
}

export async function loadGenerationInput(
  schoolId: string,
  schoolType: Stage
): Promise<GenerationInput> {
  const loadWarnings: string[] = []

  // 1. تحميل الأقسام
  const { data: classesData, error: classesErr } = await supabase
    .from('classes')
    .select('id, name, level_id, school_id, student_count, track_id')
    .eq('school_id', schoolId)

  if (classesErr) throw new Error(`فشل تحميل الأقسام: ${classesErr.message}`)

  // 2. تحميل المواد (select('*') ليعمل حتى قبل إضافة عمود required_room_type)
  const { data: subjectsData, error: subjectsErr } = await supabase
    .from('subjects')
    .select('*')
    .eq('school_id', schoolId)

  if (subjectsErr) throw new Error(`فشل تحميل المواد: ${subjectsErr.message}`)

  // 3. تحميل الأساتذة
    const { data: teachersData, error: teachersErr } = await supabase
    .from('teachers')
    .select('id, first_name, last_name, contract_type, max_hours_per_week, max_hours_per_day, max_parallel_classes')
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

  // 4.b تحميل ربط الأستاذ بالقسم
  let teacherClassesData: any[] = []
  if (teacherIds.length > 0) {
    const { data: tcData, error: tcErr } = await supabase
      .from('teacher_classes')
      .select('teacher_id, class_id, subject_id, weekly_minutes')
      .in('teacher_id', teacherIds)

    if (tcErr) throw new Error(`فشل تحميل ربط الأستاذ بالقسم: ${tcErr.message}`)
    teacherClassesData = tcData || []
  }

  // 4.c تحميل عطل الأساتذة (جدول جديد — اختياري)
  let unavailabilityData: TeacherUnavailability[] = []
  if (teacherIds.length > 0) {
    const { data: uData, error: uErr } = await supabase
      .from('teacher_unavailability')
      .select('teacher_id, day, start_slot, end_slot')
      .in('teacher_id', teacherIds)

    if (uErr) {
      if (isMissingTable(uErr)) {
        loadWarnings.push('جدول teacher_unavailability غير موجود: لن تُراعى عطل الأساتذة.')
      } else {
        throw new Error(`فشل تحميل عطل الأساتذة: ${uErr.message}`)
      }
    } else {
      unavailabilityData = (uData || []) as TeacherUnavailability[]
    }
  }

  // 4.d تحميل القاعات (جدول جديد — اختياري)
  let roomsData: Room[] = []
  {
    const { data: rData, error: rErr } = await supabase
      .from('rooms')
      .select('id, name, room_type, capacity, school_id')
      .eq('school_id', schoolId)

    if (rErr) {
      if (isMissingTable(rErr)) {
        loadWarnings.push('جدول rooms غير موجود: لن تُراعى القاعات.')
      } else {
        throw new Error(`فشل تحميل القاعات: ${rErr.message}`)
      }
    } else {
      roomsData = (rData || []) as Room[]
    }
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

    // 4.e تحميل أوقات الدوام (جدول جديد — اختياري)
  let classSchedulesData: ClassSchedule[] = []
  {
    const { data: csData, error: csErr } = await supabase
      .from('class_schedule')
      .select('class_id, day_of_week, start_slot, end_slot')
      .eq('school_id', schoolId)

    if (csErr) {
      if (isMissingTable(csErr)) {
        loadWarnings.push('جدول class_schedule غير موجود: لن تُراعى أوقات الدوام.')
      } else {
        throw new Error(`فشل تحميل أوقات الدوام: ${csErr.message}`)
      }
    } else {
      classSchedulesData = (csData || []) as ClassSchedule[]
    }
  }
    // 9. تحميل المستويات (لترتيب الأقسام)
  const { data: levelsData, error: levelsErr } = await supabase
    .from('levels')
    .select('id, name, order_index')

  if (levelsErr) throw new Error(`فشل تحميل المستويات: ${levelsErr.message}`)

  // 8. تحويل الحجم الساعي: ضمان أن weekly_minutes موجود
  const subjectHours: SubjectHour[] = (hoursData || [])
    .filter((h: any) => h.class_id && h.subject_id && h.weekly_minutes > 0)
    .map((h: any) => ({
      class_id: h.class_id,
      subject_id: h.subject_id,
      weekly_minutes: h.weekly_minutes,
      session_minutes: h.session_minutes || 60,
    }))

  return {
    schoolId,
    schoolType,
    classes: (classesData || []) as ClassRow[],
    subjects: (subjectsData || []) as Subject[],
    teachers: (teachersData || []) as Teacher[],
    teacherSubjects: teacherSubjectsData as TeacherSubject[],
    teacherClasses: teacherClassesData as TeacherClass[],
    subjectHours,
    breaks,
    rooms: roomsData,
    teacherUnavailability: unavailabilityData,
    classSchedules: classSchedulesData,
        levels: (levelsData || []) as Level[],
    loadWarnings,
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
