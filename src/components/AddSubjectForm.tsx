import { useState } from 'react'
import { supabase } from '../lib/supabase'

type Props = {
  schoolId: string
  schoolStage: string
  onSaved: () => void
  onCancel: () => void
}

export function AddSubjectForm({ schoolId, schoolStage, onSaved, onCancel }: Props) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [color, setColor] = useState('#3B82F6')
  const [stage, setStage] = useState(schoolStage || 'primary')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('اسم المادة مطلوب')
      return
    }

    setSaving(true)
    const { error: err } = await supabase.from('subjects').insert({
      name: name.trim(),
      code: code.trim() || null,
      color,
      stage,
      school_id: schoolId,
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
          <h2 style={{ margin: 0 }}>➕ مادة جديدة</h2>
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
              placeholder="مثال: اللغة العربية"
            />
          </label>

          <label style={labelStyle}>
            الرمز (اختياري)
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={inputStyle}
              placeholder="مثال: ARB"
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

          <div style={actionsStyle}>
            <button type="submit" disabled={saving} style={primaryBtnStyle}>
              {saving ? '... جاري الحفظ' : '💾 حفظ المادة'}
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