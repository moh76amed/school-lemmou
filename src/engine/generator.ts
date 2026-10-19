import { loadGenerationInput } from './loader'
import { generateTimetable } from './scheduler'
import type { GenerationResult, Stage } from './types'

// ============================================================
// الواجهة الرئيسية لتوليد التوقيت
// ============================================================
export async function generate(
  schoolId: string,
  schoolType: Stage
): Promise<GenerationResult> {
  // 1. تحميل البيانات
  const input = await loadGenerationInput(schoolId, schoolType)

  // 2. توليد التوقيت
  const result = generateTimetable(input)

  return result
}

// ============================================================
// حفظ التوقيت في قاعدة البيانات
// ============================================================
export async function saveTimetable(
  schoolId: string,
  result: GenerationResult,
  supabase: any
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. حذف التوقيت القديم
    const { error: delErr } = await supabase
      .from('timetable_entries')
      .delete()
      .eq('school_id', schoolId)

    if (delErr) throw new Error(delErr.message)

    // 2. إدخال التوقيت الجديد
    if (result.entries.length === 0) {
      return { success: true }
    }

    const rows = result.entries.map(e => ({
      school_id: schoolId,
      class_id: e.class_id,
      subject_id: e.subject_id,
      teacher_id: e.teacher_id,
      day_of_week: e.day,
      start_slot: e.start_slot,
      duration_slots: e.duration_slots,
      room: e.room,
      is_break: e.is_break,
    }))

    const { error: insErr } = await supabase
      .from('timetable_entries')
      .insert(rows)

    if (insErr) throw new Error(insErr.message)

    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}