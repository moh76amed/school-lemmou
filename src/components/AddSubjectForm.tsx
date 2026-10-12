import { useState } from 'react'
import { supabase } from '../lib/supabase'

// قاعدة الاقتراحات: اسم المادة → (الرمز، اللون)
const SUBJECT_SUGGESTIONS: { [key: string]: { code: string; color: string } } = {
  // اللغات
  'اللغة العربية':        { code: 'ARB',  color: '#3B82F6' },
  'اللغة الفرنسية':       { code: 'FR',   color: '#EC4899' },
  'اللغة الإنجليزية':     { code: 'EN',   color: '#6366F1' },
  'اللغة الأمازيغية':     { code: 'TAM',  color: '#8B5CF6' },
  
  // الرياضيات والعلوم
  'الرياضيات':            { code: 'MATH', color: '#10B981' },
  'الفيزياء':              { code: 'PHY',  color: '#0EA5E9' },
  'العلوم الفيزيائية':    { code: 'PHY',  color: '#0EA5E9' },
  'العلوم الطبيعية':      { code: 'SVT',  color: '#06B6D4' },
  'علوم الطبيعة والحياة': { code: 'SVT',  color: '#06B6D4' },
  'العلوم':                { code: 'SCI',  color: '#14B8A6' },
  
  // المواد الإسلامية والاجتماعية
  'التربية الإسلامية':    { code: 'ISL',  color: '#8B5CF6' },
  'العلوم الإسلامية':     { code: 'ISL',  color: '#8B5CF6' },
  'التربية المدنية':      { code: 'CIV',  color: '#F59E0B' },
  'التاريخ والجغرافيا':   { code: 'HG',   color: '#EF4444' },
  'التاريخ':              { code: 'HIST', color: '#DC2626' },
  'الجغرافيا':            { code: 'GEO',  color: '#F97316' },
  'الفلسفة':              { code: 'PHIL', color: '#7C3AED' },
  'العلوم الاجتماعية':    { code: 'SOC',  color: '#0891B2' },
  
  // المواد الفنية والبدنية
  'التربية الفنية':       { code: 'ART',  color: '#F97316' },
  'التربية التشكيلية':    { code: 'ART',  color: '#F97316' },
  'التربية الموسيقية':    { code: 'MUS',  color: '#A855F7' },
  'التربية البدنية':      { code: 'SPO',  color: '#84CC16' },
  'التربية الرياضية':     { code: 'SPO',  color: '#84CC16' },
  
  // المواد التكنولوجية
  'التربية التكنولوجية':  { code: 'TECH', color: '#14B8A6' },
  'الإعلام الآلي':        { code: 'INFO', color: '#0284C7' },
  'التكنولوجيا':          { code: 'TECH', color: '#14B8A6' },
  'الهندسة':              { code: 'ENG',  color: '#0369A1' },
  
  // الاقتصاد والتسيير
  'التسيير والاقتصاد':    { code: 'ECO',  color: '#059669' },
  'الاقتصاد':             { code: 'ECO',  color: '#059669' },
  'التسيير المحاسبي':     { code: 'GEST', color: '#047857' },
  
  // مواد الطور التحضيري
  'التربية التحضيرية':    { code: 'PRE',  color: '#FBBF24' },
  'الأشغال التطبيقية':    { code: 'TP',   color: '#78716C' },

    // السوروبان والحساب الذهني
  'السوروبان':                { code: 'SORO', color: '#06B6D4' },
  'الحساب الذهني':            { code: 'MATH-M', color: '#0EA5E9' },
  
  // الأشغال اليدوية والفنية
  'الأشغال اليدوية':          { code: 'MAN',  color: '#F97316' },
  'الرسم':                    { code: 'DES',  color: '#EC4899' },
  'الخط العربي':              { code: 'CALL', color: '#A16207' },
  'المسرح':                   { code: 'THEA', color: '#9333EA' },
  
  // لغات إضافية
  'اللغة الإسبانية':          { code: 'ESP',  color: '#DC2626' },
  'اللغة الألمانية':          { code: 'DEU',  color: '#525252' },
  'اللغة الإيطالية':          { code: 'ITA',  color: '#16A34A' },
  'اللغة التركية':            { code: 'TUR',  color: '#B91C1C' },
  'اللغة الروسية':            { code: 'RUS',  color: '#1D4ED8' },
  'اللغة الصينية':            { code: 'CHI',  color: '#DC2626' },
    
  // مواد إضافية أخرى
  'التربية المرورية':         { code: 'ROAD', color: '#EAB308' },
  'التربية الصحية':           { code: 'HEAL', color: '#10B981' },
  'التربية البيئية':          { code: 'ENV',  color: '#22C55E' },
  'التربية الأسرية':          { code: 'FAM',  color: '#F472B6' },
  'المطالعة':                 { code: 'READ', color: '#3B82F6' },
  'المكتبة':                  { code: 'LIB',  color: '#0EA5E9' },
  'الأنترنت':                 { code: 'NET',  color: '#06B6D4' },
  'التربية البدنية والرياضية': { code: 'SPO',  color: '#84CC16' },
  'الرياضة':                  { code: 'SPO',  color: '#84CC16' },
}

type Props = {
  schoolId: string
  onSaved: () => void
  onCancel: () => void
}

export function AddSubjectForm({ schoolId, onSaved, onCancel }: Props) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [color, setColor] = useState('#3B82F6')
  const [suggested, setSuggested] = useState(false)  // هل الاقتراح مطبّق؟

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // عند تغيير الاسم → اقتراح الرمز واللون
  function handleNameChange(value: string) {
    setName(value)

    const trimmed = value.trim()
    const suggestion = SUBJECT_SUGGESTIONS[trimmed]

    if (suggestion) {
      // اقتراح موجود
      if (!suggested || code === '' || color === '#3B82F6') {
        // إذا لم يُعدّل المستخدم بعد، طبّق الاقتراح
        setCode(suggestion.code)
        setColor(suggestion.color)
        setSuggested(true)
      }
    } else {
      // لا اقتراح
      if (suggested && code !== '' && color !== '#3B82F6') {
        // المستخدم عدّل يدويًا → لا تلمس
      } else {
        setSuggested(false)
      }
    }
  }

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
          {/* الاسم */}
          <label style={labelStyle}>
            اسم المادة *
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              style={inputStyle}
              autoFocus
              placeholder="مثال: اللغة العربية"
            />
          </label>

          {/* اقتراح ذكي */}
          {suggested && (
            <div style={suggestionStyle}>
              💡 تم اقتراح الرمز واللون تلقائيًا — يمكنك تعديلهما
            </div>
          )}

          {/* الرمز */}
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

const suggestionStyle: React.CSSProperties = {
  background: '#ecfdf5',
  border: '1px solid #86efac',
  color: '#166534',
  padding: 10,
  borderRadius: 6,
  fontSize: 13,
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