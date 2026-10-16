import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type BreakGroup = {
  id: number
  name: string
  days: number[]
  start_slot: number
  end_slot: number
  break_type: 'break' | 'lunch'
  break_group_classes: { class_id: number }[] | null
}

type ClassRow = {
  id: number
  name: string
}

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']

const TIME_SLOTS = Array.from({ length: 38 }, (_, i) => {
  const startMin = 8 * 60 + i * 15
  const fmt = (m: number) =>
    `${Math.floor(m / 60).toString().padStart(2, '0')}:${(m % 60).toString().padStart(2, '0')}`
  return { index: i + 1, label: fmt(startMin) }
})

const END_SLOTS = Array.from({ length: 38 }, (_, i) => {
  const endMin = 8 * 60 + (i + 1) * 15
  const fmt = (m: number) =>
    `${Math.floor(m / 60).toString().padStart(2, '0')}:${(m % 60).toString().padStart(2, '0')}`
  return { index: i + 1, label: fmt(endMin) }
})

type Props = {
  schoolId: string
}

export function BreakManager({ schoolId }: Props) {
  const [breaks, setBreaks] = useState<BreakGroup[]>([])
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingBreak, setEditingBreak] = useState<BreakGroup | null>(null)

  async function loadData() {
    setLoading(true)
    setError('')

    const { data: breaksData, error: brErr } = await supabase
      .from('break_groups')
      .select(`
        id, name, days, start_slot, end_slot, break_type,
        break_group_classes(class_id)
      `)
      .eq('school_id', schoolId)
      .order('start_slot')

    if (brErr) {
      setError(brErr.message)
      setLoading(false)
      return
    }

    const { data: classesData } = await supabase
      .from('classes')
      .select('id, name')
      .eq('school_id', schoolId)
      .order('name')

    const breaksArr: BreakGroup[] = (breaksData || []).map((b: any) => ({
      id: b.id,
      name: b.name,
      days: Array.isArray(b.days) ? b.days : [],
      start_slot: b.start_slot,
      end_slot: b.end_slot,
      break_type: b.break_type,
      break_group_classes: b.break_group_classes,
    }))

    setBreaks(breaksArr)
    setClasses(classesData || [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [schoolId])

  if (loading) return <p style={{ color: '#64748b' }}>جاري التحميل...</p>
  if (error) return <div style={errorStyle}>{error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 'bold', fontSize: 16, color: '#1e293b' }}>
            ☕ إدارة الفسح والأوقات
          </div>
          <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            حدّد أوقات الفسح والغداء لكل قسم أو مجموعة أقسام
          </div>
        </div>
        <button onClick={() => setShowForm(true)} style={addBtnStyle}>
          ➕ فسحة جديدة
        </button>
      </div>

      {breaks.length === 0 ? (
        <div style={emptyTabStyle}>
          <div style={{ fontSize: 50, marginBottom: 10 }}>☕</div>
          <h3 style={{ margin: 0, color: '#1e293b' }}>لا توجد فسح محدّدة</h3>
          <p style={{ color: '#64748b', marginTop: 8 }}>
            أضف أول فسحة أو غداء
          </p>
        </div>
      ) : (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>النوع</th>
              <th style={thStyle}>الاسم</th>
              <th style={thStyle}>الأيام</th>
              <th style={thStyle}>الوقت</th>
              <th style={thStyle}>المدة</th>
              <th style={thStyle}>الأقسام</th>
              <th style={thStyle}>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {breaks.map((b) => {
              const durationMin = (b.end_slot - b.start_slot + 1) * 15
              const classCount = b.break_group_classes?.length || 0
              const isAllClasses = classCount === classes.length
              return (
                <tr key={b.id}>
                  <td style={tdStyle}>
                    {b.break_type === 'lunch' ? (
                      <span style={lunchBadgeStyle}>🍽️ غداء</span>
                    ) : (
                      <span style={breakBadgeStyle}>☕ فسحة</span>
                    )}
                  </td>
                  <td style={tdStyle}><strong>{b.name}</strong></td>
                  <td style={tdStyle}>
                    {b.days.length === 0 ? (
                      <span style={allDaysBadgeStyle}>كل الأيام</span>
                    ) : b.days.length === 1 ? (
                      <span style={{ fontSize: 12 }}>{DAYS[b.days[0]]}</span>
                    ) : (
                      <span style={{ fontSize: 12 }}>
                        {b.days.map(d => DAYS[d]).join(' • ')}
                      </span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    <span style={{ direction: 'ltr', display: 'inline-block', fontSize: 13 }}>
                      {TIME_SLOTS[b.start_slot - 1]?.label} — {END_SLOTS[b.end_slot - 1]?.label}
                    </span>
                  </td>
                  <td style={tdStyle}>
                    <strong style={{ color: durationMin >= 45 ? '#dc2626' : '#3B82F6' }}>
                      {durationMin} د
                    </strong>
                  </td>
                  <td style={tdStyle}>
                    {isAllClasses ? (
                      <span style={allClassesBadgeStyle}>كل الأقسام ({classCount})</span>
                    ) : (
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        {classCount} {classCount === 1 ? 'قسم' : 'أقسام'}
                      </span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    <button
                      onClick={() => setEditingBreak(b)}
                      style={editBtnStyle}
                      title="تعديل"
                    >
                      ✏️
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {showForm && (
        <BreakForm
          schoolId={schoolId}
          classes={classes}
          onSaved={() => {
            setShowForm(false)
            loadData()
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {editingBreak && (
        <EditBreakForm
          breakGroup={editingBreak}
          classes={classes}
          onSaved={() => {
            setEditingBreak(null)
            loadData()
          }}
          onCancel={() => setEditingBreak(null)}
          onDeleted={() => {
            setEditingBreak(null)
            loadData()
          }}
        />
      )}
    </div>
  )
}

// ============================================================
// نموذج إضافة فسحة
// ============================================================
function BreakForm({
  schoolId,
  classes,
  onSaved,
  onCancel,
}: {
  schoolId: string
  classes: ClassRow[]
  onSaved: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState('')
  const [breakType, setBreakType] = useState<'break' | 'lunch'>('break')
  const [selectedDays, setSelectedDays] = useState<number[]>([])
  const [startSlot, setStartSlot] = useState(21)
  const [endSlot, setEndSlot] = useState(24)
  const [selectedClasses, setSelectedClasses] = useState<number[]>([])
  const [allClasses, setAllClasses] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (allClasses) {
      setSelectedClasses(classes.map(c => c.id))
    }
  }, [allClasses, classes])

  function toggleClass(id: number) {
    if (allClasses) setAllClasses(false)
    setSelectedClasses(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function toggleDay(dayIndex: number) {
    setSelectedDays(prev =>
      prev.includes(dayIndex) ? prev.filter(d => d !== dayIndex) : [...prev, dayIndex]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('اسم الفسحة مطلوب')
      return
    }

    if (selectedClasses.length === 0) {
      setError('يجب اختيار قسم واحد على الأقل')
      return
    }

    if (startSlot > endSlot) {
      setError('وقت النهاية يجب أن يكون بعد وقت البداية')
      return
    }

    setSaving(true)

    const { data: newBreak, error: brErr } = await supabase
      .from('break_groups')
      .insert({
        school_id: schoolId,
        name: name.trim(),
        days: selectedDays,
        start_slot: startSlot,
        end_slot: endSlot,
        break_type: breakType,
      })
      .select()
      .single()

    if (brErr || !newBreak) {
      setSaving(false)
      setError(brErr?.message || 'فشل إنشاء الفسحة')
      return
    }

    const { error: linkErr } = await supabase
      .from('break_group_classes')
      .insert(
        selectedClasses.map(cid => ({
          break_group_id: newBreak.id,
          class_id: cid,
        }))
      )

    setSaving(false)

    if (linkErr) {
      setError(linkErr.message)
      return
    }

    onSaved()
  }

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0 }}>➕ فسحة جديدة</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>
            النوع *
            <select
              value={breakType}
              onChange={(e) => setBreakType(e.target.value as any)}
              style={inputStyle}
            >
              <option value="break">☕ فسحة</option>
              <option value="lunch">🍽️ غداء</option>
            </select>
          </label>

          <label style={labelStyle}>
            الاسم *
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
              autoFocus
              placeholder="مثال: الفسحة الكبرى"
            />
          </label>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              الأيام ({selectedDays.length === 0 ? 'كل الأيام' : `${selectedDays.length} مختار`})
            </div>
            <div style={daysBoxStyle}>
              {DAYS.map((day, idx) => (
                <label key={idx} style={dayCheckboxStyle}>
                  <input
                    type="checkbox"
                    checked={selectedDays.includes(idx)}
                    onChange={() => toggleDay(idx)}
                    style={{ marginLeft: 6, width: 16, height: 16, cursor: 'pointer' }}
                  />
                  {day}
                </label>
              ))}
            </div>
            {selectedDays.length === 0 && (
              <div style={hintStyle}>
                💡 اتركها فارغة ليعمل في كل الأيام
              </div>
            )}
          </div>

          <div style={grid2Style}>
            <label style={labelStyle}>
              من الساعة *
              <select
                value={startSlot}
                onChange={(e) => setStartSlot(Number(e.target.value))}
                style={inputStyle}
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s.index} value={s.index}>{s.label}</option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              إلى الساعة *
              <select
                value={endSlot}
                onChange={(e) => setEndSlot(Number(e.target.value))}
                style={inputStyle}
              >
                {END_SLOTS.filter(s => s.index >= startSlot).map((s) => (
                  <option key={s.index} value={s.index}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div style={durationPreviewStyle}>
            ⏱️ المدة: <strong>{(endSlot - startSlot + 1) * 15} دقيقة</strong>
          </div>

          <div style={{ marginTop: 10, marginBottom: 10 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              الأقسام المعنية * ({selectedClasses.length} مختار)
            </div>

            {classes.length === 0 ? (
              <div style={{ color: '#991b1b', padding: 10, background: '#fee2e2', borderRadius: 6, fontSize: 13 }}>
                ⚠️ لا توجد أقسام في هذه المؤسسة.
              </div>
            ) : (
              <>
                <label style={allClassesLabelStyle}>
                  <input
                    type="checkbox"
                    checked={allClasses}
                    onChange={(e) => setAllClasses(e.target.checked)}
                    style={{ marginLeft: 8, width: 16, height: 16, cursor: 'pointer' }}
                  />
                  <strong>كل الأقسام ({classes.length})</strong>
                </label>

                <div style={classesBoxStyle}>
                  {classes.map(c => (
                    <label key={c.id} style={checkboxLabelStyle}>
                      <input
                        type="checkbox"
                        checked={selectedClasses.includes(c.id)}
                        onChange={() => toggleClass(c.id)}
                        disabled={allClasses}
                        style={{ marginLeft: 8, width: 16, height: 16, cursor: allClasses ? 'not-allowed' : 'pointer' }}
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>

          {error && <div style={errorStyle}>{error}</div>}

          <div style={actionsStyle}>
            <button type="submit" disabled={saving} style={primaryBtnStyle}>
              {saving ? '... جاري الحفظ' : '💾 حفظ الفسحة'}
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
// نموذج تعديل فسحة
// ============================================================
function EditBreakForm({
  breakGroup,
  classes,
  onSaved,
  onCancel,
  onDeleted,
}: {
  breakGroup: BreakGroup
  classes: ClassRow[]
  onSaved: () => void
  onCancel: () => void
  onDeleted: () => void
}) {
  const [name, setName] = useState(breakGroup.name)
  const [breakType, setBreakType] = useState<'break' | 'lunch'>(breakGroup.break_type)
  const [selectedDays, setSelectedDays] = useState<number[]>(breakGroup.days || [])
  const [startSlot, setStartSlot] = useState(breakGroup.start_slot)
  const [endSlot, setEndSlot] = useState(breakGroup.end_slot)
  const [selectedClasses, setSelectedClasses] = useState<number[]>(
    breakGroup.break_group_classes?.map(bc => bc.class_id) || []
  )
  const [allClasses, setAllClasses] = useState(
    breakGroup.break_group_classes?.length === classes.length
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (allClasses) {
      setSelectedClasses(classes.map(c => c.id))
    }
  }, [allClasses, classes])

  function toggleClass(id: number) {
    if (allClasses) setAllClasses(false)
    setSelectedClasses(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function toggleDay(dayIndex: number) {
    setSelectedDays(prev =>
      prev.includes(dayIndex) ? prev.filter(d => d !== dayIndex) : [...prev, dayIndex]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('اسم الفسحة مطلوب')
      return
    }

    if (selectedClasses.length === 0) {
      setError('يجب اختيار قسم واحد على الأقل')
      return
    }

    if (startSlot > endSlot) {
      setError('وقت النهاية يجب أن يكون بعد وقت البداية')
      return
    }

    setSaving(true)

    const { error: brErr } = await supabase
      .from('break_groups')
      .update({
        name: name.trim(),
        days: selectedDays,
        start_slot: startSlot,
        end_slot: endSlot,
        break_type: breakType,
      })
      .eq('id', breakGroup.id)

    if (brErr) {
      setSaving(false)
      setError(brErr.message)
      return
    }

    await supabase
      .from('break_group_classes')
      .delete()
      .eq('break_group_id', breakGroup.id)

    const { error: linkErr } = await supabase
      .from('break_group_classes')
      .insert(
        selectedClasses.map(cid => ({
          break_group_id: breakGroup.id,
          class_id: cid,
        }))
      )

    setSaving(false)

    if (linkErr) {
      setError(linkErr.message)
      return
    }

    onSaved()
  }

  async function handleDelete() {
    setSaving(true)

    await supabase
      .from('break_group_classes')
      .delete()
      .eq('break_group_id', breakGroup.id)

    const { error: err } = await supabase
      .from('break_groups')
      .delete()
      .eq('id', breakGroup.id)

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
          <h2 style={{ margin: 0 }}>✏️ تعديل الفسحة</h2>
          <button onClick={onCancel} style={closeBtnStyle}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>
            النوع *
            <select
              value={breakType}
              onChange={(e) => setBreakType(e.target.value as any)}
              style={inputStyle}
            >
              <option value="break">☕ فسحة</option>
              <option value="lunch">🍽️ غداء</option>
            </select>
          </label>

          <label style={labelStyle}>
            الاسم *
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={inputStyle}
              autoFocus
            />
          </label>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              الأيام ({selectedDays.length === 0 ? 'كل الأيام' : `${selectedDays.length} مختار`})
            </div>
            <div style={daysBoxStyle}>
              {DAYS.map((day, idx) => (
                <label key={idx} style={dayCheckboxStyle}>
                  <input
                    type="checkbox"
                    checked={selectedDays.includes(idx)}
                    onChange={() => toggleDay(idx)}
                    style={{ marginLeft: 6, width: 16, height: 16, cursor: 'pointer' }}
                  />
                  {day}
                </label>
              ))}
            </div>
            {selectedDays.length === 0 && (
              <div style={hintStyle}>
                💡 اتركها فارغة ليعمل في كل الأيام
              </div>
            )}
          </div>

          <div style={grid2Style}>
            <label style={labelStyle}>
              من الساعة *
              <select
                value={startSlot}
                onChange={(e) => setStartSlot(Number(e.target.value))}
                style={inputStyle}
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s.index} value={s.index}>{s.label}</option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              إلى الساعة *
              <select
                value={endSlot}
                onChange={(e) => setEndSlot(Number(e.target.value))}
                style={inputStyle}
              >
                {END_SLOTS.filter(s => s.index >= startSlot).map((s) => (
                  <option key={s.index} value={s.index}>{s.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div style={durationPreviewStyle}>
            ⏱️ المدة: <strong>{(endSlot - startSlot + 1) * 15} دقيقة</strong>
          </div>

          <div style={{ marginTop: 10, marginBottom: 10 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 14 }}>
              الأقسام المعنية * ({selectedClasses.length} مختار)
            </div>

            <label style={allClassesLabelStyle}>
              <input
                type="checkbox"
                checked={allClasses}
                onChange={(e) => setAllClasses(e.target.checked)}
                style={{ marginLeft: 8, width: 16, height: 16, cursor: 'pointer' }}
              />
              <strong>كل الأقسام ({classes.length})</strong>
            </label>

            <div style={classesBoxStyle}>
              {classes.map(c => (
                <label key={c.id} style={checkboxLabelStyle}>
                  <input
                    type="checkbox"
                    checked={selectedClasses.includes(c.id)}
                    onChange={() => toggleClass(c.id)}
                    disabled={allClasses}
                    style={{ marginLeft: 8, width: 16, height: 16, cursor: allClasses ? 'not-allowed' : 'pointer' }}
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </div>

          {error && <div style={errorStyle}>{error}</div>}

          {confirmDelete ? (
            <div style={confirmBoxStyle}>
              <div style={{ marginBottom: 10, fontWeight: 'bold', color: '#991b1b' }}>
                ⚠️ هل أنت متأكد من حذف "{breakGroup.name}"؟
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
const addBtnStyle: React.CSSProperties = {
  background: '#3B82F6',
  color: 'white',
  border: 'none',
  padding: '10px 20px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 'bold',
  fontFamily: 'inherit',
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

const emptyTabStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: 40,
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
  padding: '10px 12px',
  textAlign: 'right',
  fontSize: 12,
  fontWeight: 'bold',
}

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid #e2e8f0',
  fontSize: 13,
  color: '#1e293b',
}

const breakBadgeStyle: React.CSSProperties = {
  background: '#dbeafe',
  color: '#1e40af',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 'bold',
  display: 'inline-block',
}

const lunchBadgeStyle: React.CSSProperties = {
  background: '#fef3c7',
  color: '#92400e',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 'bold',
  display: 'inline-block',
}

const allClassesBadgeStyle: React.CSSProperties = {
  background: '#dcfce7',
  color: '#166534',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 11,
  fontWeight: 'bold',
  display: 'inline-block',
}

const allDaysBadgeStyle: React.CSSProperties = {
  background: '#f3e8ff',
  color: '#6b21a8',
  padding: '3px 10px',
  borderRadius: 12,
  fontSize: 11,
  fontWeight: 'bold',
  display: 'inline-block',
}

const daysBoxStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(5, 1fr)',
  gap: 8,
  padding: 10,
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: 6,
}

const dayCheckboxStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  fontSize: 13,
  padding: '6px 8px',
  borderRadius: 4,
  background: 'white',
  border: '1px solid #e2e8f0',
}

const hintStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#64748b',
  marginTop: 4,
  textAlign: 'center',
}

const durationPreviewStyle: React.CSSProperties = {
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  color: '#1e40af',
  padding: 10,
  borderRadius: 6,
  fontSize: 14,
  marginBottom: 14,
  textAlign: 'center',
}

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

const classesBoxStyle: React.CSSProperties = {
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  padding: 12,
  maxHeight: 200,
  overflowY: 'auto',
  background: '#f8fafc',
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 8,
}

const checkboxLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  fontSize: 13,
  padding: '4px 8px',
  borderRadius: 4,
  background: 'white',
  border: '1px solid #e2e8f0',
}

const allClassesLabelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  fontSize: 14,
  padding: '8px 12px',
  background: '#dcfce7',
  borderRadius: 6,
  marginBottom: 8,
  border: '1px solid #86efac',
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