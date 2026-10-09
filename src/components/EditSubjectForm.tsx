import { useState } from 'react'
import { supabase } from '../lib/supabase'

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
  stage: string | null
  school_id: string | null
}

type Props = {
  subject: Subject
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}

export function EditSubjectForm({ subject, onSaved, onCancel, onDeleted }: Props) {
  const [name, setName] = useState(subject.name)
  const [code, setCode] = useState(subject.code || '')
  const [color, setColor] = useState(subject.color || '#3B82F6')
  const [stage, setStage] = useState(subject.stage || 'primary')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('اسم المادة مطلوب')
      return
    }

    setSaving(true)
    const { error: err } = await supabase
      .from('subjects')
      .update({
        name: name.trim(),
        code: code.trim() || null,
        color,
        stage,
      })
      .eq('id', subject.id)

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
      .from('subjects')
      .delete()
      .eq('id', subject.id)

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
          <h2 style={{ margin: 0 }}>✏️ تعديل المادة</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>
            اسم المادة *
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
              autoFocus
            />
          </label>

          <label style={labelStyle}>
            الرمز (اختياري)
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={inputStyle}
              dir="ltr"
            />
          </label>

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

          <label style={labelStyle}>
            الطور
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              style={inputStyle}
            >
              <option value="primary">📚 ابتدائي</option>
              <option value="middle">🎓 متوسط</option>
              <option value="secondary">🏛️ ثانوي</option>
            </select>
          </label>

          {error && <div style={errorStyle}>{error}</div>}

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{subject.name}"؟
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#7f1d1d' }}>
                سيتم حذف هذه المادة نهائيًا من قاعدة البيانات.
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