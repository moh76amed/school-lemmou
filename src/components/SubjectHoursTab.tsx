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
  label: string
  levelName: string
  className: string
  classId: number
  levelOrder: number
}

type MinutesMap = {
  [key: string]: number
}

type Props = {
  schoolId: string
  schoolType: string
}

// دقائق → نص HH:MM (مثال: 1365 → "22:45", 300 → "5:00", 45 → "0:45")
function minutesToHM(minutes: number): string {
  if (minutes === 0) return ''
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}:${m.toString().padStart(2, '0')}`
}

// نص HH:MM → دقائق
// يقبل: "5" → 300، "5:00" → 300، "4:30" → 270، "22:45" → 1365
function hmToMinutes(input: string): number {
  const trimmed = input.trim()
  if (trimmed === '') return 0

  // إذا كان رقمًا فقط (مثل "5" أو "5.5")
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const hours = parseFloat(trimmed)
    return Math.round(hours * 60)
  }

  // إذا كان بصيغة H:MM أو HH:MM
  const match = trimmed.match(/^(\d{1,2}):(\d{1,2})$/)
  if (match) {
    const h = parseInt(match[1], 10)
    const m = parseInt(match[2], 10)
    if (m >= 60) return -1 // خطأ
    return h * 60 + m
  }

  return -1 // خطأ في الصيغة
}

export function SubjectHoursTab({ schoolId, schoolType }: Props) {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [columns, setColumns] = useState<Column[]>([])
  const [minutes, setMinutes] = useState<MinutesMap>({})
  const [inputs, setInputs] = useState<{ [key: string]: string }>({})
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
        .select('class_id, subject_id, weekly_minutes')
        .eq('school_id', schoolId)

      const map: MinutesMap = {}
      const inputsMap: { [key: string]: string } = {}
      for (const h of hoursData || []) {
        if (h.class_id && h.weekly_minutes) {
          const key = `${h.class_id}-${h.subject_id}`
          map[key] = h.weekly_minutes
          inputsMap[key] = minutesToHM(h.weekly_minutes)
        }
      }

      setSubjects(subjectsData || [])
      setColumns(cols)
      setMinutes(map)
      setInputs(inputsMap)
      setLoading(false)
    }
    load()
  }, [schoolId, schoolType])

  function handleInputChange(classId: number, subjectId: number, value: string) {
    const key = `${classId}-${subjectId}`
    setInputs(prev => ({ ...prev, [key]: value }))

    const parsed = hmToMinutes(value)
    if (parsed >= 0) {
      setMinutes(prev => ({ ...prev, [key]: parsed }))
    }
    setSuccess(false)
  }

  function handleInputBlur(classId: number, subjectId: number) {
    const key = `${classId}-${subjectId}`
    const value = inputs[key] || ''
    const parsed = hmToMinutes(value)

    if (parsed < 0) {
      // صيغة خاطئة — أعد القيمة الأصلية
      const original = minutes[key] ?? 0
      setInputs(prev => ({ ...prev, [key]: minutesToHM(original) }))
      return
    }

    // صيغة صحيحة — وحّد العرض
    setInputs(prev => ({ ...prev, [key]: minutesToHM(parsed) }))
    setMinutes(prev => ({ ...prev, [key]: parsed }))
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    setSuccess(false)

    // تحقق من كل الحقول
    for (const col of columns) {
      for (const subject of subjects) {
        const key = `${col.classId}-${subject.id}`
        const inputVal = inputs[key]
        if (inputVal && inputVal.trim() !== '') {
          const parsed = hmToMinutes(inputVal)
          if (parsed < 0) {
            setSaving(false)
            setError(`صيغة خاطئة في "${subject.name}" / "${col.label}": "${inputVal}". استخدم مثل: 5 أو 4:30 أو 22:45`)
            return
          }
        }
      }
    }

    const rows: any[] = []
    for (const col of columns) {
      for (const subject of subjects) {
        const value = minutes[`${col.classId}-${subject.id}`] ?? 0
        if (value > 0) {
          rows.push({
            school_id: schoolId,
            class_id: col.classId,
            subject_id: subject.id,
            weekly_minutes: value,
            session_minutes: 60,
          })
        }
      }
    }

    if (rows.length === 0) {
      setSaving(false)
      setError('يجب إدخال وقت لمادة واحدة على الأقل')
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
            أدخل الوقت بالصيغة: <strong>س:دد</strong> (مثال: <code>5:00</code>، <code>4:30</code>، <code>22:45</code>) أو رقم فقط (<code>5</code> = 5 ساعات)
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
                {columns.map(col => {
                  const key = `${col.classId}-${subject.id}`
                  const inputValue = inputs[key] || ''
                  return (
                    <td key={col.key} style={compactTdStyle}>
                      <input
                        type="text"
                        value={inputValue}
                        placeholder="0"
                        onChange={(e) => handleInputChange(col.classId, subject.id, e.target.value)}
                        onBlur={() => handleInputBlur(col.classId, subject.id)}
                        style={compactInputStyle}
                        dir="ltr"
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
                                {/* صف المجموع */}
            <tr style={{ background: '#f1f5f9', fontWeight: 'bold' }}>
              <td style={totalStickyCellStyle}>
                ⏱️ المجموع
              </td>
              {columns.map(col => {
                let totalMinutes = 0
                for (const subject of subjects) {
                  totalMinutes += minutes[`${col.classId}-${subject.id}`] ?? 0
                }
                const totalText = minutesToHM(totalMinutes)
                return (
                  <td key={col.key} style={totalTdStyle}>
                    {totalText || '0:00'}
                  </td>
                )
              })}
            </tr>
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
  whiteSpace: 'pre-line',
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
}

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

const compactThStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: '4px 2px',
  textAlign: 'center',
  fontSize: 10,
  fontWeight: 'bold',
  border: '1px solid #334155',
  minWidth: 65,
  maxWidth: 80,
  width: 70,
  verticalAlign: 'middle',
}

const thLevelStyle: React.CSSProperties = {
  fontSize: 10,
  lineHeight: 1.3,
  whiteSpace: 'normal',
  wordBreak: 'break-word',
  textAlign: 'center',
}

const thClassStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 'bold',
  marginTop: 2,
  color: '#FBBF24',
  lineHeight: 1,
}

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

const compactTdStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  padding: 1,
  textAlign: 'center',
  fontSize: 11,
  minWidth: 65,
  maxWidth: 80,
  width: 70,
}

const compactInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '4px 3px',
  fontSize: 12,
  border: '1px solid #cbd5e1',
  borderRadius: 3,
  textAlign: 'center',
  fontFamily: 'inherit',
  boxSizing: 'border-box',
}
const totalStickyCellStyle: React.CSSProperties = {
  position: 'sticky',
  right: 0,
  zIndex: 1,
  background: '#f1f5f9',
  fontWeight: 'bold',
  padding: '6px 8px',
  textAlign: 'right',
  fontSize: 12,
  border: '1px solid #cbd5e1',
  minWidth: 120,
  maxWidth: 140,
  whiteSpace: 'nowrap',
  color: '#1e40af',
}

const totalTdStyle: React.CSSProperties = {
  border: '1px solid #cbd5e1',
  padding: '6px 3px',
  textAlign: 'center',
  fontSize: 12,
  fontWeight: 'bold',
  color: '#1e40af',
  background: '#f1f5f9',
  minWidth: 65,
  maxWidth: 80,
  width: 70,
}