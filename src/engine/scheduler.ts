import type {
  GenerationInput,
  GenerationOptions,
  GenerationResult,
  ScheduledEntry,
  Assignment,
  UnplacedAssignment,
  ClassRow,
  Teacher,
  Subject,
  Room,
  RoomType,
  TeacherClass,
  SubjectHour,
} from './types'
import { DAYS_COUNT, SLOTS_PER_DAY, SLOT_DURATION_MIN } from './types'

// ============================================================
// الخيارات الافتراضية
// ============================================================
type ResolvedOptions = Required<GenerationOptions>

const DEFAULT_OPTIONS: ResolvedOptions = {
  timeBudgetMs: 4000,
  maxAttempts: 40,
  polishAttempts: 4,
  seed: 12345,
  autoAssignMissing: true,
  coreThresholdMinutes: 180,
  allowConsecutiveDouble: true,
  assignRegularRooms: true,
}

const SLOTS_PER_HOUR = 60 / SLOT_DURATION_MIN

// ============================================================
// أدوات صغيرة
// ============================================================
type Grid = boolean[][] // [day][slot] ، الخانات من 1 إلى SLOTS_PER_DAY

const newGrid = (): Grid =>
  Array.from({ length: DAYS_COUNT }, () => Array<boolean>(SLOTS_PER_DAY + 2).fill(false))

const zeros = (): number[] => Array<number>(DAYS_COUNT).fill(0)

function ensure<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  let v = map.get(key)
  if (v === undefined) {
    v = make()
    map.set(key, v)
  }
  return v
}

// مولّد عشوائي قابل للتكرار (mulberry32)
function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pairKey = (classId: number, subjectId: number) => `${classId}|${subjectId}`
const hoursText = (slots: number) => (slots / SLOTS_PER_HOUR).toFixed(1)
const teacherLabel = (t: Teacher | undefined, id: string) =>
  t ? `${t.first_name} ${t.last_name}`.trim() : id

// ============================================================
// السياق الثابت (لا يتغير بين المحاولات)
// ============================================================
type Ctx = {
  input: GenerationInput
  opts: ResolvedOptions
  classMap: Map<number, ClassRow>
  teacherMap: Map<string, Teacher>
  subjectMap: Map<number, Subject>
  classBlocked: Map<number, Grid>    // الفسح + أوقات عدم دوام القسم
  teacherBlocked: Map<string, Grid>  // عطل الأستاذ
  rooms: Record<RoomType, Room[]>
  teacherPressure: Map<string, number>
}

function buildContext(
  input: GenerationInput,
  opts: ResolvedOptions,
  assignments: Assignment[]
): Ctx {
  const classMap = new Map(input.classes.map(c => [c.id, c] as const))
  const teacherMap = new Map(input.teachers.map(t => [t.id, t] as const))
  const subjectMap = new Map(input.subjects.map(s => [s.id, s] as const))

  const classBlocked = new Map<number, Grid>()
  for (const b of input.breaks) {
    if (b.day < 0 || b.day >= DAYS_COUNT) continue
    const g = ensure(classBlocked, b.class_id, newGrid)
    const from = Math.max(1, b.start_slot)
    const to = Math.min(SLOTS_PER_DAY, b.end_slot)
    for (let s = from; s <= to; s++) g[b.day][s] = true
  }

  const teacherBlocked = new Map<string, Grid>()
  for (const u of input.teacherUnavailability) {
    if (u.day < 0 || u.day >= DAYS_COUNT) continue
    const g = ensure(teacherBlocked, u.teacher_id, newGrid)
    const from = Math.max(1, u.start_slot)
    const to = Math.min(SLOTS_PER_DAY, u.end_slot)
    for (let s = from; s <= to; s++) g[u.day][s] = true
  }

    // حجب الأوقات التي لا يداوم فيها القسم (من class_schedules)
  for (const cs of input.classSchedules || []) {
    if (cs.day_of_week < 0 || cs.day_of_week >= DAYS_COUNT) continue
    const g = ensure(classBlocked, cs.class_id, newGrid)
    
    // حجب الفترة من بداية اليوم (1) إلى ما قبل بداية الدوام
    for (let s = 1; s < cs.start_slot; s++) {
      g[cs.day_of_week][s] = true
    }
    
    // حجب الفترة من بعد نهاية الدوام إلى نهاية اليوم
    for (let s = cs.end_slot + 1; s <= SLOTS_PER_DAY; s++) {
      g[cs.day_of_week][s] = true
    }
  }
  const rooms: Record<RoomType, Room[]> = { regular: [], lab: [], gym: [] }
  for (const r of input.rooms) {
    const type: RoomType = r.room_type === 'lab' || r.room_type === 'gym' ? r.room_type : 'regular'
    rooms[type].push(r)
  }

  // ضغط الأستاذ = المطلوب منه ÷ الأوقات المتاحة له (الأشد ضغطاً يُوزَّع أولاً)
  const demand = new Map<string, number>()
  for (const a of assignments) {
    demand.set(a.teacher_id, (demand.get(a.teacher_id) ?? 0) + sumDurations(a))
  }
  const teacherPressure = new Map<string, number>()
  for (const [tid, slots] of demand) {
    const g = teacherBlocked.get(tid)
    let free = DAYS_COUNT * SLOTS_PER_DAY
    if (g) {
      free = 0
      for (let d = 0; d < DAYS_COUNT; d++) {
        for (let s = 1; s <= SLOTS_PER_DAY; s++) if (!g[d][s]) free++
      }
    }
    teacherPressure.set(tid, slots / Math.max(1, free))
  }

  return {
    input,
    opts,
    classMap,
    teacherMap,
    subjectMap,
    classBlocked,
    teacherBlocked,
    rooms,
    teacherPressure,
  }
}

