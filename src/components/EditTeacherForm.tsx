import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
}

type ClassRow = {
  id: number
  name: string
  level_id: number | null
}

// level_id → order_index  (التحضيري = الأصغر ... الخامسة = الأكبر)
type LevelOrderMap = Record<number, number>

type ClassAssignment = {
  class_id: number
  class_name: string
  subject_id: number
  subject_name: string
  weekly_minutes: number
  enabled: boolean
}

type TeacherRow = {
  id: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  contract_type: string | null
  min_hours_per_week: number | null
  max_hours_per_week: number | null
  max_hours_per_day: number | null
  max_parallel_classes?: number | null
  teacher_subjects: { subjects: { id: number; name: string; color: string } | null }[] | null
}

type Props = {
  teacher: TeacherRow
  schoolId: string
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}

// دقائق → نص HH:MM
function minutesToHM(minutes: number): string {
  if (minutes === 0) return ''
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}:${m.toString().padStart(2, '0')}`
}

function hmToMinutes(input: string): number {
  const trimmed = input.trim()
  if (trimmed === '') return 0
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.round(parseFloat(trimmed) * 60)
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{1,2})$/)
  if (match) {
    const h = parseInt(match[1], 10)
    const m = parseInt(match[2], 10)
    if (m >= 60) return -1
    return h * 60 + m
  }
  return -1
}

// ترتيب الأقسام: حسب ترتيب المستوى (تحضيري ← الأولى ← ... ← الخامسة)
// ثم حسب الاسم بترتيب رقمي (1 ثم 2 ثم 10)
function sortClasses(list: ClassRow[], orderMap: LevelOrderMap): ClassRow[] {
  const orderOf = (c: ClassRow): number =>
    c.level_id !== null && orderMap[c.level_id] !== undefined ? orderMap[c.level_id] : 999

  return [...list].sort((a, b) => {
    const diff = orderOf(a) - orderOf(b)
    if (diff !== 0) return diff
    return a.name.localeCompare(b.name, 'ar', { numeric: true })
  })
}

// بناء قائمة (قسم × مادة) بالترتيب الصحيح، مع الحفاظ على الاختيارات السابقة
function buildAssignments(
  classList: ClassRow[],
  orderMap: LevelOrderMap,
  subjectIds: number[],
  subjectList: Subject[],
  previous: ClassAssignment[],
): ClassAssignment[] {
  const result: ClassAssignment[] = []

  for (const cls of sortClasses(classList, orderMap)) {
    for (const subjectId of subjectIds) {
      const subj = subjectList.find(s => s.id === subjectId)
      if (!subj) continue

      const existing = previous.find(
        a => a.class_id === cls.id && a.subject_id === subjectId
      )

      result.push({
        class_id: cls.id,
        class_name: cls.name,
        subject_id: subjectId,
        subject_name: subj.name,
        weekly_minutes: existing?.weekly_minutes ?? 240,
        enabled: existing?.enabled ?? false,
      })
    }
  }

  return result
}

export function EditTeacherForm({ teacher, schoolId, onSaved, onCancel, onDeleted }: Props) {
  const [firstName, setFirstName] = useState(teacher.first_name)
  const [lastName, setLastName] = useState(teacher.last_name)
  const [email, setEmail] = useState(teacher.email || '')
  const [phone, setPhone] = useState(teacher.phone || '')
  const [contractType, setContractType] = useState<'permanent' | 'contract' | 'vacation'>(
    (teacher.contract_type as any) || 'permanent'
  )
  const [minHoursWeek, setMinHoursWeek] = useState(teacher.min_hours_per_week ?? 0)
  const [maxHoursWeek, setMaxHoursWeek] = useState(teacher.max_hours_per_week ?? 30)
  const [maxHoursDay, setMaxHoursDay] = useState(teacher.max_hours_per_day ?? 6)
    const [maxParallel, setMaxParallel] = useState(teacher.max_parallel_classes ?? 1)

  const [subjects, setSubjects] = useState<Subject[]>([])
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [levelOrderMap, setLevelOrderMap] = useState<LevelOrderMap>({})
  const [selectedSubjects, setSelectedSubjects] = useState<number[]>([])
  const [assignments, setAssignments] = useState<ClassAssignment[]>([])

  const [loadingData, setLoadingData] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  // 1. تحميل البيانات (مواد + أقسام + مستويات + الربط الحالي للأستاذ)
  useEffect(() => {
    async function load() {
      const [subjectsRes, classesRes, levelsRes, teacherSubjectsRes, teacherClassesRes] =
        await Promise.all([
          supabase
            .from('subjects')
            .select('id, name, code, color')
            .eq('school_id', schoolId)
            .order('name'),
          supabase
            .from('classes')
            .select('id, name, level_id')
            .eq('school_id', schoolId),
          // جدول levels مشترك بين المؤسسات (بدون school_id) فلا نفلتر به
          supabase
            .from('levels')
            .select('id, order_index'),
          supabase
            .from('teacher_subjects')
            .select('subject_id')
            .eq('teacher_id', teacher.id),
          supabase
            .from('teacher_classes')
            .select('class_id, subject_id, weekly_minutes')
            .eq('teacher_id', teacher.id),
        ])

      if (classesRes.error) console.error('classes error:', classesRes.error)
      if (levelsRes.error) console.error('levels error:', levelsRes.error)

      const subjectsData: Subject[] = subjectsRes.data || []
      const classesData: ClassRow[] = classesRes.data || []
      const currentSubjectIds: number[] = (teacherSubjectsRes.data || []).map(
        (ts: any) => ts.subject_id
      )

      // خريطة: level_id → order_index (نستعمل المتغير المحلي مباشرة وليس الـ state)
      const orderMap: LevelOrderMap = {}
      for (const lvl of levelsRes.data || []) {
        orderMap[lvl.id] = lvl.order_index
      }

      // الاختيارات الحالية للأستاذ
      const previous: ClassAssignment[] = (teacherClassesRes.data || []).map((tc: any) => ({
        class_id: tc.class_id,
        class_name: '',
        subject_id: tc.subject_id,
        subject_name: '',
        weekly_minutes: tc.weekly_minutes,
        enabled: true,
      }))

      setSubjects(subjectsData)
      setClasses(classesData)
      setLevelOrderMap(orderMap)
      setSelectedSubjects(currentSubjectIds)
      setAssignments(
        buildAssignments(classesData, orderMap, currentSubjectIds, subjectsData, previous)
      )
      setLoadingData(false)
    }
    load()
  }, [teacher.id, schoolId])

  // 2. عند تغيير المواد المختارة → إعادة بناء الأقسام (مع الترتيب)
  useEffect(() => {
    if (loadingData) return
    setAssignments(prev =>
      buildAssignments(classes, levelOrderMap, selectedSubjects, subjects, prev)
    )
  }, [selectedSubjects, classes, subjects, levelOrderMap, loadingData])

  function toggleSubject(id: number) {
    setSelectedSubjects(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function toggleAssignment(classId: number, subjectId: number) {
    setAssignments(prev =>
      prev.map(a =>
        a.class_id === classId && a.subject_id === subjectId
          ? { ...a, enabled: !a.enabled }
          : a
      )
    )
  }

  function updateAssignmentMinutes(classId: number, subjectId: number, value: string) {
    const minutes = hmToMinutes(value)
    if (minutes < 0) return
    setAssignments(prev =>
      prev.map(a =>
        a.class_id === classId && a.subject_id === subjectId
          ? { ...a, weekly_minutes: minutes }
          : a
      )
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!firstName.trim() || !lastName.trim()) {
      setError('الاسم واللقب مطلوبان')
      return
    }
    if (selectedSubjects.length === 0) {
      setError('يجب اختيار مادة واحدة على الأقل')
      return
    }
    if (minHoursWeek > maxHoursWeek) {
      setError('الحد الأدنى للساعات لا يمكن أن يكون أكبر من الحد الأقصى')
      return
    }
    const activeAssignments = assignments.filter(a => a.enabled)
    if (activeAssignments.length === 0) {
      setError('يجب اختيار قسم واحد على الأقل لكل مادة')
      return
    }

    setSaving(true)

    const { error: teacherErr } = await supabase
      .from('teachers')
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        contract_type: contractType,
        min_hours_per_week: minHoursWeek,
        max_hours_per_week: maxHoursWeek,
        max_hours_per_day: maxHoursDay,
        max_parallel_classes: maxParallel,
      })
      .eq('id', teacher.id)

    if (teacherErr) {
      setSaving(false)
      setError(teacherErr.message)
      return
    }

    await supabase.from('teacher_subjects').delete().eq('teacher_id', teacher.id)
    await supabase.from('teacher_classes').delete().eq('teacher_id', teacher.id)

    const { error: subjErr } = await supabase
      .from('teacher_subjects')
      .insert(selectedSubjects.map(sid => ({ teacher_id: teacher.id, subject_id: sid })))

    if (subjErr) {
      setSaving(false)
      setError(subjErr.message)
      return
    }

    const { error: classErr } = await supabase
      .from('teacher_classes')
      .insert(
        activeAssignments.map(a => ({
          school_id: schoolId,
          teacher_id: teacher.id,
          class_id: a.class_id,
          subject_id: a.subject_id,
          weekly_minutes: a.weekly_minutes,
        }))
      )

    setSaving(false)
    if (classErr) {
      setError(classErr.message)
      return
    }
    onSaved()
  }

  async function handleDelete() {
    setSaving(true)
    await supabase.from('teacher_subjects').delete().eq('teacher_id', teacher.id)
    await supabase.from('teacher_classes').delete().eq('teacher_id', teacher.id)
    const { error: err } = await supabase.from('teachers').delete().eq('id', teacher.id)
    setSaving(false)
    if (err) {
      setError(err.message)
      setConfirmDelete(false)
    } else {
      onDeleted()
    }
  }

  if (loadingData) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0 }}>✏️ تعديل الأستاذ</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={grid2Style}>
            <label style={labelStyle}>
              اللقب *
              <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} style={inputStyle} autoFocus />
            </label>
            <label style={labelStyle}>
              الاسم *
              <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} style={inputStyle} />
            </label>
          </div>

          <div style={grid2Style}>
            <label style={labelStyle}>
              البريد الإلكتروني
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} dir="ltr" />
            </label>
            <label style={labelStyle}>
              الهاتف
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} dir="ltr" />
            </label>
          </div>

          <label style={labelStyle}>
            نوع التوظيف *
            <select value={contractType} onChange={(e) => setContractType(e.target.value as any)} style={inputStyle}>
              <option value="permanent">🟢 دائم</option>
              <option value="contract">🟡 متعاقد</option>
              <option value="vacation">🔵 استخلاف</option>
            </select>
          </label>

          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>⏱️ الحجم الساعاتي (بالساعات)</legend>
            <div style={grid3Style}>
              <label style={labelStyle}>
                الحد الأدنى أسبوعيًا
                <input type="number" min={0} max={40} value={minHoursWeek} onChange={(e) => setMinHoursWeek(Number(e.target.value))} style={inputStyle} />
              </label>
              <label style={labelStyle}>
                الحد الأقصى أسبوعيًا
                <input type="number" min={0} max={40} value={maxHoursWeek} onChange={(e) => setMaxHoursWeek(Number(e.target.value))} style={inputStyle} />
              </label>
              <label style={labelStyle}>
                الحد الأقصى يوميًا
                <input type="number" min={0} max={10} value={maxHoursDay} onChange={(e) => setMaxHoursDay(Number(e.target.value))} style={inputStyle} />
              </label>
                            <label style={labelStyle}>
                عدد الأقسام في نفس الحصة
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={maxParallel}
                  onChange={(e) => setMaxParallel(Math.max(1, Number(e.target.value) || 1))}
                  style={inputStyle}
                />
              </label>
            </div>
          </fieldset>

          <div style={{ marginTop: 10, marginBottom: 10 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              📚 المواد التي يدرّسها * ({selectedSubjects.length} مختارة)
            </div>
            <div style={subjectsBoxStyle}>
              {subjects.map(s => (
                <label key={s.id} style={checkboxLabelStyle}>
                  <input
                    type="checkbox"
                    checked={selectedSubjects.includes(s.id)}
                    onChange={() => toggleSubject(s.id)}
                    style={{ marginLeft: 8, width: 16, height: 16, cursor: 'pointer' }}
                  />
                  <span
                    style={{
                      display: 'inline-block',
                      width: 14,
                      height: 14,
                      background: s.color || '#ccc',
                      borderRadius: 3,
                      border: '1px solid #999',
                      marginLeft: 6,
                      marginRight: 4,
                      verticalAlign: 'middle',
                    }}
                  />
                  {s.name} {s.code ? <span style={{ color: '#64748b', fontSize: 12 }}>({s.code})</span> : ''}
                </label>
              ))}
            </div>
          </div>

          {assignments.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
                🎓 الأقسام التي يدرّسها ({assignments.filter(a => a.enabled).length} مختارة)
              </div>
              <div style={classesBoxStyle}>
                {assignments.map(a => (
                  <div
                    key={`${a.class_id}-${a.subject_id}`}
                    style={{
                      ...classRowStyle,
                      background: a.enabled ? '#eff6ff' : 'white',
                      border: a.enabled ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={a.enabled}
                      onChange={() => toggleAssignment(a.class_id, a.subject_id)}
                      style={{ width: 16, height: 16, cursor: 'pointer' }}
                    />
                    <div style={{ flex: 1, fontWeight: a.enabled ? 'bold' : 'normal', fontSize: 13 }}>
                      {a.class_name}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: '#6366f1',
                        background: '#e0e7ff',
                        padding: '2px 6px',
                        borderRadius: 4,
                        fontWeight: 'bold',
                      }}
                    >
                      {a.subject_name}
                    </div>
                    <input
                      type="text"
                      value={minutesToHM(a.weekly_minutes)}
                      onChange={(e) => updateAssignmentMinutes(a.class_id, a.subject_id, e.target.value)}
                      disabled={!a.enabled}
                      placeholder="0:00"
                      dir="ltr"
                      style={{
                        width: 70,
                        padding: '4px 6px',
                        fontSize: 12,
                        border: '1px solid #cbd5e1',
                        borderRadius: 4,
                        textAlign: 'center',
                        fontFamily: 'monospace',
                        opacity: a.enabled ? 1 : 0.5,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <div style={errorStyle}>{error}</div>}

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{teacher.last_name} {teacher.first_name}"؟
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#7f1d1d' }}>
                سيتم حذف الأستاذ وكل ارتباطاته بالمواد والأقسام نهائيًا.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={handleDelete} disabled={saving} style={deleteBtnStyle}>
                  {saving ? '...' : '🗑️ نعم، احذف نهائيًا'}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} style={secondaryBtnStyle}>
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <div style={actionsStyle}>
              <div style={{ display: 'flex', gap: 10, flex: 1 }}>
                <button type="submit" disabled={saving} style={primaryBtnStyle}>
                  {saving ? '... جاري الحفظ' : '💾 حفظ التعديلات'}
                </button>
                <button type="button" onClick={onCancel} style={secondaryBtnStyle}>
                  إلغاء
                </button>
              </div>
              <button type="button" onClick={() => setConfirmDelete(true)} style={deleteBtnOutlineStyle}>
                🗑️ حذف
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}

// ============================================================
// الأنماط
// ============================================================
const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: 20,
}

const modalStyle: React.CSSProperties = {
  background: 'white',
  padding: 30,
  borderRadius: 12,
  width: 720,
  maxWidth: '100%',
  maxHeight: '92vh',
  overflowY: 'auto',
  boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
  direction: 'rtl',
  fontFamily: 'Arial',
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 20,
}

const closeBtnStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  fontSize: 28,
  cursor: 'pointer',
  color: '#64748b',
  lineHeight: 1,
  padding: 0,
  width: 30,
  height: 30,
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 14,
  fontWeight: 'bold',
  fontSize: 14,
  color: '#1e293b',
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: 10,
  marginTop: 6,
  fontSize: 15,
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  boxSizing: 'border-box',
  fontFamily: 'inherit',
}

const grid2Style: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 12,
}

const grid3Style: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr 1fr',
  gap: 10,
}

const fieldsetStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  padding: '10px 15px 15px',
  marginBottom: 14,
}

const legendStyle: React.CSSProperties = {
  fontWeight: 'bold',
  fontSize: 14,
  color: '#1e293b',
  padding: '0 6px',
}

const subjectsBoxStyle: React.CSSProperties = {
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  padding: 12,
  maxHeight: 120,
  overflowY: 'auto',
  background: '#f8fafc',
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 8,
}

const classesBoxStyle: React.CSSProperties = {
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  padding: 8,
  maxHeight: 300,
  overflowY: 'auto',
  background: '#f8fafc',
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
}

const classRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 8px',
  borderRadius: 4,
}

const checkboxLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  fontSize: 13,
  padding: '4px 8px',
  borderRadius: 4,
  background: 'white',
  border: '1px solid #e2e8f0',
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
}

const confirmBoxStyle: React.CSSProperties = {
  background: '#fef2f2',
  border: '1px solid #fecaca',
  padding: 15,
  borderRadius: 8,
  marginTop: 15,
}

const actionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 10,
  marginTop: 20,
  justifyContent: 'space-between',
  alignItems: 'center',
}

const primaryBtnStyle: React.CSSProperties = {
  flex: 1,
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: 12,
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 15,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}

const secondaryBtnStyle: React.CSSProperties = {
  background: '#e2e8f0',
  color: '#1e293b',
  border: 'none',
  padding: '12px 20px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 15,
  fontFamily: 'inherit',
}

const deleteBtnStyle: React.CSSProperties = {
  background: '#dc2626',
  color: 'white',
  border: 'none',
  padding: '10px 20px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}

const deleteBtnOutlineStyle: React.CSSProperties = {
  background: 'transparent',
  color: '#dc2626',
  border: '1px solid #dc2626',
  padding: '10px 16px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}