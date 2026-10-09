import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Level = {
  id: number
  name: string
  code: string | null
  order_index: number
  stage: string | null
}

type Props = {
  schoolId: string
  schoolType: string
  onSaved: () => void
  onCancel: () => void
}

export function AddClassForm({ schoolId, schoolType, onSaved, onCancel }: Props) {
  const [levels, setLevels] = useState<Level[]>([])
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(null)
  const [classNumber, setClassNumber] = useState<number>(1)
  const [maleCount, setMaleCount] = useState<number>(0)
  const [femaleCount, setFemaleCount] = useState<number>(0)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadingLevels, setLoadingLevels] = useState(true)

  // تحميل المستويات مفلترة حسب طور المؤسسة ومرتبة حسب order_index
  useEffect(() => {
    supabase
      .from('levels')
      .select('id, name, code, order_index, stage')
      .eq('stage', schoolType)
      .order('order_index')
      .then(({ data }) => {
        setLevels(data || [])
        if (data && data.length > 0) setSelectedLevelId(data[0].id)
        setLoadingLevels(false)
      })
  }, [schoolType])

  const selectedLevel = levels.find(l => l.id === selectedLevelId)
  const totalCount = maleCount + femaleCount
  const className = selectedLevel
    ? `${selectedLevel.name} ${classNumber}`
    : ''

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!selectedLevelId) {
      setError('يجب اختيار المستوى')
      return
    }

    if (classNumber < 1) {
      setError('رقم الفوج يجب أن يكون 1 على الأقل')
      return
    }

    setSaving(true)
    const { error: err } = await supabase.from('classes').insert({
      name: className,
      level_id: selectedLevelId,
      school_id: schoolId,
      male_count: maleCount,
      female_count: femaleCount,
      student_count: totalCount,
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
          <h2 style={{ margin: 0 }}>➕ قسم جديد</h2>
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

          {/* رقم الفوج */}
          <label style={labelStyle}>
            رقم الفوج *
            <input
              type="number"
              min={1}
              value={classNumber}
              onChange={(e) => setClassNumber(Number(e.target.value))}
              style={inputStyle}
            />
          </label>

          {/* معاينة الاسم */}
          {className && (
            <div style={previewStyle}>
              📋 اسم القسم: <strong>{className}</strong>
            </div>
          )}

          {/* شبكة: الذكور + الإناث */}
          <div style={grid2Style}>
            <label style={labelStyle}>
              عدد الذكور
              <input
                type="number"
                min={0}
                value={maleCount}
                onChange={(e) => setMaleCount(Number(e.target.value))}
                style={inputStyle}
              />
            </label>

            <label style={labelStyle}>
              عدد الإناث
              <input
                type="number"
                min={0}
                value={femaleCount}
                onChange={(e) => setFemaleCount(Number(e.target.value))}
                style={inputStyle}
              />
            </label>
          </div>

          {/* المجموع (تلقائي) */}
          <label style={labelStyle}>
            المجموع (تلقائي)
            <input
              type="number"
              value={totalCount}
              style={{ ...inputStyle, background: '#f1f5f9', cursor: 'not-allowed' }}
              disabled
            />
          </label>

          {error && <div style={errorStyle}>{error}</div>}

          <div style={actionsStyle}>
            <button type="submit" disabled={saving || !selectedLevelId} style={primaryBtnStyle}>
              {saving ? '... جاري الحفظ' : '💾 حفظ القسم'}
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

const grid2Style: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 12,
}

const previewStyle: React.CSSProperties = {
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  color: '#1e40af',
  padding: 12,
  borderRadius: 6,
  fontSize: 15,
  marginBottom: 14,
  textAlign: 'center',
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