const emptyGrid: Grid = newGrid()
const classBlockedOf = (ctx: Ctx, classId: number): Grid => ctx.classBlocked.get(classId) ?? emptyGrid
const teacherBlockedOf = (ctx: Ctx, teacherId: string): Grid =>
  ctx.teacherBlocked.get(teacherId) ?? emptyGrid

function sumDurations(a: Assignment): number {
  if (a.durations && a.durations.length > 0) return a.durations.reduce((x, y) => x + y, 0)
  return a.sessions_needed * a.session_duration
}

function requiredRoomType(ctx: Ctx, a: Assignment): 'lab' | 'gym' | null {
  const req = ctx.subjectMap.get(a.subject_id)?.required_room_type ?? null
  return req === 'lab' || req === 'gym' ? req : null
}

// المادة تحتاج فعلاً إلى قاعة خاصة موجودة في المدرسة
function needsSpecialRoom(ctx: Ctx, a: Assignment): boolean {
  const req = requiredRoomType(ctx, a)
  return req !== null && ctx.rooms[req].length > 0
}

// ============================================================
// الدالة الرئيسية
// ============================================================
export function generateTimetable(input: GenerationInput): GenerationResult {
  const startTime = performance.now()
  const opts: ResolvedOptions = { ...DEFAULT_OPTIONS, ...(input.options ?? {}) }

  const warnings: string[] = [...(input.loadWarnings ?? [])]
  const autoAssigned: GenerationResult['autoAssigned'] = []

  // 1. بناء المهام (مع الإسناد التلقائي للمواد الناقصة)
  const assignments = buildAssignments(input, opts, warnings, autoAssigned)

  // 2. السياق الثابت + فحص جدوى البيانات قبل البدء
  const ctx = buildContext(input, opts, assignments)
  diagnose(ctx, assignments, warnings)

  // 3. بحث متعدد المحاولات: نحتفظ بأفضل حل
  const rng = makeRng(opts.seed)
  const boost = new Map<string, number>()
  let best: AttemptResult | null = null
  let attempts = 0
  let completeAt = -1

  while (attempts < opts.maxAttempts) {
    const first = attempts === 0
    const ordered = orderAssignments(ctx, assignments, boost, first ? null : rng)
    const res = runAttempt(ctx, ordered, first ? null : rng)
    attempts++

    if (best === null || isBetter(res, best)) best = res
    if (best.unplacedCount === 0 && completeAt < 0) completeAt = attempts

    // المهام الفاشلة تُقدَّم في المحاولة التالية
    for (const u of res.unplaced) {
      const k = pairKey(u.class_id, u.subject_id)
      boost.set(k, (boost.get(k) ?? 0) + 1)
    }

    if (completeAt > 0 && attempts >= completeAt + opts.polishAttempts) break
    if (performance.now() - startTime > opts.timeBudgetMs) break
  }

  const final: AttemptResult = best ?? { entries: [], unplaced: [], unplacedCount: 0, penalty: 0 }
  const endTime = performance.now()

    // بناء خريطة ترتيب الأقسام (حسب order_index للمستوى)
  const classOrders: { [id: number]: number } = {}
  for (const c of input.classes) {
    const level = input.levels?.find(l => l.id === c.level_id)
    classOrders[c.id] = level?.order_index ?? 999
  }

  const classNames: { [id: number]: string } = {}
  for (const c of input.classes) classNames[c.id] = c.name

  const subjectNames: { [id: number]: string } = {}
  for (const s of input.subjects) subjectNames[s.id] = s.name

    const teacherNames: { [id: string]: string } = {}
  for (const t of input.teachers) {
    teacherNames[t.id] = `${t.first_name} ${t.last_name}`.trim()
  }
  return {
    entries: final.entries,
    unplaced: final.unplaced,
    stats: {
      total_assignments: assignments.length,
      placed: final.entries.length,
      unplaced: final.unplacedCount,
      duration_ms: Math.round(endTime - startTime),
      attempts,
    },
    classNames,
    classOrders,
    subjectNames,
    teacherNames,
    warnings,
    autoAssigned,
  }
}

