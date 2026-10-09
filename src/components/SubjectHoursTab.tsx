import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
}

type Level = {
  id: number
  name: string
  code: string | null
  order_index: number
}

type HoursMap = {
  // key: `${level_id}-${subject_id}`
  [key: string]: number
}

type Props = {
  schoolId: string
  schoolType: string
}

export function SubjectHoursTab({ schoolId, schoolType }: Props) {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [levels, setLevels] = useState<Level[]>([])
  const [hours, setHours] = useState<HoursMap>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  // تحميل البيانات
  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')

      // 1. المواد
      const { data: subjectsData } = await supabase
        .from('subjects')
        .select('id, name, code, color')
        .eq('school_id', schoolId)
        .order('name')

            // 2. المستويات (مفلترة حسب طور المؤسسة)
      const { data: levelsData } = await supabase
        .from('levels')
        .select('id, name, code, order_index, stage')
        .eq('stage', schoolType)
        .order('order_index')

      // 3. القيم الحالية
      const { data: hoursData } = await supabase
        .from('subject_hours')
        .select('level_id, subject_id, weekly_hours')
        .eq('school_id', schoolId)

      const map: HoursMap = {}
      for (const h of hoursData || []) {
        map[`${h.level_id}-${h.subject_id}`] = h.weekly_hours
      }

      setSubjects(subjectsData || [])
      setLevels(levelsData || [])
      setHours(map)
      setLoading(false)
    }
    load()
  }, [schoolId])

  function updateHour(levelId: number, subjectId: number, value: number) {
    setHours(prev => ({
      ...prev,
      [`${levelId}-${subjectId}`]: value,
    }))
    setSuccess(false)
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    setSuccess(false)

    // بناء قائمة الصفوف للإدراج/التحديث
    const rows = []
    for (const level of levels) {
      for (const subject of subjects) {
        const key = `${level.id}-${subject.id}`
        const hoursValue = hours[key] ?? 0
        if (hoursValue > 0) {
          rows.push({
            school_id: schoolId,
            level_id: level.id,
            subject_id: subject.id,
            weekly_hours: hoursValue,
            session_minutes: 45,  // افتراضي
          })
        }
      }
    }

    if (rows.length === 0) {
      setSaving(false)
      setError('يجب إدخال ساعات لمادة واحدة على الأقل')
      return
    }

    // حذف القديم ثم إدراج الجديد (أبسط طريقة)
    const { error: delErr } = await supabase
      .from('subject_hours')
      .delete()
      .eq('school_id', schoolId)

    if (delErr) {
      setSaving(false)
      setError(delErr.message)
      return
    }

    const { error: insErr } = await supabase
      .from('subject_hours')
      .insert(rows)

    setSaving(false)
    if (insErr) {
      setError(insErr.message)
    } else {
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    }
  }

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>

  if (subjects.length === 0) {
    return (
      <div style={emptyTabStyle}>
        <div style={{ fontSize: 50, marginBottom: 10 }}>📚</div>
        <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد مواد</h3>
        <p style={{ color: '#64748b', marginTop: 8 }}>
          أضف مواد أولًا من تبويبة "المواد"
        </p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 'bold', fontSize: 16, color: '#1e293b' }}>
            ⏱️ الحجم الساعي الأسبوعي
          </div>
          <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            أدخل عدد الساعات الأسبوعية لكل مادة في كل مستوى
          </div>
        </div>
        <button onClick={handleSave} disabled={saving} style={saveBtnStyle}>
          {saving ? '... جاري الحفظ' : '💾 حفظ الحجم الساعي'}
        </button>
      </div>

      {error && <div style={errorStyle}>{error}</div>}
      {success && <div style={successStyle}>✅ تم حفظ الحجم الساعي بنجاح</div>}

      <div style={{ overflowX: 'auto' }}>
        <table style={gridStyle}>
          <thead>
            <tr>
              <th style={{ ...thGridStyle, position: 'sticky', right: 0, zIndex: 2, background: '#1e293b', minWidth: 180 }}>
                المادة
              </th>
              {levels.map(level => (
                <th key={level.id} style={thGridStyle}>
                  <div style={{ fontWeight: 'bold' }}>{level.name}</div>
                  {level.code && (
                    <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>
                      {level.code}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map(subject => (
              <tr key={subject.id}>
                <td style={{ ...tdGridStyle, position: 'sticky', right: 0, zIndex: 1, background: 'white', fontWeight: 'bold' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{
                      display: 'inline-block',
                      width: 12, height: 12,
                      background: subject.color || '#ccc',
                      borderRadius: 3,
                      border: '1px solid #999',
                    }} />
                    {subject.name}
                  </div>
                </td>
                {levels.map(level => {
                  const key = `${level.id}-${subject.id}`
                  const value = hours[key] ?? 0
                  return (
                    <td key={level.id} style={tdGridStyle}>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={value === 0 ? '' : value}
                        placeholder="0"
                        onChange={(e) => updateHour(level.id, subject.id, Number(e.target.value) || 0)}
                        style={cellInputStyle}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ============================================================
// الأنماط
// ============================================================
const emptyTabStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: 40,
}

const saveBtnStyle: React.CSSProperties = {
  background: '#16a34a',
  color: 'white',
  border: 'none',
  padding: '10px 20px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
}

const successStyle: React.CSSProperties = {
  background: '#dcfce7',
  color: '#166534',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
}

const gridStyle: React.CSSProperties = {
  borderCollapse: 'collapse',
  width: '100%',
  fontSize: 13,
}

const thGridStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: '10px 8px',
  textAlign: 'center',
  fontSize: 12,
  fontWeight: 'bold',
  border: '1px solid #334155',
  minWidth: 90,
}

const tdGridStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  padding: 4,
  textAlign: 'center',
  fontSize: 13,
}

const cellInputStyle: React.CSSProperties = {
  width: '100%',
  padding: 6,
  fontSize: 14,
  border: '1px solid #cbd5e1',
  borderRadius: 4,
  textAlign: 'center',
  fontFamily: 'inherit',
  boxSizing: 'border-box',
}