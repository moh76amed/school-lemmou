import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Level = {
  id: number
  name: string
  code: string | null
  order_index: number
}

type Props = {
  schoolId: string
  onSaved: () => void
  onCancel: () => void
}

// قاعدة اقتراحات الشعب (الرمز واللون)
const TRACK_SUGGESTIONS: { [key: string]: { code: string; color: string } } = {
  'رياضيات': { code: 'MATH', color: '#10b981' },
  'علوم طبيعية': { code: 'SCI', color: '#059669' },
  'فيزياء': { code: 'PHY', color: '#0ea5e9' },
  'لغات': { code: 'LANG', color: '#f59e0b' },
  'تسيير': { code: 'GEST', color: '#8b5cf6' },
  'اقتصاد': { code: 'ECO', color: '#ec4899' },
  'آداب': { code: 'LIT', color: '#ef4444' },
  'فلسفة': { code: 'PHIL', color: '#6366f1' },
  'هندسة': { code: 'TECH', color: '#14b8a6' },
  'إعلام آلي': { code: 'INFO', color: '#3b82f6' },
}

export function AddTrackForm({ schoolId, onSaved, onCancel }: Props) {
  const [levels, setLevels] = useState<Level[]>([])
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [color, setColor] = useState('#6366F1')

  const [loadingLevels, setLoadingLevels] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // تحميل مستويات الثانوي فقط
  useEffect(() => {
    supabase
      .from('levels')
      .select('id, name, code, order_index')
      .eq('stage', 'secondary')
      .order('order_index')
      .then(({ data }) => {
        setLevels(data || [])
        if (data && data.length > 0) setSelectedLevelId(data[0].id)
        setLoadingLevels(false)
      })
  }, [])

  // اقتراح الرمز واللون تلقائياً عند كتابة الاسم
  function handleNameChange(value: string) {
    setName(value)
    const suggestion = TRACK_SUGGESTIONS[value]
    if (suggestion) {
      setCode(suggestion.code)
      setColor(suggestion.color)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!selectedLevelId) {
      setError('يجب اختيار المستوى')
      return
    }

    if (!name.trim()) {
      setError('اسم الشعبة مطلوب')
      return
    }

    setSaving(true)
    const { error: err } = await supabase.from('tracks').insert({
      school_id: schoolId,
      level_id: selectedLevelId,
      name: name.trim(),
      code: code.trim() || null,
      color,
    })

    setSaving(false)
    if (err) {
      setError(err.message)
    } else {
      onSaved()
    }
  }

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0 }}>➕ شعبة جديدة</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* المستوى */}
          <label style={labelStyle}>
            المستوى الدراسي *
            <select
              value={selectedLevelId || ''}
              onChange={(e) => setSelectedLevelId(Number(e.target.value))}
              style={inputStyle}
              disabled={loadingLevels}
            >
              {loadingLevels && <option>... جاري التحميل</option>}
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} {l.code ? `(${l.code})` : ''}
                </option>
              ))}
            </select>
          </label>

          {/* اسم الشعبة */}
          <label style={labelStyle}>
            اسم الشعبة *
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              style={inputStyle}
              autoFocus
              placeholder="مثال: ج م ع ت، علوم طبيعية، رياضيات"
            />
          </label>

          {/* الرمز */}
          <label style={labelStyle}>
            الرمز (اختياري)
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={inputStyle}
              dir="ltr"
              placeholder="مثال: COM، SVT، MATH"
            />
          </label>

          {/* اللون */}
          <label style={labelStyle}>
            اللون
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 6 }}>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                style={{ width: 60, height: 40, cursor: 'pointer', border: '1px solid #cbd5e1', borderRadius: 6 }}
              />
              <span style={{ fontFamily: 'monospace', fontSize: 14 }}>{color}</span>
            </div>
          </label>

          {error && <div style={errorStyle}>{error}</div>}

          <div style={actionsStyle}>
            <button type="submit" disabled={saving || !selectedLevelId} style={primaryBtnStyle}>
              {saving ? '... جاري الحفظ' : '💾 حفظ الشعبة'}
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
// الأنماط (لم يتم حذف أي نمط من الكود القديم)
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
  width: 500,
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