// ============================================================
// بناء المهام
//  - أستاذ واحد لكل (قسم، مادة)
//  - الحجم الأسبوعي يُقسَّم على حصص بحيث يكون المجموع دقيقاً
//  - المواد التي بلا أستاذ تُسند تلقائياً إلى أقل المختصين حملاً
// ============================================================
function splitDurations(weeklyMinutes: number, sessionMinutes: number): number[] {
  if (weeklyMinutes <= 0) return []
  const slot = SLOT_DURATION_MIN // 15

  // إذا كان الحجم يقبل القسمة تماماً (مثلاً 120 د ÷ 60 د)، نعطي حصصاً متساوية
  if (weeklyMinutes % sessionMinutes === 0) {
    return Array(weeklyMinutes / sessionMinutes).fill(sessionMinutes / slot)
  }

  // وإلا نوزع بالتساوي (مثلاً 90 د ستكون 45 + 45 وليس 60 + 30)
  const n = Math.round(weeklyMinutes / sessionMinutes) || 1
  const totalSlots = Math.ceil(weeklyMinutes / slot)
  const base = Math.floor(totalSlots / n)
  const extra = totalSlots % n
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0))
}

function buildAssignments(
  input: GenerationInput,
  opts: ResolvedOptions,
  warnings: string[],
  autoAssigned: GenerationResult['autoAssigned']
): Assignment[] {
  const classMap = new Map(input.classes.map(c => [c.id, c] as const))
  const subjectMap = new Map(input.subjects.map(s => [s.id, s] as const))
  const teacherMap = new Map(input.teachers.map(t => [t.id, t] as const))

  const hourMap = new Map<string, SubjectHour>()
  for (const sh of input.subjectHours) hourMap.set(pairKey(sh.class_id, sh.subject_id), sh)

  const qualified = new Set(input.teacherSubjects.map(ts => `${ts.teacher_id}|${ts.subject_id}`))

  const className = (id: number) => classMap.get(id)?.name ?? `قسم ${id}`
  const subjectName = (id: number) => subjectMap.get(id)?.name ?? `مادة ${id}`

  const list: TeacherClass[] = []
  const seen = new Set<string>()
  const teacherMinutes = new Map<string, number>()

  // الحجم الأسبوعي المعتمد: subject_hours أولاً، وإلا teacher_classes
  const weeklyOf = (tc: TeacherClass) => {
    const fromHours = hourMap.get(pairKey(tc.class_id, tc.subject_id))?.weekly_minutes
    if (fromHours && tc.weekly_minutes > 0 && fromHours !== tc.weekly_minutes) {
      warnings.push(
        `تعارض في الحجم الساعي: ${subjectName(tc.subject_id)} في ${className(tc.class_id)} — teacher_classes = ${tc.weekly_minutes} د مقابل subject_hours = ${fromHours} د (اعتُمد subject_hours).`
      )
    }
    return fromHours ?? (tc.weekly_minutes > 0 ? tc.weekly_minutes : 0)
  }

  for (const tc of input.teacherClasses) {
    const key = pairKey(tc.class_id, tc.subject_id)
    if (seen.has(key)) {
      warnings.push(
        `تكرار: ${subjectName(tc.subject_id)} في ${className(tc.class_id)} مُسندة لأكثر من أستاذ — تم تجاهل الإسناد الزائد.`
      )
      continue
    }
    const weekly = weeklyOf(tc)
    if (weekly <= 0) continue
    seen.add(key)

    if (input.teacherSubjects.length > 0 && !qualified.has(`${tc.teacher_id}|${tc.subject_id}`)) {
      warnings.push(
        `${teacherLabel(teacherMap.get(tc.teacher_id), tc.teacher_id)} غير مسجَّل كمختص بمادة ${subjectName(tc.subject_id)}.`
      )
    }
    list.push({ ...tc, weekly_minutes: weekly })
    teacherMinutes.set(tc.teacher_id, (teacherMinutes.get(tc.teacher_id) ?? 0) + weekly)
  }

  // مواد لها حجم ساعي لكن بلا أستاذ
  for (const sh of input.subjectHours) {
    const key = pairKey(sh.class_id, sh.subject_id)
    if (seen.has(key)) continue

    if (!opts.autoAssignMissing) {
      warnings.push(`لا يوجد أستاذ مُسند: ${subjectName(sh.subject_id)} في ${className(sh.class_id)}.`)
      continue
    }

    // معلم القسم (الابتدائي): من يدرّس أصلاً مواد أخرى لهذا القسم له الأولوية
    const classTeacherIds = new Set(
      list.filter(x => x.class_id === sh.class_id).map(x => x.teacher_id)
    )
    const pool = input.teachers.filter(
      t =>
        qualified.has(`${t.id}|${sh.subject_id}`) ||
        (input.schoolType === 'primary' && classTeacherIds.has(t.id))
    )
    const fitsCap = (t: Teacher) => {
      const cap = t.max_hours_per_week ? t.max_hours_per_week * 60 : Infinity
      return (teacherMinutes.get(t.id) ?? 0) + sh.weekly_minutes <= cap
    }
    const candidates = pool.filter(fitsCap).sort((a, b) => {
      const ca = classTeacherIds.has(a.id) ? 0 : 1
      const cb = classTeacherIds.has(b.id) ? 0 : 1
      if (ca !== cb) return ca - cb
      const d = (teacherMinutes.get(a.id) ?? 0) - (teacherMinutes.get(b.id) ?? 0)
      return d !== 0 ? d : a.id.localeCompare(b.id)
    })

    const pick = candidates[0]
    if (!pick) {
      const blocked = pool.filter(t => !fitsCap(t))
      const why =
        pool.length === 0
          ? 'لا يوجد أستاذ مسجَّل كمختص بهذه المادة في teacher_subjects.'
          : `المختصون (${blocked.map(t => teacherLabel(t, t.id)).join('، ')}) بلغوا سقفهم الأسبوعي.`
      warnings.push(
        `لا يوجد أستاذ متاح لمادة ${subjectName(sh.subject_id)} في ${className(sh.class_id)}: ${why}`
      )
      continue
    }

    seen.add(key)
    list.push({
      teacher_id: pick.id,
      class_id: sh.class_id,
      subject_id: sh.subject_id,
      weekly_minutes: sh.weekly_minutes,
    })
    teacherMinutes.set(pick.id, (teacherMinutes.get(pick.id) ?? 0) + sh.weekly_minutes)
    autoAssigned.push({ class_id: sh.class_id, subject_id: sh.subject_id, teacher_id: pick.id })
  }

  const result: Assignment[] = []
  for (const tc of list) {
    const sh = hourMap.get(pairKey(tc.class_id, tc.subject_id))
    const sessionMinutes = sh?.session_minutes || 60
    const durations = splitDurations(tc.weekly_minutes, sessionMinutes)
    const req = subjectMap.get(tc.subject_id)?.required_room_type ?? null

    result.push({
      class_id: tc.class_id,
      subject_id: tc.subject_id,
      teacher_id: tc.teacher_id,
      sessions_needed: durations.length,
      session_duration: Math.max(...durations),
      is_lab: req === 'lab',
      durations,
      is_core: tc.weekly_minutes >= opts.coreThresholdMinutes,
    })
  }
  return result
}

