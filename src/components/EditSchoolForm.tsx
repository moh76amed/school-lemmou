import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { School } from './SchoolsList'

const WILAYAS = [
  'أدرار', 'الشلف', 'الأغواط', 'أم البواقي', 'باتنة', 'بجاية',
  'بسكرة', 'بشار', 'البليدة', 'البويرة', 'تمنراست', 'تبسة',
  'تلمسان', 'تيارت', 'تيزي وزو', 'الجزائر', 'الجلفة', 'جيجل',
  'سطيف', 'سعيدة', 'سكيكدة', 'سيدي بلعباس', 'عنابة', 'قالمة',
  'قسنطينة', 'المدية', 'مستغانم', 'المسيلة', 'معسكر', 'ورقلة',
  'وهران', 'البيض', 'إليزي', 'برج بوعريريج', 'بومرداس', 'الطارف',
  'تندوف', 'تيسمسيلت', 'الوادي', 'خنشلة', 'سوق أهراس', 'تيبازة',
  'ميلة', 'عين الدفلى', 'النعامة', 'عين تموشنت', 'غرداية', 'غليزان',
  'تيميمون', 'برج باجي مختار', 'أولاد جلال', 'بني عباس',
  'عين صالح', 'عين قزام', 'تقرت', 'جانت', 'المغير', 'المنيعة'
]

type Props = {
  school: School
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}

export function EditSchoolForm({ school, onSaved, onCancel, onDeleted }: Props) {
  const [name, setName] = useState(school.name)
  const [schoolType, setSchoolType] = useState(school.school_type)
  const [wilaya, setWilaya] = useState(school.wilaya || '')
  const [commune, setCommune] = useState(school.commune || '')
  const [daira, setDaira] = useState(school.daira || '')
  const [address, setAddress] = useState(school.address || '')
  const [directorName, setDirectorName] = useState(school.director_name || '')
  const [directorPhone, setDirectorPhone] = useState(school.director_phone || '')
  const [directorEmail, setDirectorEmail] = useState(school.director_email || '')
  const [academicYear, setAcademicYear] = useState(school.academic_year || '2025/2026')
  const [isActive, setIsActive] = useState(school.is_active ?? true)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('اسم المؤسسة مطلوب')
      return
    }

    setSaving(true)
    const { error: err } = await supabase
      .from('schools')
      .update({
        name: name.trim(),
        school_type: schoolType,
        wilaya: wilaya || null,
        commune: commune.trim() || null,
        daira: daira.trim() || null,
        address: address.trim() || null,
        director_name: directorName.trim() || null,
        director_phone: directorPhone.trim() || null,
        director_email: directorEmail.trim() || null,
        academic_year: academicYear.trim() || null,
        is_active: isActive,
      })
      .eq('id', school.id)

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
      .from('schools')
      .delete()
      .eq('id', school.id)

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
          <h2 style={{ margin: 0 }}>✏️ تعديل المؤسسة</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>
            اسم المؤسسة *
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
              autoFocus
            />
          </label>

          <label style={labelStyle}>
            الطور التعليمي *
            <select
              value={schoolType}
              onChange={(e) => setSchoolType(e.target.value as any)}
              style={inputStyle}
            >
              <option value="primary">📚 ابتدائي</option>
              <option value="middle">🎓 متوسط</option>
              <option value="secondary">🏛️ ثانوي</option>
            </select>
          </label>

          <label style={labelStyle}>
            الولاية
            <select
              value={wilaya}
              onChange={(e) => setWilaya(e.target.value)}
              style={inputStyle}
            >
              <option value="">— اختر الولاية —</option>
              {WILAYAS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </label>

          <div style={grid2Style}>
            <label style={labelStyle}>
              الدائرة
              <input
                type="text"
                value={daira}
                onChange={(e) => setDaira(e.target.value)}
                style={inputStyle}
              />
            </label>

            <label style={labelStyle}>
              البلدية
              <input
                type="text"
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                style={inputStyle}
              />
            </label>
          </div>

          <label style={labelStyle}>
            العنوان
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            اسم المدير
            <input
              type="text"
              value={directorName}
              onChange={(e) => setDirectorName(e.target.value)}
              style={inputStyle}
            />
          </label>

          <div style={grid2Style}>
            <label style={labelStyle}>
              هاتف المدير
              <input
                type="tel"
                value={directorPhone}
                onChange={(e) => setDirectorPhone(e.target.value)}
                style={inputStyle}
                dir="ltr"
              />
            </label>

            <label style={labelStyle}>
              بريد المدير
              <input
                type="email"
                value={directorEmail}
                onChange={(e) => setDirectorEmail(e.target.value)}
                style={inputStyle}
                dir="ltr"
              />
            </label>
          </div>

          <label style={labelStyle}>
            السنة الدراسية
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              style={inputStyle}
            />
          </label>

          <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              style={{ width: 18, height: 18, cursor: 'pointer' }}
            />
            <span>المؤسسة نشطة</span>
          </label>

          {error && <div style={errorStyle}>{error}</div>}

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{school.name}"؟
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#7f1d1d' }}>
                لا يمكن التراجع عن هذه العملية. سيتم حذف كل البيانات المرتبطة بها.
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
  overflowY: 'auto',
}

const modalStyle: React.CSSProperties = {
  background: 'white',
  padding: 30,
  borderRadius: 12,
  width: 600,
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