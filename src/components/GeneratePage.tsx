import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { generate, saveTimetable } from '../engine/generator'
import type { GenerationResult, Stage } from '../engine/types'

type School = {
  id: string
  name: string
  school_type: Stage
}

export function GeneratePage() {
  const [schools, setSchools] = useState<School[]>([])
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<GenerationResult | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [viewMode, setViewMode] = useState<'classes' | 'teachers'>('classes')

  // تحميل المؤسسات
  useEffect(() => {
    supabase
      .from('schools')
      .select('id, name, school_type')
      .order('name')
      .then(({ data }) => {
        setSchools(data || [])
        if (data && data.length > 0) setSelectedSchoolId(data[0].id)
      })
  }, [])

  const selectedSchool = schools.find(s => s.id === selectedSchoolId)

   async function handleGenerate() {
    if (!selectedSchool) return
    setLoading(true)
    setError('')
    setSuccess('')
    setResult(null)

    try {
      const res = await generate(selectedSchool.id, selectedSchool.school_type)
      setResult(res)
      
      // أسطر جديدة لطباعة الأسباب
      console.log("Warnings:", res.warnings)
      console.log("Unplaced:", res.unplaced)
    } catch (err: any) {
      setError(err.message || 'فشل التوليد')
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (!result || !selectedSchool) return
    setSaving(true)
    setError('')
    setSuccess('')

    const res = await saveTimetable(selectedSchool.id, result, supabase)

    setSaving(false)
    if (res.success) {
      setSuccess(`✅ تم حفظ ${result.entries.length} حصة في قاعدة البيانات`)
      setTimeout(() => setSuccess(''), 5000)
    } else {
      setError(res.error || 'فشل الحفظ')
    }
  }

  return (
    <div style={{ direction: 'rtl', fontFamily: 'Arial' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 28, margin: 0, color: '#1e293b' }}>
          🚀 توليد التوقيت تلقائيًا
        </h1>
        <p style={{ color: '#64748b', marginTop: 6, fontSize: 14 }}>
          اختر المؤسسة، ثم اضغط "ابدأ التوليد". سيقوم النظام بتوزيع الحصص تلقائيًا.
        </p>
      </div>

      {/* اختيار المؤسسة */}
      <div style={selectorStyle}>
        <label style={{ fontWeight: 'bold', fontSize: 14 }}>
          المؤسسة:
          <select
            value={selectedSchoolId}
            onChange={(e) => setSelectedSchoolId(e.target.value)}
            style={selectStyle}
          >
            {schools.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>

        {selectedSchool && (
          <div style={badgeStyle}>
            {selectedSchool.school_type === 'primary' && '📚 ابتدائي'}
            {selectedSchool.school_type === 'middle' && '🎓 متوسط'}
            {selectedSchool.school_type === 'secondary' && '🏛️ ثانوي'}
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading || !selectedSchool}
          style={generateBtnStyle}
        >
          {loading ? '⏳ جاري التوليد...' : '🚀 ابدأ التوليد'}
        </button>
      </div>

      {error && <div style={errorStyle}>{error}</div>}
      {success && <div style={successStyle}>{success}</div>}

      {loading && (
        <div style={loadingStyle}>
          ⏳ جاري تحميل البيانات وتوزيع الحصص...
        </div>
      )}

      {/* النتيجة */}
      {result && (
        <div style={{ marginTop: 20 }}>
          {/* الإحصائيات */}
          <div style={statsContainerStyle}>
            <div style={statCardStyle}>
              <div style={statLabelStyle}>⏱️ المدة</div>
              <div style={statValueStyle}>{result.stats.duration_ms} مللي</div>
            </div>
            <div style={statCardStyle}>
              <div style={statLabelStyle}>📋 إجمالي المهام</div>
              <div style={statValueStyle}>{result.stats.total_assignments}</div>
            </div>
            <div style={{ ...statCardStyle, background: '#dcfce7' }}>
              <div style={statLabelStyle}>✅ حصص مُوزّعة</div>
              <div style={{ ...statValueStyle, color: '#166534' }}>
                {result.stats.placed}
              </div>
            </div>
            <div style={{
              ...statCardStyle,
              background: result.stats.unplaced > 0 ? '#fee2e2' : '#f1f5f9'
            }}>
              <div style={statLabelStyle}>❌ غير مُوزّعة</div>
              <div style={{
                ...statValueStyle,
                color: result.stats.unplaced > 0 ? '#991b1b' : '#475569'
              }}>
                {result.stats.unplaced}
              </div>
            </div>
          </div>

                    {/* التحذيرات */}
          {result.warnings && result.warnings.length > 0 && (
            <div style={warningStyle}>
              <strong>⚠️ تحذيرات المحرك:</strong>
              <ul style={{ margin: '10px 0', paddingRight: 20 }}>
                {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          {/* الحصص غير الموزعة */}
          {result.unplaced && result.unplaced.length > 0 && (
            <div style={{ ...warningStyle, background: '#fee2e2', color: '#991b1b', border: '1px solid #f87171' }}>
              <strong>❌ تفاصيل الحصص غير الموزعة ({result.stats.unplaced}):</strong>
              <ul style={{ margin: '10px 0', paddingRight: 20 }}>
                {result.unplaced.map((u, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
                    مادة: {result.subjectNames[u.subject_id] || u.subject_id} - قسم: {result.classNames[u.class_id] || u.class_id} 
                    <span style={{ fontWeight: 'bold' }}> (السبب: {u.reason || 'غير معروف'})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* زر الحفظ */}
          {result.entries.length > 0 && (
            <button
              onClick={handleSave}
              disabled={saving}
              style={saveBtnStyle}
            >
              {saving ? '⏳ جاري الحفظ...' : '💾 حفظ التوقيت في قاعدة البيانات'}
            </button>
          )}

                    {/* أزرار التبديل بين عرض الأقسام والأساتذة */}
          {result.entries.length > 0 && (
            <div style={{ display: 'flex', gap: 10, marginBottom: 15, marginTop: 15 }}>
              <button
                onClick={() => setViewMode('classes')}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  background: viewMode === 'classes' ? '#3B82F6' : 'white',
                  color: viewMode === 'classes' ? 'white' : '#1e293b',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                📚 توقيت الأقسام
              </button>
              <button
                onClick={() => setViewMode('teachers')}
                style={{
                  flex: 1,
                  padding: 10,
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  background: viewMode === 'teachers' ? '#16a34a' : 'white',
                  color: viewMode === 'teachers' ? 'white' : '#1e293b',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                👨‍🏫 توقيت الأساتذة
              </button>
            </div>
          )}

          {/* عرض الجدول حسب الاختيار */}
          {result.entries.length > 0 && viewMode === 'classes' && (
            <GenerationPreview result={result} />
          )}
          {result.entries.length > 0 && viewMode === 'teachers' && (
            <TeacherSchedulePreview result={result} schoolId={selectedSchoolId} />
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================
// معاينة مبسطة للتوقيت (حسب القسم)
// ============================================================
function GenerationPreview({ result }: { result: GenerationResult }) {
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']

  // تجميع حسب القسم
  const byClass: { [classId: number]: any[] } = {}
  for (const e of result.entries) {
    if (!byClass[e.class_id]) byClass[e.class_id] = []
    byClass[e.class_id].push(e)
  }

      // دالة مساعدة لتحويل اسم القسم إلى أولوية رقمية (1 للأولى، 2 للثانية...)
  const getClassNamePriority = (name: string) => {
    if (name.includes('تحضيري')) return 0
    if (name.includes('الأولى') || name.includes('أولى')) return 1
    if (name.includes('الثانية') || name.includes('ثانية')) return 2
    if (name.includes('الثالثة') || name.includes('ثالثة')) return 3
    if (name.includes('الرابعة') || name.includes('رابعة')) return 4
    if (name.includes('الخامسة') || name.includes('خامسة')) return 5
    return 99
  }

  const classIds = Object.keys(byClass).map(Number).sort((a, b) => {
    const nameA = result.classNames?.[a] || ''
    const nameB = result.classNames?.[b] || ''
    const prioA = getClassNamePriority(nameA)
    const prioB = getClassNamePriority(nameB)
    
    // الترتيب حسب رقم السنة أولاً
    if (prioA !== prioB) return prioA - prioB
    // ثم حسب الاسم (لترتيب الفوج)
    return nameA.localeCompare(nameB, 'ar', { numeric: true })
  })

  return (
    <div style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: 18, color: '#1e293b', marginBottom: 10 }}>
        📅 معاينة التوقيت (جميع الأقسام)
      </h2>

      {classIds.map(classId => {
        const entries = byClass[classId].sort((a, b) => {
          if (a.day !== b.day) return a.day - b.day
          return a.start_slot - b.start_slot
        })

        const className = result.classNames?.[classId] || `قسم #${classId}`

        return (
          <div key={classId} style={classSectionStyle}>
            <h3 style={{ fontSize: 16, margin: '0 0 10px', color: '#1e40af' }}>
              📚 {className} ({entries.length} حصة)
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
              {DAYS.map((dayName, dayIdx) => {
                const dayEntries = entries.filter(e => e.day === dayIdx)
                return (
                  <div key={dayIdx} style={dayColumnStyle}>
                    <div style={dayHeaderStyle}>{dayName}</div>
                    {dayEntries.length === 0 ? (
                      <div style={emptyDayStyle}>—</div>
                    ) : (
                      dayEntries.map((e, idx) => {
                        const subjectName = result.subjectNames?.[e.subject_id] || `مادة #${e.subject_id}`
                        return (
                          <div key={idx} style={entryBoxStyle}>
                            <div style={{ fontSize: 10, color: '#64748b' }}>
                              {slotToTime(e.start_slot)} - {slotToTime(e.start_slot + e.duration_slots)}
                            </div>
                            <div style={{ fontSize: 11, fontWeight: 'bold' }}>
                              {subjectName}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function slotToTime(slot: number): string {
  const totalMin = 8 * 60 + (slot - 1) * 15
  const h = Math.floor(totalMin / 60).toString().padStart(2, '0')
  const m = (totalMin % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}
// ============================================================
// معاينة التوقيت حسب الأستاذ
// ============================================================
function TeacherSchedulePreview({ result, schoolId }: { result: GenerationResult; schoolId: string }) {
  const [dbNames, setDbNames] = useState<Record<string, string>>({})

  useEffect(() => {
    supabase
      .from('teachers')
      .select('id, first_name, last_name')
      .eq('school_id', schoolId)
      .then(({ data, error }) => {
        if (error) {
          console.error('teachers names error:', error)
          return
        }
        const map: Record<string, string> = {}
        for (const t of data || []) {
          map[t.id] = `${t.last_name} ${t.first_name}`.trim()
        }
        setDbNames(map)
      })
  }, [schoolId])
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']

  // تجميع الحصص حسب الأستاذ
  const byTeacher: { [teacherId: string]: any[] } = {}
  for (const e of result.entries) {
    if (!byTeacher[e.teacher_id]) byTeacher[e.teacher_id] = []
    byTeacher[e.teacher_id].push(e)
  }

  const teacherIds = Object.keys(byTeacher).sort()

  return (
    <div style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: 18, color: '#1e293b', marginBottom: 10 }}>
        👨‍🏫 معاينة التوقيت حسب الأستاذ
      </h2>

      {teacherIds.map(teacherId => {
        const entries = byTeacher[teacherId].sort((a, b) => {
          if (a.day !== b.day) return a.day - b.day
          return a.start_slot - b.start_slot
        })

        const teacherName = result.teacherNames?.[teacherId] || dbNames[teacherId] || `أستاذ #${teacherId.slice(0, 6)}`

        return (
          <div key={teacherId} style={classSectionStyle}>
            <h3 style={{ fontSize: 16, margin: '0 0 10px', color: '#166534' }}>
              👨‍🏫 {teacherName} ({entries.length} حصة)
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
              {DAYS.map((dayName, dayIdx) => {
                const dayEntries = entries.filter(e => e.day === dayIdx)
                return (
                  <div key={dayIdx} style={dayColumnStyle}>
                    <div style={dayHeaderStyle}>{dayName}</div>
                    {dayEntries.length === 0 ? (
                      <div style={emptyDayStyle}>—</div>
                    ) : (
                      dayEntries.map((e, idx) => {
                        const subjectName = result.subjectNames?.[e.subject_id] || `مادة #${e.subject_id}`
                        const className = result.classNames?.[e.class_id] || `قسم #${e.class_id}`
                        return (
                          <div key={idx} style={entryBoxStyle}>
                            <div style={{ fontSize: 10, color: '#64748b' }}>
                              {slotToTime(e.start_slot)} - {slotToTime(e.start_slot + e.duration_slots)}
                            </div>
                            <div style={{ fontSize: 11, fontWeight: 'bold' }}>
                              {subjectName}
                            </div>
                            <div style={{ fontSize: 10, color: '#9333ea' }}>
                              {className}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
// الأنماط
// ============================================================
const selectorStyle: React.CSSProperties = {
  background: 'white',
  padding: 20,
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  display: 'flex',
  alignItems: 'center',
  gap: 15,
  flexWrap: 'wrap',
  marginBottom: 15,
}

const selectStyle: React.CSSProperties = {
  marginRight: 10,
  padding: 8,
  fontSize: 15,
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontFamily: 'inherit',
  minWidth: 250,
}

const badgeStyle: React.CSSProperties = {
  background: '#dbeafe',
  color: '#1e40af',
  padding: '4px 12px',
  borderRadius: 12,
  fontSize: 13,
  fontWeight: 'bold',
}

const generateBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 15,
  fontWeight: 'bold',
  fontFamily: 'inherit',
  marginLeft: 'auto',
}

const saveBtnStyle: React.CSSProperties = {
  background: '#16a34a',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 15,
  fontWeight: 'bold',
  fontFamily: 'inherit',
  width: '100%',
  marginTop: 15,
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 12,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
  whiteSpace: 'pre-line',
}

const successStyle: React.CSSProperties = {
  background: '#dcfce7',
  color: '#166534',
  padding: 12,
  borderRadius: 6,
  fontSize: 14,
  marginBottom: 10,
  fontWeight: 'bold',
}

const warningStyle: React.CSSProperties = {
  background: '#fef3c7',
  color: '#92400e',
  padding: 12,
  borderRadius: 6,
  fontSize: 13,
  marginBottom: 10,
  whiteSpace: 'pre-line',
}

const loadingStyle: React.CSSProperties = {
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  color: '#1e40af',
  padding: 20,
  borderRadius: 8,
  fontSize: 15,
  textAlign: 'center',
  marginTop: 15,
}

const statsContainerStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: 10,
  marginBottom: 15,
}

const statCardStyle: React.CSSProperties = {
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  padding: 15,
  textAlign: 'center',
}

const statLabelStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#64748b',
  marginBottom: 6,
}

const statValueStyle: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 'bold',
  color: '#1e293b',
}

const classSectionStyle: React.CSSProperties = {
  background: 'white',
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  padding: 15,
  marginBottom: 15,
}

const dayColumnStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  borderRadius: 6,
  overflow: 'hidden',
}

const dayHeaderStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: 8,
  textAlign: 'center',
  fontSize: 12,
  fontWeight: 'bold',
}

const emptyDayStyle: React.CSSProperties = {
  padding: 15,
  textAlign: 'center',
  color: '#cbd5e1',
  fontSize: 12,
}

const entryBoxStyle: React.CSSProperties = {
  padding: 6,
  borderTop: '1px solid #e2e8f0',
  textAlign: 'center',
}