// ============================================================
// فحص الجدوى: يكشف مبكراً أن المطلوب أكبر من المتاح
// ============================================================
function diagnose(ctx: Ctx, assignments: Assignment[], warnings: string[]) {
  const classDemand = new Map<number, number>()
  const teacherDemand = new Map<string, number>()
  for (const a of assignments) {
    const d = sumDurations(a)
    classDemand.set(a.class_id, (classDemand.get(a.class_id) ?? 0) + d)
    teacherDemand.set(a.teacher_id, (teacherDemand.get(a.teacher_id) ?? 0) + d)
  }

  for (const [classId, demand] of classDemand) {
    const blocked = classBlockedOf(ctx, classId)
    let free = 0
    for (let d = 0; d < DAYS_COUNT; d++) {
      for (let s = 1; s <= SLOTS_PER_DAY; s++) if (!blocked[d][s]) free++
    }
    if (demand > free) {
      warnings.push(
        `القسم ${ctx.classMap.get(classId)?.name ?? classId}: المطلوب ${hoursText(demand)}س أكبر من الوقت المتاح ${hoursText(free)}س (راجع الفسح/الحجم الساعي).`
      )
    }
  }

  for (const [teacherId, demand] of teacherDemand) {
    const t = ctx.teacherMap.get(teacherId)
    const blocked = teacherBlockedOf(ctx, teacherId)
    let free = 0
    for (let d = 0; d < DAYS_COUNT; d++) {
      for (let s = 1; s <= SLOTS_PER_DAY; s++) if (!blocked[d][s]) free++
    }
    if (t?.max_hours_per_week && demand > t.max_hours_per_week * SLOTS_PER_HOUR) {
      warnings.push(
        `${teacherLabel(t, teacherId)}: المطلوب ${hoursText(demand)}س يتجاوز سقفه الأسبوعي ${t.max_hours_per_week}س.`
      )
    }
    if (demand > free) {
      warnings.push(
        `${teacherLabel(t, teacherId)}: المطلوب ${hoursText(demand)}س أكبر من أوقات توفره ${hoursText(free)}س.`
      )
    }
    if (t?.max_hours_per_day != null) {
      const dailySlots = Math.round(t.max_hours_per_day * SLOTS_PER_HOUR)
      if (demand > dailySlots * DAYS_COUNT) {
        warnings.push(
          `${teacherLabel(t, teacherId)}: المطلوب ${hoursText(demand)}س أكبر من سقفه اليومي ${t.max_hours_per_day}س × ${DAYS_COUNT} أيام = ${hoursText(dailySlots * DAYS_COUNT)}س (ارفع max_hours_per_day).`
        )
      }
    }
  }

  // قاعات خاصة غير كافية (مجرد تنبيه، التوزيع بالتناوب يعالجها قدر الإمكان)
  for (const type of ['lab', 'gym'] as const) {
    const rooms = ctx.rooms[type]
    if (rooms.length === 0) continue
    let demand = 0
    for (const a of assignments) if (requiredRoomType(ctx, a) === type) demand += sumDurations(a)
    const capacity = rooms.length * DAYS_COUNT * SLOTS_PER_DAY
    if (demand > capacity) {
      warnings.push(`القاعات من نوع ${type === 'lab' ? 'مخبر' : 'رياضة'} لا تكفي حتى نظرياً.`)
    }
  }
}

