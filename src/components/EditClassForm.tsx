import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Level = {
  id: number
  name: string
  code: string | null
  order_index: number
  stage: string | null
}

type ClassRow = {
  id: number
  name: string
  level_id: number | null
  male_count: number | null
  female_count: number | null
  student_count: number | null
  levels: { name: string; order_index: number } | null
}

type Props = {
  classRow: ClassRow
  schoolType: string
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}

export function EditClassForm({
  classRow,
  schoolType,
  onSaved,
  onCancel,
  onDeleted,
}: Props) {
  const [levels, setLevels] = useState<Level[]>([])
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(classRow.level_id)
  const [classNumber, setClassNumber] = useState<number>(() => {
    // استخراج رقم الفوج من الاسم
    const parts = classRow.name.trim().split(' ')
    const last = parts[parts.length - 1]
    const num = parseInt(last)
    return isNaN(num) ? 1 : num
  })
  const [maleCount, setMaleCount] = useState<number>(classRow.male_count ?? 0)
  const [femaleCount, setFemaleCount] = useState<number>(classRow.female_count ?? 0)

  const [loadingLevels, setLoadingLevels] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  // تحميل المستويات مفلترة حسب طور المؤسسة
  useEffect(() => {
    supabase
      .from('levels')
      .select('id, name, code, order_index, stage')
      .eq('stage', schoolType)
      .order('order_index')
      .then(({ data }) => {
        setLevels(data || [])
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
    const { error: err } = await supabase
      .from('classes')
      .update({
        name: className,
        level_id: selectedLevelId,
        male_count: maleCount,
        female_count: femaleCount,
        student_count: totalCount,
      })
      .eq('id', classRow.id)

    setSaving(false)
    if (err) {
      setError(err.message)
    } else {
      onSaved()
    }
  }

  async function handleDelete() {
    setSaving(true)
    const { error: err } = await supabase
      .from('classes')
      .delete()
      .eq('id', classRow.id)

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
          <h2 style={{ margin: 0 }}>✏️ تعديل القسم</h2>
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

          {/* المجموع */}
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

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{classRow.name}"؟
              </div>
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