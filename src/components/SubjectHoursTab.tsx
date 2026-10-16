import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
}

type Column = {
  key: string
  label: string          // الاسم الكامل (للـ title)
  levelName: string      // مثال: "السنة الأولى"
  className: string      // مثال: "1" أو "2"
  classId: number
  levelOrder: number
  color?: string
}

type HoursMap = {
  [key: string]: number
}

type Props = {
  schoolId: string
  schoolType: string
}

export function SubjectHoursTab({ schoolId, schoolType }: Props) {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [columns, setColumns] = useState<Column[]>([])
  const [hours, setHours] = useState<HoursMap>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')

      const { data: subjectsData } = await supabase
        .from('subjects')
        .select('id, name, code, color')
        .eq('school_id', schoolId)
        .order('name')

      const { data: classesData } = await supabase
        .from('classes')
        .select('id, name, level_id, levels(name, order_index)')
        .eq('school_id', schoolId)

      // استخراج اسم السنة ورقم الفوج من اسم القسم
      // مثال: "السنة الأولى ابتدائي 1" → levelName="السنة الأولى ابتدائي", className="1"
      // مثال: "تحضيري 1" → levelName="تحضيري", className="1"
      const cols: Column[] = (classesData || [])
        .map((c: any) => {
          const fullName = c.name || ''
          const parts = fullName.trim().split(' ')
          const lastPart = parts[parts.length - 1]
          const isNumber = /^\d+$/.test(lastPart)

          const levelName = isNumber ? parts.slice(0, -1).join(' ') : fullName
          const className = isNumber ? lastPart : ''

          return {
            key: `c-${c.id}`,
            label: fullName,
            levelName,
            className,
            classId: c.id,
            levelOrder: c.levels?.order_index ?? 999,
          }
        })
        .sort((a, b) => {
          if (a.levelOrder !== b.levelOrder) return a.levelOrder - b.levelOrder
          return a.label.localeCompare(b.label, 'ar')
        })

      const { data: hoursData } = await supabase
        .from('subject_hours')
        .select('class_id, subject_id, weekly_hours')
        .eq('school_id', schoolId)

      const map: HoursMap = {}
      for (const h of hoursData || []) {
        if (h.class_id) {
          map[`${h.class_id}-${h.subject_id}`] = h.weekly_hours
        }
      }

      setSubjects(subjectsData || [])
      setColumns(cols)
      setHours(map)
      setLoading(false)
    }
    load()
  }, [schoolId, schoolType])

  function updateHour(classId: number, subjectId: number, value: number) {
    setHours(prev => ({
      ...prev,
      [`${classId}-${subjectId}`]: value,
    }))
    setSuccess(false)
  }

  function getHour(classId: number, subjectId: number): number {
    return hours[`${classId}-${subjectId}`] ?? 0
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    setSuccess(false)

    const rows: any[] = []
    for (const col of columns) {
      for (const subject of subjects) {
        const value = getHour(col.classId, subject.id)
        if (value > 0) {
          rows.push({
            school_id: schoolId,
            class_id: col.classId,
            subject_id: subject.id,
            weekly_hours: value,
            session_minutes: 60,
          })
        }
      }
    }

    if (rows.length === 0) {
      setSaving(false)
      setError('يجب إدخال ساعات لمادة واحدة على الأقل')
      return
    }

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

  if (columns.length === 0) {
    return (
      <div style={emptyTabStyle}>
        <div style={{ fontSize: 50, marginBottom: 10 }}>🎓</div>
        <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد أقسام</h3>
        <p style={{ color: '#64748b', marginTop: 8 }}>
          أضف أقسامًا أولًا من تبويبة "الأقسام"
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
            أدخل عدد الساعات لكل مادة في كل قسم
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
              <th style={stickySubjectHeader}>المادة</th>
              {columns.map(col => (
                <th key={col.key} style={compactThStyle} title={col.label}>
                  <div style={thLevelStyle}>{col.levelName}</div>
                  {col.className && (
                    <div style={thClassStyle}>{col.className}</div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map(subject => (
              <tr key={subject.id}>
                <td style={stickySubjectCell}>
                  <span style={{
                    display: 'inline-block',
                    width: 10, height: 10,
                    background: subject.color || '#ccc',
                    borderRadius: 2,
                    border: '1px solid #999',
                    marginLeft: 4,
                  }} />
                  {subject.name}
                </td>
                {columns.map(col => (
                  <td key={col.key} style={compactTdStyle}>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step={0.25}
                      value={getHour(col.classId, subject.id) || ''}
                      placeholder="0"
                      onChange={(e) => updateHour(col.classId, subject.id, Number(e.target.value) || 0)}
                      style={compactInputStyle}
                    />
                  </td>
                ))}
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
  fontSize: 11,
  tableLayout: 'auto',
}

// رأس عمود المادة
const stickySubjectHeader: React.CSSProperties = {
  position: 'sticky',
  right: 0,
  zIndex: 2,
  background: '#1e293b',
  color: 'white',
  padding: '6px 8px',
  textAlign: 'right',
  fontSize: 12,
  fontWeight: 'bold',
  border: '1px solid #334155',
  minWidth: 120,
  maxWidth: 140,
  whiteSpace: 'nowrap',
}

// رأس عمود القسم (يحتوي على سطرين)
const compactThStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: '4px 2px',
  textAlign: 'center',
  fontSize: 10,
  fontWeight: 'bold',
  border: '1px solid #334155',
  minWidth: 55,
  maxWidth: 70,
  width: 60,
  verticalAlign: 'middle',
}

// سطر اسم السنة
const thLevelStyle: React.CSSProperties = {
  fontSize: 10,
  lineHeight: 1.3,
  whiteSpace: 'normal',
  wordBreak: 'break-word',
  textAlign: 'center',
}

// سطر رقم الفوج
const thClassStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 'bold',
  marginTop: 2,
  color: '#FBBF24',
  lineHeight: 1,
}

// خلية المادة
const stickySubjectCell: React.CSSProperties = {
  position: 'sticky',
  right: 0,
  zIndex: 1,
  background: 'white',
  fontWeight: 'bold',
  padding: '4px 8px',
  textAlign: 'right',
  fontSize: 11,
  border: '1px solid #e2e8f0',
  minWidth: 120,
  maxWidth: 140,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

// خلية عادية
const compactTdStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  padding: 1,
  textAlign: 'center',
  fontSize: 11,
  minWidth: 55,
  maxWidth: 70,
  width: 60,
}

// input ضيق
const compactInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '4px 2px',
  fontSize: 12,
  border: '1px solid #cbd5e1',
  borderRadius: 3,
  textAlign: 'center',
  fontFamily: 'inherit',
  boxSizing: 'border-box',
}