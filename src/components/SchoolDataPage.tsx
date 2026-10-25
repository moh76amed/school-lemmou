import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AddSubjectForm } from './AddSubjectForm'
import { EditSubjectForm } from './EditSubjectForm'
import { AddClassForm } from './AddClassForm'
import { AddTeacherForm } from './AddTeacherForm'
import { EditTeacherForm } from './EditTeacherForm'
import { SubjectHoursTab } from './SubjectHoursTab'
import { BreakManager } from './BreakManager'
import { AddTrackForm } from './AddTrackForm'
import { EditClassForm } from './EditClassForm'
import { EditTrackForm } from './EditTrackForm'
import { ClassScheduleManager } from './ClassScheduleManager' // <-- إضافة استيراد الملف الجديد

type School = {
  id: string
  name: string
  school_type: string
}

type Subject = {
  id: number
  name: string
  code: string | null
  color: string | null
  school_id: string | null
}

type Tab = 'subjects' | 'classes' | 'tracks' | 'teachers' | 'hours' | 'breaks' | 'schedule' | 'settings' // <-- إضافة 'schedule'

export function SchoolDataPage() {
  const [schools, setSchools] = useState<School[]>([])
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('')
  const [activeTab, setActiveTab] = useState<Tab>('subjects')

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

  return (
    <div>
      {/* الرأس */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={titleStyle}>🏫 إدارة بيانات المؤسسة</h1>
        <p style={subtitleStyle}>
          اختر مؤسسة ثم ابدأ بإدارة بياناتها
        </p>
      </div>

      {/* اختيار المؤسسة */}
      <div style={schoolSelectorStyle}>
        <label style={{ fontWeight: 'bold', fontSize: 14 }}>
          المؤسسة:
          <select
            value={selectedSchoolId}
            onChange={(e) => setSelectedSchoolId(e.target.value)}
            style={selectStyle}
          >
            {schools.length === 0 && (
              <option value="">— لا توجد مؤسسات —</option>
            )}
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        {selectedSchool && (
          <div style={schoolBadgeStyle}>
            {getTypeLabel(selectedSchool.school_type)}
          </div>
        )}
      </div>

      {/* رسالة إذا لا توجد مؤسسات */}
      {schools.length === 0 && (
        <div style={emptyStyle}>
          <p>لا توجد مؤسسات بعد. اذهب إلى <strong>🏫 المؤسسات</strong> وأضف واحدة أولًا.</p>
        </div>
      )}

      {/* التبويبات */}
      {selectedSchoolId && (
        <>
          <div style={tabsStyle}>
            <button
              onClick={() => setActiveTab('subjects')}
              style={activeTab === 'subjects' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              📚 المواد
            </button>
            <button
              onClick={() => setActiveTab('classes')}
              style={activeTab === 'classes' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              🎓 الأقسام
            </button>
            {selectedSchool?.school_type === 'secondary' && (
              <button
                onClick={() => setActiveTab('tracks')}
                style={activeTab === 'tracks' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
              >
                🎯 الشعب
              </button>
            )}
            <button
              onClick={() => setActiveTab('teachers')}
              style={activeTab === 'teachers' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              👨‍🏫 الأساتذة
            </button>
            <button
              onClick={() => setActiveTab('hours')}
              style={activeTab === 'hours' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              ⏱️ الحجم الساعي
            </button>
            <button
              onClick={() => setActiveTab('breaks')}
              style={activeTab === 'breaks' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              ☕ الفسح
            </button>
            {/* التبويبة الجديدة */}
            <button
              onClick={() => setActiveTab('schedule')}
              style={activeTab === 'schedule' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              ⏰ أوقات الدوام
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              style={activeTab === 'settings' ? { ...tabStyle, ...tabActiveStyle } : tabStyle}
            >
              ⚙️ الإعدادات
            </button>
          </div>

          {/* محتوى التبويبة */}
          <div style={tabContentStyle}>
            {activeTab === 'subjects' && (
              <SubjectsTab schoolId={selectedSchoolId} />
            )}
            {activeTab === 'classes' && selectedSchool && (
              <ClassesTab 
                schoolId={selectedSchoolId} 
                schoolType={selectedSchool.school_type}
              />
            )}
            {activeTab === 'tracks' && selectedSchool?.school_type === 'secondary' && (
              <TracksTab schoolId={selectedSchoolId} />
            )}
            {activeTab === 'teachers' && (
              <TeachersTab schoolId={selectedSchoolId} />
            )}
            {activeTab === 'hours' && selectedSchool && (
              <SubjectHoursTab 
                schoolId={selectedSchoolId} 
                schoolType={selectedSchool.school_type} 
              />
            )}
            {activeTab === 'breaks' && (
              <BreakManager schoolId={selectedSchoolId} />
            )}
            {/* ربط التبويبة الجديدة */}
            {activeTab === 'schedule' && (
              <ClassScheduleManager schoolId={selectedSchoolId} />
            )}
            {activeTab === 'settings' && <PlaceholderTab label="الإعدادات" />}
          </div>
        </>
      )}
    </div>
  )
}

// ============================================================
// تبويبة المواد (Subjects)
// ============================================================
function SubjectsTab({ schoolId }: { schoolId: string }) {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)

  async function loadSubjects() {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('subjects')
      .select('*')
      .eq('school_id', schoolId)
      .order('id')

    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    setSubjects(data || [])
  }

  useEffect(() => {
    loadSubjects()
  }, [schoolId])

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>
  if (error) return <div style={errorStyle}>{error}</div>

  if (subjects.length === 0) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <div style={{ color: '#64748b', fontSize: 14 }}>
            عدد المواد: <strong>0</strong>
          </div>
          <button onClick={() => setShowAddForm(true)} style={addSubjectBtnStyle}>
            ➕ إضافة مادة
          </button>
        </div>

        <div style={emptyTabStyle}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>📚</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد مواد بعد</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            ابدأ بإضافة أول مادة لهذه المؤسسة
          </p>
        </div>

        {showAddForm && (
          <AddSubjectForm
            schoolId={schoolId}
            onSaved={() => {
              setShowAddForm(false)
              loadSubjects()
            }}
            onCancel={() => setShowAddForm(false)}
          />
        )}
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
        <div style={{ color: '#64748b', fontSize: 14 }}>
          عدد المواد: <strong>{subjects.length}</strong>
        </div>
        <button onClick={() => setShowAddForm(true)} style={addSubjectBtnStyle}>
          ➕ إضافة مادة
        </button>
      </div>

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>#</th>
            <th style={thStyle}>اللون</th>
            <th style={thStyle}>الاسم</th>
            <th style={thStyle}>الرمز</th>
            <th style={thStyle}>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((s, i) => (
            <tr key={s.id}>
              <td style={tdStyle}>{i + 1}</td>
              <td style={tdStyle}>
                <div style={{
                  width: 24, height: 24,
                  background: s.color || '#ccc',
                  borderRadius: 4,
                  border: '1px solid #999'
                }} />
              </td>
              <td style={tdStyle}>{s.name}</td>
              <td style={tdStyle}>{s.code || '—'}</td>
              <td style={tdStyle}>
                <button
                  onClick={() => setEditingSubject(s)}
                  style={editSubjectBtnStyle}
                  title="تعديل"
                >
                  ✏️
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {showAddForm && (
        <AddSubjectForm
          schoolId={schoolId}
          onSaved={() => {
            setShowAddForm(false)
            loadSubjects()
          }}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      {editingSubject && (
        <EditSubjectForm
          subject={editingSubject}
          onSaved={() => {
            setEditingSubject(null)
            loadSubjects()
          }}
          onCancel={() => setEditingSubject(null)}
          onDeleted={() => {
            setEditingSubject(null)
            loadSubjects()
          }}
        />
      )}
    </div>
  )
}
// ============================================================
// تبويبة الأقسام (Classes)
// ============================================================
type ClassRow = {
  id: number
  name: string
  level_id: number | null
  school_id: string | null
  student_count: number | null
  male_count: number | null
  female_count: number | null
  levels: { name: string; order_index: number } | null
}

function ClassesTab({ schoolId, schoolType }: { schoolId: string; schoolType: string }) {
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingClass, setEditingClass] = useState<ClassRow | null>(null)

  async function loadClasses() {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('classes')
      .select('id, name, level_id, school_id, student_count, male_count, female_count, levels(name, order_index)')
      .eq('school_id', schoolId)

    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    // فرز حسب order_index ثم الاسم
    const sorted = (data || []).sort((a: any, b: any) => {
      const orderA = a.levels?.order_index ?? 999
      const orderB = b.levels?.order_index ?? 999
      if (orderA !== orderB) return orderA - orderB
      return (a.name || '').localeCompare(b.name || '', 'ar')
    })
    setClasses(sorted as any)
  }

  useEffect(() => {
    loadClasses()
  }, [schoolId])

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>
  if (error) return <div style={errorStyle}>{error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
        <div style={{ color: '#64748b', fontSize: 14 }}>
          عدد الأقسام: <strong>{classes.length}</strong>
        </div>
        <button onClick={() => setShowAddForm(true)} style={addSubjectBtnStyle}>
          ➕ إضافة قسم
        </button>
      </div>

      {classes.length === 0 ? (
        <div style={emptyTabStyle}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>🎓</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد أقسام بعد</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            ابدأ بإضافة أول قسم لهذه المؤسسة
          </p>
        </div>
      ) : (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>#</th>
              <th style={thStyle}>اسم القسم</th>
              <th style={thStyle}>المستوى</th>
              <th style={thStyle}>ذكور</th>
              <th style={thStyle}>إناث</th>
              <th style={thStyle}>المجموع</th>
              <th style={thStyle}>إجراءات</th>
              </tr>
            
          </thead>
          <tbody>
            {classes.map((c, i) => (
              <tr key={c.id}>
                <td style={tdStyle}>{i + 1}</td>
                <td style={tdStyle}><strong>{c.name}</strong></td>
                <td style={tdStyle}>{c.levels?.name || '—'}</td>
                <td style={tdStyle}>{c.male_count ?? 0}</td>
                <td style={tdStyle}>{c.female_count ?? 0}</td>
                <td style={tdStyle}>
                  <strong style={{ color: '#1e40af' }}>{c.student_count ?? 0}</strong>
                </td>
                <td style={tdStyle}>
                  <button
                    onClick={() => setEditingClass(c)}
                    style={editSubjectBtnStyle}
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

            {showAddForm && (
        <AddClassForm
          schoolId={schoolId}
          schoolType={schoolType}
          onSaved={() => {
            setShowAddForm(false)
            loadClasses()
          }}
          onCancel={() => setShowAddForm(false)}
        />
      )}
      
      {editingClass && (
        <EditClassForm
          classRow={editingClass}
          schoolType={schoolType}
          onSaved={() => {
            setEditingClass(null)
            loadClasses()
          }}
          onCancel={() => setEditingClass(null)}
          onDeleted={() => {
            setEditingClass(null)
            loadClasses()
          }}
        />
      )}
    </div>
  )
}
// ============================================================
// تبويبة الشعب (Tracks)
// ============================================================
type TrackRow = {
  id: number
  name: string
  code: string | null
  color: string | null
  level_id: number | null
  order_index: number | null
  levels: { name: string; code: string; order_index: number } | null
}

function TracksTab({ schoolId }: { schoolId: string }) {
  const [tracks, setTracks] = useState<TrackRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingTrack, setEditingTrack] = useState<TrackRow | null>(null)

  async function loadTracks() {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('tracks')
      .select('id, name, code, color, level_id, order_index, levels(name, code, order_index)')
      .eq('school_id', schoolId)

    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    // فرز حسب order_index المستوى
    const sorted = (data || []).sort((a: any, b: any) => {
      const orderA = a.levels?.order_index ?? 999
      const orderB = b.levels?.order_index ?? 999
      if (orderA !== orderB) return orderA - orderB
      return (a.name || '').localeCompare(b.name || '', 'ar')
    })
    setTracks(sorted as any)
  }

  useEffect(() => {
    loadTracks()
  }, [schoolId])

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>
  if (error) return <div style={errorStyle}>{error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
        <div style={{ color: '#64748b', fontSize: 14 }}>
          عدد الشعب: <strong>{tracks.length}</strong>
        </div>
        <button onClick={() => setShowAddForm(true)} style={addSubjectBtnStyle}>
          ➕ إضافة شعبة
        </button>
      </div>

      {tracks.length === 0 ? (
        <div style={emptyTabStyle}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>🎯</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد شعب بعد</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            أضف شعب الثانوي لهذه المؤسسة
          </p>
        </div>
      ) : (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>#</th>
              <th style={thStyle}>اللون</th>
              <th style={thStyle}>اسم الشعبة</th>
              <th style={thStyle}>الرمز</th>
              <th style={thStyle}>المستوى</th>
              <th style={thStyle}>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {tracks.map((t, i) => (
              <tr key={t.id}>
                <td style={tdStyle}>{i + 1}</td>
                <td style={tdStyle}>
                  <div style={{
                    width: 24, height: 24,
                    background: t.color || '#ccc',
                    borderRadius: 4,
                    border: '1px solid #999',
                  }} />
                </td>
                <td style={tdStyle}><strong>{t.name}</strong></td>
                <td style={tdStyle}>{t.code || '—'}</td>
                                <td style={tdStyle}>
                  {t.levels?.name || '—'}
                  {t.levels?.code && (
                    <span style={{ color: '#64748b', fontSize: 12, marginRight: 4 }}>
                      ({t.levels.code})
                    </span>
                  )}
                </td>
                <td style={tdStyle}>
                  <button
                    onClick={() => setEditingTrack(t)}
                    style={editSubjectBtnStyle}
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

      {showAddForm && (
        <AddTrackForm
          schoolId={schoolId}
          onSaved={() => {
            setShowAddForm(false)
            loadTracks()
          }}
          onCancel={() => setShowAddForm(false)}
        />
      )}
      
      {editingTrack && (
        <EditTrackForm
          track={editingTrack}
          onSaved={() => {
            setEditingTrack(null)
            loadTracks()
          }}
          onCancel={() => setEditingTrack(null)}
          onDeleted={() => {
            setEditingTrack(null)
            loadTracks()
          }}
        />
      )}
    </div>
  )
}

// ============================================================
// تبويبة الأساتذة (Teachers)
// ============================================================
type TeacherRow = {
  id: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  is_teacher: boolean | null
  contract_type: string | null
  min_hours_per_week: number | null
  max_hours_per_week: number | null
  max_hours_per_day: number | null
  teacher_subjects: { subjects: { id: number; name: string; color: string } | null }[] | null
}

function TeachersTab({ schoolId }: { schoolId: string }) {
  const [teachers, setTeachers] = useState<TeacherRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState<TeacherRow | null>(null)

  async function loadTeachers() {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('teachers')
      .select(`
        id, first_name, last_name, email, phone,
        is_teacher, contract_type,
        min_hours_per_week, max_hours_per_week, max_hours_per_day,
        teacher_subjects(subjects(id, name, color))
      `)
      .eq('school_id', schoolId)
      .eq('is_teacher', true)
      .order('last_name')

    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    setTeachers((data as any) || [])
  }

  useEffect(() => {
    loadTeachers()
  }, [schoolId])

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>
  if (error) return <div style={errorStyle}>{error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
        <div style={{ color: '#64748b', fontSize: 14 }}>
          عدد الأساتذة: <strong>{teachers.length}</strong>
        </div>
        <button onClick={() => setShowAddForm(true)} style={addSubjectBtnStyle}>
          ➕ إضافة أستاذ
        </button>
      </div>

      {teachers.length === 0 ? (
        <div style={emptyTabStyle}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>👨‍🏫</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا يوجد أساتذة بعد</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            ابدأ بإضافة أول أستاذ لهذه المؤسسة
          </p>
        </div>
      ) : (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>#</th>
              <th style={thStyle}>الاسم واللقب</th>
              <th style={thStyle}>التوظيف</th>
              <th style={thStyle}>المواد</th>
              <th style={thStyle}>الساعات الأسبوعية</th>
              <th style={thStyle}>الهاتف</th>
              <th style={thStyle}>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {teachers.map((t, i) => (
              <tr key={t.id}>
                <td style={tdStyle}>{i + 1}</td>
                 <td style={tdStyle}>
                  <strong>{t.last_name} {t.first_name}</strong>
                  {t.email && (
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                      {t.email}
                    </div>
                  )}
                </td>
                <td style={tdStyle}>
                  {getContractBadge(t.contract_type)}
                </td>
                <td style={tdStyle}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {t.teacher_subjects && t.teacher_subjects.length > 0
                      ? t.teacher_subjects.map((ts, idx) => (
                          <span
                            key={idx}
                            style={{
                              background: ts.subjects?.color || '#ccc',
                              color: 'white',
                              padding: '2px 8px',
                              borderRadius: 10,
                              fontSize: 11,
                              fontWeight: 'bold',
                            }}
                          >
                            {ts.subjects?.name || '—'}
                          </span>
                        ))
                      : <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>
                    }
                  </div>
                </td>
                <td style={tdStyle}>
                  <span style={{ fontSize: 13 }}>
                    {t.min_hours_per_week ?? 0} — {t.max_hours_per_week ?? 0}
                  </span>
                </td>
                                <td style={tdStyle}>
                  <span style={{ direction: 'ltr', display: 'inline-block', fontSize: 13 }}>
                    {t.phone || '—'}
                  </span>
                </td>
                <td style={tdStyle}>
                  <button
                    onClick={() => setEditingTeacher(t)}
                    style={editSubjectBtnStyle}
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

      {showAddForm && (
        <AddTeacherForm
          schoolId={schoolId}
          onSaved={() => {
            setShowAddForm(false)
            loadTeachers()
          }}
          onCancel={() => setShowAddForm(false)}
        />
      )}
      
      {editingTeacher && (
        <EditTeacherForm
          teacher={editingTeacher}
          schoolId={schoolId}
          onSaved={() => {
            setEditingTeacher(null)
            loadTeachers()
          }}
          onCancel={() => setEditingTeacher(null)}
          onDeleted={() => {
            setEditingTeacher(null)
            loadTeachers()
          }}
        />
      )}
    </div>
  )
}

function getContractBadge(type: string | null) {
  const base: React.CSSProperties = {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 'bold',
    display: 'inline-block',
    whiteSpace: 'nowrap',
  }
  switch (type) {
    case 'permanent':
      return <span style={{ ...base, background: '#dcfce7', color: '#166534' }}>🟢 دائم</span>
    case 'contract':
      return <span style={{ ...base, background: '#fef3c7', color: '#92400e' }}>🟡 متعاقد</span>
    case 'vacation':
      return <span style={{ ...base, background: '#dbeafe', color: '#1e40af' }}>🔵 استخلاف</span>
    default:
      return <span style={{ ...base, background: '#e5e7eb', color: '#374151' }}>—</span>
  }
}

// ============================================================
// تبويبة مؤقتة (للأقسام، الأساتذة، الإعدادات)
// ============================================================
function PlaceholderTab({ label }: { label: string }) {
  return (
    <div style={emptyTabStyle}>
      <div style={{ fontSize: 50, marginBottom: 10 }}>🚧</div>
      <h3 style={{ margin: 0, color: '#1e293b' }}>صفحة {label}</h3>
      <p style={{ color: '#64748b', marginTop: 8 }}>
        قيد البناء — ستُبنى في الخطوات القادمة
      </p>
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

// ============================================================
// الأنماط
// ============================================================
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

const schoolSelectorStyle: React.CSSProperties = {
  background: 'white',
  padding: 20,
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  marginBottom: 20,
  display: 'flex',
  alignItems: 'center',
  gap: 15,
  flexWrap: 'wrap',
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

const schoolBadgeStyle: React.CSSProperties = {
  background: '#dbeafe',
  color: '#1e40af',
  padding: '4px 12px',
  borderRadius: 12,
  fontSize: 13,
  fontWeight: 'bold',
}

const tabsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 4,
  borderBottom: '2px solid #e2e8f0',
  marginBottom: 0,
}

const tabStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: '12px 20px',
  cursor: 'pointer',
  fontSize: 15,
  fontFamily: 'inherit',
  color: '#64748b',
  borderBottom: '3px solid transparent',
  marginBottom: -2,
  fontWeight: 'bold',
}

const tabActiveStyle: React.CSSProperties = {
  color: '#3B82F6',
  borderBottomColor: '#3B82F6',
}

const tabContentStyle: React.CSSProperties = {
  background: 'white',
  padding: 25,
  borderRadius: '0 0 8px 8px',
  border: '1px solid #e2e8f0',
  borderTop: 'none',
  minHeight: 300,
}

const emptyStyle: React.CSSProperties = {
  background: 'white',
  padding: 40,
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  textAlign: 'center',
  color: '#64748b',
}

const emptyTabStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: 40,
}

const errorStyle: React.CSSProperties = {
  background: '#fee2e2',
  color: '#991b1b',
  padding: 12,
  borderRadius: 6,
}

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  borderRadius: 8,
  overflow: 'hidden',
}

const thStyle: React.CSSProperties = {
  background: '#1e293b',
  color: 'white',
  padding: '10px 15px',
  textAlign: 'right',
  fontSize: 13,
  fontWeight: 'bold',
}

const tdStyle: React.CSSProperties = {
  padding: '10px 15px',
  borderBottom: '1px solid #e2e8f0',
  fontSize: 14,
  color: '#1e293b',
}
const addSubjectBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '8px 16px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 'bold',
  fontFamily: 'inherit',
}
const editSubjectBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '6px 12px',
  borderRadius: 4,
  cursor: 'pointer',
  fontSize: 14,
  fontFamily: 'inherit',
}