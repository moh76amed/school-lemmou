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
  levels: { name: string; order_index: number }[] | null
}

type ClassAssignment = {
  class_id: number
  class_name: string
  subject_id: number
  subject_name: string
  weekly_minutes: number
  enabled: boolean
}

type Props = {
  schoolId: string
  onSaved: () => void
  onCancel: () => void
}

// دقائق → نص HH:MM
function minutesToHM(minutes: number): string {
  if (minutes === 0) return ''
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}:${m.toString().padStart(2, '0')}`
}

// نص HH:MM → دقائق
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

export function AddTeacherForm({ schoolId, onSaved, onCancel }: Props) {
  // البيانات الأساسية
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  // نوع التوظيف
  const [contractType, setContractType] = useState<'permanent' | 'contract' | 'vacation'>('permanent')

  // الحجم الساعاتي
  const [minHoursWeek, setMinHoursWeek] = useState(0)
  const [maxHoursWeek, setMaxHoursWeek] = useState(30)
  const [maxHoursDay, setMaxHoursDay] = useState(6)

  // المواد
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [selectedSubjects, setSelectedSubjects] = useState<number[]>([])
  const [loadingSubjects, setLoadingSubjects] = useState(true)

  // الأقسام
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [assignments, setAssignments] = useState<ClassAssignment[]>([])

  // الحالة
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // تحميل المواد والأقسام
  useEffect(() => {
    async function load() {
      const { data: subjectsData } = await supabase
        .from('subjects')
        .select('id, name, code, color')
        .eq('school_id', schoolId)
        .order('name')

      const { data: classesData } = await supabase
        .from('classes')
        .select('id, name, level_id, levels(name, order_index)')
        .eq('school_id', schoolId)

      setSubjects(subjectsData || [])
      setClasses(classesData || [])
      setLoadingSubjects(false)
    }
    load()
  }, [schoolId])

  // عند تغيير المواد المختارة → نعيد بناء قائمة الأقسام
  useEffect(() => {
    const newAssignments: ClassAssignment[] = []
    
    // 1. ترتيب الأقسام حسب المستوى (order_index) ثم الاسم
    const sortedClasses = [...classes].sort((a, b) => {
      // التصحيح: Supabase يرجع الكائن مباشرة وليس مصفوفة
      const orderA = (a.levels as any)?.order_index ?? 999
      const orderB = (b.levels as any)?.order_index ?? 999
      if (orderA !== orderB) return orderA - orderB
      return a.name.localeCompare(b.name, 'ar')
    })

    // 2. بناء المهام بالترتيب
    for (const cls of sortedClasses) {
      for (const subjectId of selectedSubjects) {
        const subj = subjects.find(s => s.id === subjectId)
        if (!subj) continue

        const existing = assignments.find(
          a => a.class_id === cls.id && a.subject_id === subjectId
        )

        newAssignments.push({
          class_id: cls.id,
          class_name: cls.name,
          subject_id: subjectId,
          subject_name: subj.name,
          weekly_minutes: existing?.weekly_minutes ?? 240,
          enabled: existing?.enabled ?? false,
        })
      }
    }
    setAssignments(newAssignments)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSubjects, classes, subjects])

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

    // 1. إضافة الأستاذ
    const { data: newTeacher, error: teacherErr } = await supabase
      .from('teachers')
      .insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        is_teacher: true,
        contract_type: contractType,
        min_hours_per_week: minHoursWeek,
        max_hours_per_week: maxHoursWeek,
        max_hours_per_day: maxHoursDay,
        school_id: schoolId,
      })
      .select()
      .single()

    if (teacherErr || !newTeacher) {
      setSaving(false)
      setError(teacherErr?.message || 'فشل إنشاء الأستاذ')
      return
    }

    // 2. ربط المواد
    const { error: linkErr } = await supabase
      .from('teacher_subjects')
      .insert(
        selectedSubjects.map(sid => ({
          teacher_id: newTeacher.id,
          subject_id: sid,
        }))
      )

    if (linkErr) {
      setSaving(false)
      setError(linkErr.message)
      return
    }

    // 3. ربط الأقسام + الدقائق
    const { error: classesErr } = await supabase
      .from('teacher_classes')
      .insert(
        activeAssignments.map(a => ({
          school_id: schoolId,
          teacher_id: newTeacher.id,
          class_id: a.class_id,
          subject_id: a.subject_id,
          weekly_minutes: a.weekly_minutes,
        }))
      )

    setSaving(false)

    if (classesErr) {
      setError(classesErr.message)
      return
    }

    onSaved()
  }

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0 }}>➕ أستاذ جديد</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* البيانات الأساسية */}
          <div style={grid2Style}>
            <label style={labelStyle}>
              اللقب *
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                style={inputStyle}
                autoFocus
              />
            </label>

            <label style={labelStyle}>
              الاسم *
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                style={inputStyle}
              />
            </label>
          </div>

          <div style={grid2Style}>
            <label style={labelStyle}>
              البريد الإلكتروني
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inputStyle}
                dir="ltr"
              />
            </label>

            <label style={labelStyle}>
              الهاتف
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={inputStyle}
                dir="ltr"
              />
            </label>
          </div>

          {/* نوع التوظيف */}
          <label style={labelStyle}>
            نوع التوظيف *
            <select
              value={contractType}
              onChange={(e) => setContractType(e.target.value as any)}
              style={inputStyle}
            >
              <option value="permanent">🟢 دائم</option>
              <option value="contract">🟡 متعاقد</option>
              <option value="vacation">🔵 استخلاف</option>
            </select>
          </label>

          {/* الحجم الساعاتي */}
          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>⏱️ الحجم الساعاتي (بالساعات)</legend>
            <div style={grid3Style}>
              <label style={labelStyle}>
                الحد الأدنى أسبوعيًا
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={minHoursWeek}
                  onChange={(e) => setMinHoursWeek(Number(e.target.value))}
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                الحد الأقصى أسبوعيًا
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={maxHoursWeek}
                  onChange={(e) => setMaxHoursWeek(Number(e.target.value))}
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                الحد الأقصى يوميًا
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={maxHoursDay}
                  onChange={(e) => setMaxHoursDay(Number(e.target.value))}
                  style={inputStyle}
                />
              </label>
            </div>
          </fieldset>

          {/* المواد */}
          <div style={{ marginTop: 10, marginBottom: 10 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              📚 المواد التي يدرّسها * ({selectedSubjects.length} مختارة)
            </div>
            {loadingSubjects ? (
              <div style={{ color: '#64748b', padding: 10 }}>جاري التحميل...</div>
            ) : subjects.length === 0 ? (
              <div style={{ color: '#991b1b', padding: 10, background: '#fee2e2', borderRadius: 6, fontSize: 13 }}>
                ⚠️ لا توجد مواد في هذه المؤسسة. أضف مواد أولًا من تبويبة "المواد".
              </div>
            ) : (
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
            )}
          </div>

          {/* الأقسام */}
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
                    <div style={{
                      fontSize: 11,
                      color: '#6366f1',
                      background: '#e0e7ff',
                      padding: '2px 6px',
                      borderRadius: 4,
                      fontWeight: 'bold'
                    }}>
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

          <div style={actionsStyle}>
            <button
              type="submit"
              disabled={saving || loadingSubjects}
              style={primaryBtnStyle}
            >
              {saving ? '... جاري الحفظ' : '💾 حفظ الأستاذ'}
            </button>
            <button type="button" onClick={onCancel} style={secondaryBtnStyle}>
              إلغاء
            </button>
          </div>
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

const actionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 10,
  marginTop: 20,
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