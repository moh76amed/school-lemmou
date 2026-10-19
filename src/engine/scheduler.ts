import type {
  GenerationInput,
  GenerationResult,
  ScheduledEntry,
  Assignment,
} from './types'
import {
  computeSessionsNeeded,
  computeDurationSlots,
  isSlotBlockedByBreak,
} from './loader'
import { DAYS_COUNT, SLOTS_PER_DAY } from './types'

// ============================================================
// الخوارزمية الرئيسية: توليد التوقيت
// ============================================================
export function generateTimetable(input: GenerationInput): GenerationResult {
  const startTime = performance.now()

  // 1. بناء "المهام" (Assignment) لكل مادة في كل قسم
  const assignments = buildAssignments(input)

  // 2. ترتيب المهام: الأصعب أولاً (الحصص الأكثر / المخابر أولاً)
  assignments.sort((a, b) => {
    if (a.is_lab !== b.is_lab) return a.is_lab ? -1 : 1
    return b.sessions_needed - a.sessions_needed
  })

  // 3. تهيئة شبكة القسم (للفحص السريع)
  //    grid[classId][day][slot] = true (مشغول) / false (متاح)
  const classGrid: { [classId: number]: boolean[][] } = {}
  for (const c of input.classes) {
    classGrid[c.id] = Array.from({ length: DAYS_COUNT }, () =>
      Array(SLOTS_PER_DAY + 1).fill(false)
    )
  }

  // 4. تهيئة شبكة الأستاذ (لتفادي التعارض)
  const teacherGrid: { [teacherId: string]: boolean[][] } = {}
  for (const t of input.teachers) {
    teacherGrid[t.id] = Array.from({ length: DAYS_COUNT }, () =>
      Array(SLOTS_PER_DAY + 1).fill(false)
    )
  }

  // 5. تتبع الحصص المُوزّعة لكل أستاذ في اليوم
  const teacherDailyLoad: { [teacherId: string]: number[] } = {}
  for (const t of input.teachers) {
    teacherDailyLoad[t.id] = Array(DAYS_COUNT).fill(0)
  }

  // 6. تتبع الحصص المُوزّعة لكل أستاذ في الأسبوع
  const teacherWeeklyLoad: { [teacherId: string]: number } = {}
  for (const t of input.teachers) {
    teacherWeeklyLoad[t.id] = 0
  }

  const placed: ScheduledEntry[] = []
  const unplaced: Assignment[] = []

  // 7. توزيع المهام
  for (const a of assignments) {
    let remaining = a.sessions_needed

    while (remaining > 0) {
      const entry = tryPlaceOne(
        a,
        input,
        classGrid,
        teacherGrid,
        teacherDailyLoad,
        teacherWeeklyLoad
      )

      if (entry) {
        placed.push(entry)
        // تحديث الشبكات
        markPlacement(
          entry,
          classGrid,
          teacherGrid,
          teacherDailyLoad,
          teacherWeeklyLoad
        )
        remaining--
      } else {
        // لا يمكن وضع الحصة
        unplaced.push({ ...a, sessions_needed: remaining })
        break
      }
    }
  }

  const endTime = performance.now()

  return {
    entries: placed,
    unplaced,
    stats: {
      total_assignments: assignments.length,
      placed: placed.length,
      unplaced: unplaced.reduce((sum, a) => sum + a.sessions_needed, 0),
      duration_ms: Math.round(endTime - startTime),
    },
  }
}

// ============================================================
// بناء قائمة المهام
// ============================================================
function buildAssignments(input: GenerationInput): Assignment[] {
  const result: Assignment[] = []

  for (const cls of input.classes) {
    for (const sh of input.subjectHours) {
      if (sh.class_id !== cls.id) continue

      // إيجاد أستاذ يدرّس هذه المادة
      const candidates = input.teacherSubjects
        .filter(ts => ts.subject_id === sh.subject_id)
        .map(ts => ts.teacher_id)

      if (candidates.length === 0) {
        console.warn(
          `⚠️ مادة ${sh.subject_id} في قسم ${cls.id} بدون أستاذ`
        )
        continue
      }

      // نأخذ أول أستاذ متاح (الأفضل: الأقل تحميلًا)
      const teacherId = pickBestTeacher(candidates)

      const sessionsNeeded = computeSessionsNeeded(
        sh.weekly_minutes,
        sh.session_minutes
      )
      const durationSlots = computeDurationSlots(sh.session_minutes)

      result.push({
        class_id: cls.id,
        subject_id: sh.subject_id,
        teacher_id: teacherId,
        sessions_needed: sessionsNeeded,
        session_duration: durationSlots,
        is_lab: false,
      })
    }
  }

  return result
}