// ============================================================
// ترتيب المهام: الأصعب أولاً
// ============================================================
function orderAssignments(
  ctx: Ctx,
  assignments: Assignment[],
  boost: Map<string, number>,
  rng: (() => number) | null
): Assignment[] {
  // الأساتذة الذين يدرّسون أقساماً كثيرة (التربية البدنية، اللغات...) يُوزَّعون أولاً،
  // ثم يملأ معلم القسم (العربية) الفراغات المتبقية في جدول قسمه
  const classesPerTeacher = new Map<string, Set<number>>()
  for (const a of assignments) {
    ensure(classesPerTeacher, a.teacher_id, () => new Set<number>()).add(a.class_id)
  }

  const keyed = assignments.map(a => {
    let k =
      (classesPerTeacher.get(a.teacher_id)?.size ?? 1) * 60 +
      a.session_duration * 100 +
      (needsSpecialRoom(ctx, a) ? 500 : 0) +
      (ctx.teacherPressure.get(a.teacher_id) ?? 0) * 300 +
      a.sessions_needed * 10 +
      (boost.get(pairKey(a.class_id, a.subject_id)) ?? 0) * 1000
    if (rng) k += (rng() - 0.5) * 250
    return { a, k }
  })

  keyed.sort((x, y) => {
    if (y.k !== x.k) return y.k - x.k
    if (x.a.class_id !== y.a.class_id) return x.a.class_id - y.a.class_id
    return x.a.subject_id - y.a.subject_id
  })
  return keyed.map(x => x.a)
}

