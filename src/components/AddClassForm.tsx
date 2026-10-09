import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Level = {
  id: number
  name: string
  code: string | null
  order_index: number
  stage: string | null
}

type Track = {
  id: number
  name: string
  code: string | null
  color: string | null
  level_id: number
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
  const [tracks, setTracks] = useState<Track[]>([])
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null)
  const [classNumber, setClassNumber] = useState<number>(1)
  const [maleCount, setMaleCount] = useState<number>(0)
  const [femaleCount, setFemaleCount] = useState<number>(0)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadingLevels, setLoadingLevels] = useState(true)
  const [loadingTracks, setLoadingTracks] = useState(false)

  // تحميل المستويات مفلترة حسب طور المؤسسة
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
  const isSecondary = selectedLevel?.stage === 'secondary'

  // تحميل الشعب عند تغيير المستوى (للثانوي فقط)
  useEffect(() => {
    if (!selectedLevelId || !isSecondary) {
      setTracks([])
      setSelectedTrackId(null)
      return
    }

    setLoadingTracks(true)
    supabase
      .from('tracks')
      .select('id, name, code, color, level_id')
      .eq('school_id', schoolId)
      .eq('level_id', selectedLevelId)
      .order('name')
      .then(({ data }) => {
        setTracks(data || [])
        setSelectedTrackId(null)
        setLoadingTracks(false)
      })
  }, [selectedLevelId, schoolId, isSecondary])

  const selectedTrack = tracks.find(t => t.id === selectedTrackId)
  const totalCount = maleCount + femaleCount

  // معاينة الاسم:
  // ابتدائي/متوسط: "السنة الأولى ابتدائي 1"
  // ثانوي: "السنة الأولى ثانوي ج م ع ت 1"
  const className = (() => {
    if (!selectedLevel) return ''
    if (isSecondary) {
      if (!selectedTrack) return `${selectedLevel.name} ${classNumber}`
      return `${selectedLevel.name} ${selectedTrack.name} ${classNumber}`
    }
    return `${selectedLevel.name} ${classNumber}`
  })()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!selectedLevelId) {
      setError('يجب اختيار المستوى')
      return
    }

    if (isSecondary && !selectedTrackId) {
      setError('يجب اختيار الشعبة للطور الثانوي')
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
      track_id: isSecondary ? selectedTrackId : null,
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

          {/* الشعبة (للثانوي فقط) */}
          {isSecondary && (
            <label style={labelStyle}>
              الشعبة *
              {loadingTracks ? (
                <div style={{ color: '#64748b', padding: 10 }}>... جاري التحميل</div>
              ) : tracks.length === 0 ? (
                <div style={warningStyle}>
                  ⚠️ لا توجد شعب لهذا المستوى. أضف شعبًا من تبويبة "الشعب" أولًا.
                </div>
              ) : (
                <select
                  value={selectedTrackId || ''}
                  onChange={(e) => setSelectedTrackId(Number(e.target.value))}
                  style={inputStyle}
                >
                  <option value="">— اختر الشعبة —</option>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.code ? `(${t.code})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </label>
          )}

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

const warningStyle: React.CSSProperties = {
  background: '#fef3c7',
  border: '1px solid #fcd34d',
  color: '#92400e',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
  marginTop: 6,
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