// اختيار أفضل أستاذ (الأقل تحميلًا — بسيط حاليًا)
function pickBestTeacher(candidates: string[]): string {
  // نأخذ أول أستاذ (يمكن تحسينه لاحقًا بتوزيع الأحمال)
  return candidates[0]
}

// ============================================================
// محاولة وضع حصة واحدة
// ============================================================
function tryPlaceOne(
  a: Assignment,
  input: GenerationInput,
  classGrid: { [id: number]: boolean[][] },
  teacherGrid: { [id: string]: boolean[][] },
  teacherDailyLoad: { [id: string]: number[] },
  teacherWeeklyLoad: { [id: string]: number }
): ScheduledEntry | null {
  const teacher = input.teachers.find(t => t.id === a.teacher_id)
  if (!teacher) return null

  const maxDailyHours = teacher.max_hours_per_day ?? 6
  const maxWeeklyHours = teacher.max_hours_per_week ?? 30
  const hoursPerSession = a.session_duration * 15 / 60  // الدقائق ÷ 60

  // جرّب كل الأيام
  for (let day = 0; day < DAYS_COUNT; day++) {
    // تحقق من الحد اليومي
    if (teacherDailyLoad[a.teacher_id][day] + hoursPerSession > maxDailyHours) {
      continue
    }

    // تحقق من الحد الأسبوعي
    if (teacherWeeklyLoad[a.teacher_id] + hoursPerSession > maxWeeklyHours) {
      continue
    }

    // جرّب كل خانة
    for (let slot = 1; slot <= SLOTS_PER_DAY - a.session_duration + 1; slot++) {
      if (canPlace(a, day, slot, input, classGrid, teacherGrid)) {
        return {
          class_id: a.class_id,
          subject_id: a.subject_id,
          teacher_id: a.teacher_id,
          day,
          start_slot: slot,
          duration_slots: a.session_duration,
          room: null,
          is_break: false,
        }
      }
    }
  }

  return null
}

// ============================================================
// فحص إذا كان يمكن وضع الحصة في هذا الموضع
// ============================================================
function canPlace(
  a: Assignment,
  day: number,
  slot: number,
  input: GenerationInput,
  classGrid: { [id: number]: boolean[][] },
  teacherGrid: { [id: string]: boolean[][] }
): boolean {
  const endSlot = slot + a.session_duration - 1

  // 1. فحص القسم
  for (let s = slot; s <= endSlot; s++) {
    if (classGrid[a.class_id][day][s]) return false
    if (isSlotBlockedByBreak(input.breaks, a.class_id, day, s)) return false
  }

  // 2. فحص الأستاذ
  for (let s = slot; s <= endSlot; s++) {
    if (teacherGrid[a.teacher_id][day][s]) return false
  }

  return true
}

// ============================================================
// تحديث الشبكات بعد وضع حصة
// ============================================================
function markPlacement(
  entry: ScheduledEntry,
  classGrid: { [id: number]: boolean[][] },
  teacherGrid: { [id: string]: boolean[][] },
  teacherDailyLoad: { [id: string]: number[] },
  teacherWeeklyLoad: { [id: string]: number }
) {
  const endSlot = entry.start_slot + entry.duration_slots - 1
  const hours = entry.duration_slots * 15 / 60

  for (let s = entry.start_slot; s <= endSlot; s++) {
    classGrid[entry.class_id][entry.day][s] = true
    teacherGrid[entry.teacher_id][entry.day][s] = true
  }

  teacherDailyLoad[entry.teacher_id][entry.day] += hours
  teacherWeeklyLoad[entry.teacher_id] += hours
}