// ============================================================
// محاولة توزيع واحدة
// ============================================================
type State = {
  classGrid: Map<number, Grid>
  teacherGrid: Map<string, Grid>
  roomGrid: Map<string, Grid>
  csGrid: Map<string, Grid>            // أين توجد حصص (قسم+مادة)
  classDay: Map<number, number[]>      // عدد الخانات المشغولة لكل قسم يومياً
  teacherDay: Map<string, number[]>
  teacherWeek: Map<string, number>
  csDay: Map<string, number[]>         // عدد حصص (قسم+مادة) في كل يوم
  classHome: Map<number, string>       // القاعة العادية المفضلة للقسم
  entries: ScheduledEntry[]
}

type AttemptResult = {
  entries: ScheduledEntry[]
  unplaced: UnplacedAssignment[]
  unplacedCount: number
  penalty: number
}

function isBetter(a: AttemptResult, b: AttemptResult): boolean {
  if (a.unplacedCount !== b.unplacedCount) return a.unplacedCount < b.unplacedCount
  return a.penalty < b.penalty
}

function newState(): State {
  return {
    classGrid: new Map(),
    teacherGrid: new Map(),
    roomGrid: new Map(),
    csGrid: new Map(),
    classDay: new Map(),
    teacherDay: new Map(),
    teacherWeek: new Map(),
    csDay: new Map(),
    classHome: new Map(),
    entries: [],
  }
}

function runAttempt(
  ctx: Ctx,
  ordered: Assignment[],
  rng: (() => number) | null
): AttemptResult {
  const st = newState()
  const unplaced: UnplacedAssignment[] = []
  let unplacedCount = 0
  let penalty = 0

  for (const a of ordered) {
    const durations = (a.durations && a.durations.length > 0
      ? [...a.durations]
      : Array<number>(a.sessions_needed).fill(a.session_duration)
    ).sort((x, y) => y - x)

    const failedDurations: number[] = []
    let reason = ''

    for (const d of durations) {
      const found = findPlacement(ctx, st, a, d, rng)
      if (found.ok) {
        penalty += found.score
        commit(st, a, d, found)
      } else {
        failedDurations.push(d)
        reason = found.reason
      }
    }

    if (failedDurations.length > 0) {
      unplacedCount += failedDurations.length
      unplaced.push({
        ...a,
        sessions_needed: failedDurations.length,
        session_duration: Math.max(...failedDurations),
        durations: failedDurations,
        reason,
      })
    }
  }

  return { entries: st.entries, unplaced, unplacedCount, penalty }
}

// ------------------------------------------------------------
// اختيار القاعة
// ------------------------------------------------------------
function roomFree(st: State, room: Room, day: number, start: number, end: number): boolean {
  const g = ensure(st.roomGrid, room.id, newGrid)
  for (let s = start; s <= end; s++) if (g[day][s]) return false
  return true
}

// 1. صحح القاعات: في الابتدائي لا تحجز القاعة العادية
function pickRoom(
  ctx: Ctx,
  st: State,
  a: Assignment,
  day: number,
  start: number,
  end: number
): { ok: boolean; room: Room | null } {
  const req = requiredRoomType(ctx, a)
  
  if (req !== null && ctx.rooms[req].length > 0) {
    // مخبر / قاعة رياضة - مورد مشترك فعلا
    for (const r of ctx.rooms[req]) {
      if (roomFree(st, r, day, start, end)) return { ok: true, room: r }
    }
    return { ok: false, room: null }
  }
  
  // مادة عادية في الابتدائي -> كل قسم في قاعته، لا حجز
  if (ctx.input.schoolType === 'primary') return { ok: true, room: null }

  // متوسط / ثانوي -> قاعات عادية مشتركة
  if (ctx.opts.assignRegularRooms && ctx.rooms.regular.length > 0) {
    const homeId = st.classHome.get(a.class_id)
    const ordered = [...ctx.rooms.regular].sort((x, y) => {
      const hx = x.id === homeId ? 0 : 1
      const hy = y.id === homeId ? 0 : 1
      return hx - hy
    })
    for (const r of ordered) {
      if (roomFree(st, r, day, start, end)) return { ok: true, room: r }
    }
    return { ok: false, room: null }
  }
  return { ok: true, room: null }
}

