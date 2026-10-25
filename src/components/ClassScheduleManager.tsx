import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type ClassRow = {
  id: number
  name: string
}

type ScheduleEntry = {
  id: number
  class_id: number
  day_of_week: number
  start_slot: number
  end_slot: number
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

export function ClassScheduleManager({ schoolId }: { schoolId: string }) {
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([])
  const [selectedClass, setSelectedClass] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data: classesData } = await supabase
        .from('classes')
        .select('id, name, level_id, levels(order_index)')
        .eq('school_id', schoolId)
      
      const sortedClasses = (classesData || []).sort((a: any, b: any) => {
        const orderA = a.levels?.order_index ?? 999
        const orderB = b.levels?.order_index ?? 999
        if (orderA !== orderB) return orderA - orderB
        return (a.name || '').localeCompare(b.name || '', 'ar')
      })

      const { data: scheduleData, error: schedErr } = await supabase
        .from('class_schedule')
        .select('*')
        .eq('school_id', schoolId)
      
      if (schedErr) setError(schedErr.message)
      
      setClasses(sortedClasses)
      setSchedules(scheduleData || [])
      if (sortedClasses && sortedClasses.length > 0) setSelectedClass(sortedClasses[0].id)
      setLoading(false)
    }
    load()
  }, [schoolId])

  const getSchedule = (classId: number, day: number) => {
    return schedules.find(s => s.class_id === classId && s.day_of_week === day)
  }

  async function handleSaveDay(day: number, start: number, end: number) {
    if (!selectedClass) return
    setSaving(true)
    setError('')

    const existing = getSchedule(selectedClass, day)

    if (existing) {
      const { error: err } = await supabase
        .from('class_schedule')
        .update({ start_slot: start, end_slot: end })
        .eq('id', existing.id)
      if (err) setError(err.message)
      else setSchedules(prev => prev.map(s => s.id === existing.id ? { ...s, start_slot: start, end_slot: end } : s))
    } else {
      const { data, error: err } = await supabase
        .from('class_schedule')
        .insert({ 
          school_id: schoolId, // <-- تم إضافة school_id هنا
          class_id: selectedClass, 
          day_of_week: day, 
          start_slot: start, 
          end_slot: end 
        })
        .select()
        .single()
      if (err) setError(err.message)
      else if (data) setSchedules(prev => [...prev, data])
    }
    setSaving(false)
  }

  if (loading) return <p>جاري التحميل...</p>

  return (
    <div style={{ direction: 'rtl' }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, color: '#1e293b' }}>⏰ إدارة أوقات الدوام</h2>
        <p style={{ color: '#64748b', fontSize: 13 }}>حدد وقت بداية ونهاية الدوام لكل قسم في كل يوم.</p>
      </div>

      <div style={{ marginBottom: 15 }}>
        <label style={{ fontWeight: 'bold', fontSize: 14 }}>اختر القسم: </label>
        <select
          value={selectedClass || ''}
          onChange={e => setSelectedClass(Number(e.target.value))}
          style={{ padding: 8, fontSize: 14, borderRadius: 6, border: '1px solid #cbd5e1', marginRight: 10 }}
        >
          {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 6, marginBottom: 15 }}>{error}</div>}

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#1e293b', color: 'white' }}>
            <th style={{ padding: 10, textAlign: 'right' }}>اليوم</th>
            <th style={{ padding: 10, textAlign: 'right' }}>من الساعة</th>
            <th style={{ padding: 10, textAlign: 'right' }}>إلى الساعة</th>
            <th style={{ padding: 10, textAlign: 'right' }}>المدة</th>
            <th style={{ padding: 10, textAlign: 'right' }}>إجراء</th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map((dayName, dayIdx) => {
            const sched = selectedClass ? getSchedule(selectedClass, dayIdx) : null
            const start = sched?.start_slot || 1
            const end = sched?.end_slot || 36
            return (
              <tr key={dayIdx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: 10, fontWeight: 'bold' }}>{dayName}</td>
                <td style={{ padding: 10 }}>
                  <select
                    value={start}
                    onChange={e => handleSaveDay(dayIdx, Number(e.target.value), end)}
                    style={{ padding: 6, fontSize: 13, width: '100%' }}
                  >
                    {TIME_SLOTS.map(t => <option key={t.index} value={t.index}>{t.label}</option>)}
                  </select>
                </td>
                <td style={{ padding: 10 }}>
                  <select
                    value={end}
                    onChange={e => handleSaveDay(dayIdx, start, Number(e.target.value))}
                    style={{ padding: 6, fontSize: 13, width: '100%' }}
                  >
                    {END_SLOTS.filter(t => t.index >= start).map(t => <option key={t.index} value={t.index}>{t.label}</option>)}
                  </select>
                </td>
                <td style={{ padding: 10, color: '#64748b', fontSize: 13 }}>
                  {(end - start + 1) * 15} دقيقة
                </td>
                <td style={{ padding: 10, color: saving ? '#ef4444' : '#22c55e', fontWeight: 'bold' }}>
                  {saving ? 'جاري الحفظ...' : 'تم الحفظ ✅'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}