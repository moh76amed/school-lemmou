import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AddSchoolForm } from './AddSchoolForm'
import { EditSchoolForm } from './EditSchoolForm'

export type School = {
  id: string
  name: string
  school_type: 'primary' | 'middle' | 'secondary'
  wilaya: string | null
  commune: string | null
  daira: string | null
  address: string | null
  director_name: string | null
  director_phone: string | null
  director_email: string | null
  academic_year: string | null
  is_active: boolean | null
  owner_id: string | null
  created_at: string
}
const editBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '6px 12px',
  borderRadius: 4,
  cursor: 'pointer',
  fontSize: 14,
  fontFamily: 'inherit',
}

export function SchoolsList() {
  const [schools, setSchools] = useState<School[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingSchool, setEditingSchool] = useState<School | null>(null)

  async function loadSchools() {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('schools')
      .select('*')
      .order('created_at', { ascending: false })

    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    setSchools(data || [])
  }

  useEffect(() => {
    loadSchools()
  }, [])

  return (
    <div>
      {/* الرأس + زر الإضافة */}
      <div style={headerStyle}>
        <div>
          <h1 style={titleStyle}>🏫 إدارة المؤسسات</h1>
          <p style={subtitleStyle}>
            {schools.length === 0
              ? 'لا توجد مؤسسات بعد'
              : `${schools.length} مؤسسة مسجّلة`}
          </p>
        </div>
        <button onClick={() => setShowForm(true)} style={addBtnStyle}>
          ➕ مؤسسة جديدة
        </button>
      </div>

      {/* رسائل */}
      {error && <div style={errorStyle}>{error}</div>}
      {loading && <p style={{ color: '#64748b' }}>جاري التحميل...</p>}

      {/* حالة فارغة */}
      {!loading && schools.length === 0 && !error && (
        <div style={emptyStyle}>
          <div style={{ fontSize: 60, marginBottom: 10 }}>🏫</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد مؤسسات</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            ابدأ بإضافة أول مؤسسة بالنقر على الزر أعلاه
          </p>
        </div>
      )}

      {/* جدول المؤسسات */}
      {!loading && schools.length > 0 && (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>الاسم</th>
              <th style={thStyle}>الطور</th>
              <th style={thStyle}>الولاية</th>
              <th style={thStyle}>المدير</th>
              <th style={thStyle}>السنة الدراسية</th>
              <th style={thStyle}>الحالة</th>
              <th style={thStyle}>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {schools.map((s) => (
              <tr key={s.id}>
                <td style={tdStyle}>{s.name}</td>
                <td style={tdStyle}>
                  <span style={getTypeBadgeStyle(s.school_type)}>
                    {getTypeLabel(s.school_type)}
                  </span>
                </td>
                <td style={tdStyle}>{s.wilaya || '—'}</td>
                <td style={tdStyle}>{s.director_name || '—'}</td>
                <td style={tdStyle}>{s.academic_year || '—'}</td>
                <td style={tdStyle}>
                  {s.is_active ? (
                    <span style={activeBadgeStyle}>✅ نشطة</span>
                  ) : (
                    <span style={inactiveBadgeStyle}>⛔ معطّلة</span>
                  )}
                </td>
                                <td style={tdStyle}>
                  <button
                    onClick={() => setEditingSchool(s)}
                    style={editBtnStyle}
                    title="تعديل"
                  >
                    ✏️
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

            {/* نموذج الإضافة */}
      {showForm && (
        <AddSchoolForm
          onSaved={() => {
            setShowForm(false)
            loadSchools()
          }}
          onCancel={() => setShowForm(false)}
        />
      )}
            {/* نموذج التعديل */}
      {editingSchool && (
        <EditSchoolForm
          school={editingSchool}
          onSaved={() => {
            setEditingSchool(null)
            loadSchools()
          }}
          onCancel={() => setEditingSchool(null)}
          onDeleted={() => {
            setEditingSchool(null)
            loadSchools()
          }}
        />
      )}
    </div>
  )
}

// ============================================================
// مساعدات
// ============================================================
function getTypeLabel(type: string): string {
  switch (type) {
    case 'primary':   return '📚 ابتدائي'
    case 'middle':    return '🎓 متوسط'
    case 'secondary': return '🏛️ ثانوي'
    default:          return type
  }
}

function getTypeBadgeStyle(type: string): React.CSSProperties {
  const base: React.CSSProperties = {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 'bold',
    display: 'inline-block',
  }
  switch (type) {
    case 'primary':   return { ...base, background: '#dbeafe', color: '#1e40af' }
    case 'middle':    return { ...base, background: '#fef3c7', color: '#92400e' }
    case 'secondary': return { ...base, background: '#e0e7ff', color: '#3730a3' }
    default:          return { ...base, background: '#e5e7eb', color: '#374151' }
  }
}

// ============================================================
// الأنماط
// ============================================================
const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: 25,
  gap: 15,
  flexWrap: 'wrap',
}

const titleStyle: React.CSSProperties = {
  fontSize: 28,
  margin: 0,
  color: '#1e293b',
}

const subtitleStyle: React.CSSProperties = {
  color: '#64748b',
  margin: '6px 0 0',
  fontSize: 14,
}

const addBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '10px 20px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 15,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 12,
  borderRadius: 6,
  marginBottom: 15,
}

const emptyStyle: React.CSSProperties = {
  background: 'white',
  padding: 50,
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  textAlign: 'center',
  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
}

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  background: 'white',
  borderRadius: 8,
  overflow: 'hidden',
  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
}

const thStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: '12px 15px',
  textAlign: 'right',
  fontSize: 13,
  fontWeight: 'bold',
}

const tdStyle: React.CSSProperties = {
  padding: '12px 15px',
  borderBottom: '1px solid #e2e8f0',
  fontSize: 14,
  color: '#1e293b',
}

const activeBadgeStyle: React.CSSProperties = {
  background: '#dcfce7',
  color: '#166534',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 'bold',
}

const inactiveBadgeStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 'bold',
}