// ------------------------------------------------------------
// الفراغات (الثقوب) بين الحصص: نعاقبها لنحصل على جدول متراص
// ------------------------------------------------------------
function gapPenalty(
  occupied: Grid,
  blocked: Grid,
  day: number,
  start: number,
  end: number
): number {
  let left = 0
  let s = start - 1
  while (s >= 1 && !occupied[day][s] && !blocked[day][s]) {
    left++
    s--
  }
  const leftHitSession = s >= 1 && occupied[day][s]

  let right = 0
  let e = end + 1
  while (e <= SLOTS_PER_DAY && !occupied[day][e] && !blocked[day][e]) {
    right++
    e++
  }
  const rightHitSession = e <= SLOTS_PER_DAY && occupied[day][e]

  let pen = 0
  if (leftHitSession) pen += left
  else if (s < 1) pen += left * 0.5 // بداية اليوم: نفضّل البدء مبكراً
  if (rightHitSession) pen += right
  return pen
}

// ------------------------------------------------------------
// البحث عن أفضل (يوم، خانة، قاعة) لحصة واحدة
// ------------------------------------------------------------
type Found =
  | { ok: true; day: number; start: number; score: number; room: Room | null }
  | { ok: false; reason: string }

function findPlacement(
  ctx: Ctx,
  st: State,
  a: Assignment,
  d: number,
  rng: (() => number) | null
): Found {
  const teacher = ctx.teacherMap.get(a.teacher_id)
  const maxDailySlots =
    teacher?.max_hours_per_day != null
      ? Math.round(teacher.max_hours_per_day * SLOTS_PER_HOUR)
      : ctx.input.schoolType === 'primary'
        ? Infinity // معلم القسم في الابتدائي يدرّس يوماً كاملاً
        : 6 * SLOTS_PER_HOUR
  const maxWeeklySlots = teacher?.max_hours_per_week
    ? Math.round(teacher.max_hours_per_week * SLOTS_PER_HOUR)
    : Infinity

  const teacherWeek = st.teacherWeek.get(a.teacher_id) ?? 0
  if (teacherWeek + d > maxWeeklySlots) {
    return {
      ok: false,
      reason: `تجاوز السقف الأسبوعي للأستاذ (${hoursText(teacherWeek)}س موزَّعة + ${hoursText(d)}س > ${hoursText(maxWeeklySlots)}س).`,
    }
  }

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const teacherGrid = ensure(st.teacherGrid, a.teacher_id, newGrid)
  const classBlocked = classBlockedOf(ctx, a.class_id)
  const teacherBlocked = teacherBlockedOf(ctx, a.teacher_id)
  const classDay = ensure(st.classDay, a.class_id, zeros)
  const teacherDay = ensure(st.teacherDay, a.teacher_id, zeros)
  const key = pairKey(a.class_id, a.subject_id)
  const csGrid = ensure(st.csGrid, key, newGrid)
  const csDay = ensure(st.csDay, key, zeros)

  const rej = { cap: 0, teacher: 0, cls: 0, room: 0 }
  let best: { day: number; start: number; score: number; room: Room | null } | null = null

  for (let day = 0; day < DAYS_COUNT; day++) {
    if (teacherDay[day] + d > maxDailySlots) {
      rej.cap++
      continue
    }

    for (let start = 1; start <= SLOTS_PER_DAY - d + 1; start++) {
      const end = start + d - 1

      // 1) القسم (حصص أخرى + فسح + أوقات عدم الدوام)
      let ok = true
      for (let s = start; s <= end; s++) {
        if (classGrid[day][s] || classBlocked[day][s]) {
          ok = false
          break
        }
      }
      if (!ok) {
        rej.cls++
        continue
      }

      // 2) الأستاذ (تعارض + عطلة)
      for (let s = start; s <= end; s++) {
        if (teacherGrid[day][s] || teacherBlocked[day][s]) {
          ok = false
          break
        }
      }
      if (!ok) {
        rej.teacher++
        continue
      }

      // 3) القاعة
      const roomPick = pickRoom(ctx, st, a, day, start, end)
      if (!roomPick.ok) {
        rej.room++
        continue
      }

      // ---------------- التقييم (الأقل أفضل) ----------------
      let score = 0

      // أ) توزيع المادة على أيام الأسبوع
      if (csDay[day] > 0) {
        const adjacent = csGrid[day][start - 1] || csGrid[day][end + 1]
        if (adjacent && ctx.opts.allowConsecutiveDouble && a.is_core) score += 120
        else score += 400
      }

      // ب) توازن حمل القسم والأستاذ بين الأيام
      score += classDay[day] * 4
      score += teacherDay[day] * 2

      // ج) تقليل الثقوب عند القسم والأستاذ
      score += gapPenalty(classGrid, classBlocked, day, start, end) * 6
      score += gapPenalty(teacherGrid, teacherBlocked, day, start, end) * 3

      // د) المواد الأساسية صباحاً، والخفيفة أقرب لنهاية اليوم
      if (a.is_core) score += start * 1.5
      else score += (SLOTS_PER_DAY - start) * 0.3

      // هـ) كسر التعادل عشوائياً في المحاولات اللاحقة لتنويع الحلول
      if (rng) score += rng() * 3

      if (best === null || score < best.score) {
        best = { day, start, score, room: roomPick.room }
      }
    }
  }

  if (best) return { ok: true, ...best }

  // لا يوجد مكان: نحدد السبب الأرجح مع أرقام تساعد على إصلاح البيانات
  const worst = Math.max(rej.cap, rej.teacher, rej.cls, rej.room)
  let reason = 'لا توجد خانة متاحة.'
  if (worst > 0) {
    if (rej.room === worst) {
      reason = 'لا توجد قاعة (مخبر/رياضة/قاعة) فارغة في الأوقات المناسبة.'
    } else if (rej.teacher === worst) {
      reason = 'الأستاذ مشغول أو في عطلة في الأوقات المتاحة للقسم.'
    } else if (rej.cls === worst) {
      const fs = freeStats(classGrid, classBlocked)
      reason =
        `لا توجد فترة متصلة بطول ${d * SLOT_DURATION_MIN} د في جدول القسم ` +
        `(أكبر فترة فارغة ${fs.maxRun * SLOT_DURATION_MIN} د، مجموع الفراغ ${fs.total * SLOT_DURATION_MIN} د).`
    } else {
      reason = `تجاوز السقف اليومي للأستاذ (${maxDailySlots === Infinity ? '∞' : hoursText(maxDailySlots)}س/يوم) في كل الأيام.`
    }
  }
  return { ok: false, reason }
}

