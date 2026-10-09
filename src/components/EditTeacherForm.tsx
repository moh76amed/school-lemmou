import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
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
  teacher_subjects: { subjects: { id: number; name: string; color: string } | null }[] | null
}

type Props = {
  teacher: TeacherRow
  schoolId: string
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}

export function EditTeacherForm({ teacher, schoolId, onSaved, onCancel, onDeleted }: Props) {
  // البيانات الأساسية
  const [firstName, setFirstName] = useState(teacher.first_name)
  const [lastName, setLastName] = useState(teacher.last_name)
  const [email, setEmail] = useState(teacher.email || '')
  const [phone, setPhone] = useState(teacher.phone || '')

  // نوع التوظيف
  const [contractType, setContractType] = useState<'permanent' | 'contract' | 'vacation'>(
    (teacher.contract_type as any) || 'permanent'
  )

  // الحجم الساعاتي
  const [minHoursWeek, setMinHoursWeek] = useState(teacher.min_hours_per_week ?? 0)
  const [maxHoursWeek, setMaxHoursWeek] = useState(teacher.max_hours_per_week ?? 30)
  const [maxHoursDay, setMaxHoursDay] = useState(teacher.max_hours_per_day ?? 6)

  // المواد
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [selectedSubjects, setSelectedSubjects] = useState<number[]>([])
  const [loadingSubjects, setLoadingSubjects] = useState(true)

  // الحالة
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  // 1. تحميل المواد المتاحة في المؤسسة
  useEffect(() => {
    supabase
      .from('subjects')
      .select('id, name, code, color')
      .eq('school_id', schoolId)
      .order('name')
      .then(({ data }) => {
        setSubjects(data || [])
        setLoadingSubjects(false)
      })
  }, [schoolId])

  // 2. تحميل المواد الحالية للأستاذ
  useEffect(() => {
    if (teacher.teacher_subjects) {
      const ids = teacher.teacher_subjects
        .map(ts => ts.subjects?.id)
        .filter((id): id is number => id !== undefined)
      setSelectedSubjects(ids)
    }
  }, [teacher.id])

  function toggleSubject(id: number) {
    setSelectedSubjects(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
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

    setSaving(true)

    // 1. تحديث بيانات الأستاذ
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
      })
      .eq('id', teacher.id)

    if (teacherErr) {
      setSaving(false)
      setError(teacherErr.message)
      return
    }

    // 2. حذف الروابط القديمة
    await supabase
      .from('teacher_subjects')
      .delete()
      .eq('teacher_id', teacher.id)

    // 3. إضافة الروابط الجديدة
    const { error: linkErr } = await supabase
      .from('teacher_subjects')
      .insert(
        selectedSubjects.map(sid => ({
          teacher_id: teacher.id,
          subject_id: sid,
        }))
      )

    setSaving(false)

    if (linkErr) {
      setError(linkErr.message)
      return
    }

    onSaved()
  }

  async function handleDelete() {
    setSaving(true)

    // حذف الروابط أولًا (احتياطًا)
    await supabase
      .from('teacher_subjects')
      .delete()
      .eq('teacher_id', teacher.id)

    // حذف الأستاذ
    const { error: err } = await supabase
      .from('teachers')
      .delete()
      .eq('id', teacher.id)

    setSaving(false)
    if (err) {
      setError(err.message)
      setConfirmDelete(false)
    } else {
      onDeleted()
    }
  }

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0 }}>✏️ تعديل الأستاذ</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* البيانات الأساسية (اللقب أولًا) */}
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
                ⚠️ لا توجد مواد في هذه المؤسسة.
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

          {error && <div style={errorStyle}>{error}</div>}

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{teacher.last_name} {teacher.first_name}"؟
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#7f1d1d' }}>
                سيتم حذف الأستاذ وكل ارتباطاته بالمواد نهائيًا.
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
                <button type="submit" disabled={saving || loadingSubjects} style={primaryBtnStyle}>
                  {saving ? '... جاري الحفظ' : '💾 حفظ التعديلات'}
                </button>
                <button type="button" onClick={onCancel} style={secondaryBtnStyle}>
                  إلغاء
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                style={deleteBtnOutlineStyle}
              >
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
  width: 620,
  maxWidth: '100%',
  maxHeight: '90vh',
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
  maxHeight: 200,
  overflowY: 'auto',
  background: '#f8fafc',
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 8,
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