// أكبر فترة فارغة متصلة ومجموع الفراغ في جدول قسم
function freeStats(occupied: Grid, blocked: Grid): { total: number; maxRun: number } {
  let total = 0
  let maxRun = 0
  for (let day = 0; day < DAYS_COUNT; day++) {
    let run = 0
    for (let s = 1; s <= SLOTS_PER_DAY; s++) {
      if (!occupied[day][s] && !blocked[day][s]) {
        total++
        run++
        if (run > maxRun) maxRun = run
      } else {
        run = 0
      }
    }
  }
  return { total, maxRun }
}

// ------------------------------------------------------------
// تثبيت الحصة وتحديث الشبكات
// ------------------------------------------------------------
function commit(
  st: State,
  a: Assignment,
  d: number,
  p: { day: number; start: number; room: Room | null }
) {
  const end = p.start + d - 1
  const key = pairKey(a.class_id, a.subject_id)

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const teacherGrid = ensure(st.teacherGrid, a.teacher_id, newGrid)
  const csGrid = ensure(st.csGrid, key, newGrid)

  for (let s = p.start; s <= end; s++) {
    classGrid[p.day][s] = true
    teacherGrid[p.day][s] = true
    csGrid[p.day][s] = true
  }

  // احجز القاعة فقط لو كانت مخبر/رياضة (لأن العادية في الابتدائي خاصة بكل قسم)
  if (p.room && p.room.room_type !== 'regular') {
    const rg = ensure(st.roomGrid, p.room.id, newGrid)
    for (let s = p.start; s <= end; s++) rg[p.day][s] = true
  }

  // إذا كانت عادية نحفظها كقاعة القسم المفضلة فقط (دون حجزها)
  if (p.room && p.room.room_type === 'regular' && !st.classHome.has(a.class_id)) {
    st.classHome.set(a.class_id, p.room.id)
  }

  ensure(st.classDay, a.class_id, zeros)[p.day] += d
  ensure(st.teacherDay, a.teacher_id, zeros)[p.day] += d
  ensure(st.csDay, key, zeros)[p.day] += 1
  st.teacherWeek.set(a.teacher_id, (st.teacherWeek.get(a.teacher_id) ?? 0) + d)

  st.entries.push({
    class_id: a.class_id,
    subject_id: a.subject_id,
    teacher_id: a.teacher_id,
    day: p.day,
    start_slot: p.start,
    duration_slots: d,
    room: p.room?.name ?? null,
    room_id: p.room?.id ?? null,
    is_break: false,
  })
}
