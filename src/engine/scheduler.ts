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
const HOUR_SLOTS = SLOTS_PER_HOUR // 4 خانات = ساعة

// آخر خانة صباحية: الخانة 16 تنتهي 12:00 (الخانة 1 = 08:00)
const MORNING_LAST_SLOT = 16

// مستويات الصرامة في البحث: 0 صارم، 1 مرن، 2 أي وقت
const MAX_LEVEL = 2

// لا نقسّم حصة أقل من ساعتين
const MIN_SPLIT_SLOTS = 8

// كلمات تدل على أقسام أدبية (الرياضيات فيها ليست إلزامية صباحاً)
const LITERARY_HINTS = ['آداب', 'اداب', 'لغات', 'فلسفة']
const isLiteraryName = (name: string) => LITERARY_HINTS.some(h => name.includes(h))

// ============================================================
// أدوات صغيرة
// ============================================================
type Grid = boolean[][] // [day][slot] ، الخانات من 1 إلى SLOTS_PER_DAY

const newGrid = (): Grid =>
  Array.from({ length: DAYS_COUNT }, () => Array<boolean>(SLOTS_PER_DAY + 2).fill(false))

const zeros = (): number[] => Array<number>(DAYS_COUNT).fill(0)

// شبكة إشغال بالعدّ: تسمح بأكثر من قسم في نفس الخانة (حصص جماعية)
type Occ = { cnt: number[][]; own: string[][] }

const newOcc = (): Occ => ({
  cnt: Array.from({ length: DAYS_COUNT }, () => Array<number>(SLOTS_PER_DAY + 2).fill(0)),
  own: Array.from({ length: DAYS_COUNT }, () => Array<string>(SLOTS_PER_DAY + 2).fill('')),
})

// هل يمكن إضافة حصة؟ (السعة لم تمتلئ، والمشغولون بنفس "المالك": نفس المادة أو نفس الأستاذ)
function occCanTake(
  o: Occ, day: number, start: number, end: number, cap: number, owner: string
): boolean {
  for (let s = start; s <= end; s++) {
    const c = o.cnt[day][s]
    if (c >= cap) return false
    if (c > 0 && o.own[day][s] !== owner) return false
  }
  return true
}

// عدد الخانات الفارغة تماماً (التي ستُحسب ساعات جديدة)
function occNew(o: Occ, day: number, start: number, end: number): number {
  let n = 0
  for (let s = start; s <= end; s++) if (o.cnt[day][s] === 0) n++
  return n
}

// عدد الخانات المشغولة أصلاً (التي سنشارك فيها)
function occShared(o: Occ, day: number, start: number, end: number): number {
  let n = 0
  for (let s = start; s <= end; s++) if (o.cnt[day][s] > 0) n++
  return n
}

function occAdd(o: Occ, day: number, start: number, end: number, owner: string): number {
  let fresh = 0
  for (let s = start; s <= end; s++) {
    if (o.cnt[day][s] === 0) {
      fresh++
      o.own[day][s] = owner
    }
    o.cnt[day][s]++
  }
  return fresh
}

function occRemove(o: Occ, day: number, start: number, end: number): number {
  let freed = 0
  for (let s = start; s <= end; s++) {
    o.cnt[day][s]--
    if (o.cnt[day][s] <= 0) {
      o.cnt[day][s] = 0
      o.own[day][s] = ''
      freed++
    }
  }
  return freed
}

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

// عدد الأقسام التي يستطيع الأستاذ تدريسها في نفس الحصة (الافتراضي 1)
function parallelOf(t: Teacher | undefined): number {
  const v = (t as unknown as { max_parallel_classes?: number | null } | undefined)
    ?.max_parallel_classes
  return v && v > 1 ? Math.floor(v) : 1
}

// ============================================================
// السياق الثابت (لا يتغير بين المحاولات)
// ============================================================
type Ctx = {
  input: GenerationInput
  opts: ResolvedOptions
  classMap: Map<number, ClassRow>
  teacherMap: Map<string, Teacher>
  subjectMap: Map<number, Subject>
  roomById: Map<string, Room>
  assignByKey: Map<string, Assignment>
  classBlocked: Map<number, Grid>    // الفسح + أوقات عدم دوام القسم
  teacherBlocked: Map<string, Grid>  // عطل الأستاذ
  rooms: Record<RoomType, Room[]>
  teacherPressure: Map<string, number>
  literaryClasses: Set<number>       // الأقسام الأدبية (حسب الاسم)
}

function buildContext(
  input: GenerationInput,
  opts: ResolvedOptions,
  assignments: Assignment[]
): Ctx {
  const classMap = new Map(input.classes.map(c => [c.id, c] as const))
  const teacherMap = new Map(input.teachers.map(t => [t.id, t] as const))
  const subjectMap = new Map(input.subjects.map(s => [s.id, s] as const))
  const roomById = new Map(input.rooms.map(r => [r.id, r] as const))
  const assignByKey = new Map(assignments.map(a => [pairKey(a.class_id, a.subject_id), a] as const))

  const literaryClasses = new Set<number>()
  for (const c of input.classes) if (isLiteraryName(c.name ?? '')) literaryClasses.add(c.id)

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

    for (let s = 1; s < cs.start_slot; s++) {
      g[cs.day_of_week][s] = true
    }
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
    const par = parallelOf(teacherMap.get(tid))
    teacherPressure.set(tid, slots / par / Math.max(1, free))
  }

  return {
    input,
    opts,
    classMap,
    teacherMap,
    subjectMap,
    roomById,
    assignByKey,
    classBlocked,
    teacherBlocked,
    rooms,
    teacherPressure,
    literaryClasses,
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

// الرياضيات في المتوسط/الثانوي (غير الأدبي) يجب أن تكون صباحاً
function mustBeMorning(ctx: Ctx, a: Assignment): boolean {
  if (ctx.input.schoolType === 'primary') return false
  if (ctx.subjectMap.get(a.subject_id)?.code !== 'MATH') return false
  return !ctx.literaryClasses.has(a.class_id)
}

// الحدود الخاصة بمهمة (أستاذ + مادة + قسم)
type Limits = { maxDaily: number; maxWeekly: number; par: number; maxSubjDay: number }

function limitsOf(ctx: Ctx, a: Assignment): Limits {
  const teacher = ctx.teacherMap.get(a.teacher_id)
  const maxDaily =
    teacher?.max_hours_per_day != null
      ? Math.round(teacher.max_hours_per_day * SLOTS_PER_HOUR)
      : ctx.input.schoolType === 'primary'
        ? Infinity // معلم القسم في الابتدائي يدرّس يوماً كاملاً
        : 6 * SLOTS_PER_HOUR
  const maxWeekly = teacher?.max_hours_per_week
    ? Math.round(teacher.max_hours_per_week * SLOTS_PER_HOUR)
    : Infinity
  // سقف المادة اليومي: ساعتان، ويرتفع فقط إذا كان الحجم الأسبوعي لا يتسع لذلك (الابتدائي)
  const weeklySlots = sumDurations(a)
  const maxSubjDay = Math.max(
    2 * HOUR_SLOTS,
    Math.ceil(weeklySlots / DAYS_COUNT / HOUR_SLOTS) * HOUR_SLOTS
  )
  return { maxDaily, maxWeekly, par: parallelOf(teacher), maxSubjDay }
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
function splitDurations(weeklyMinutes: number): number[] {
  if (weeklyMinutes <= 0) return []
  const totalSlots = Math.ceil(weeklyMinutes / SLOT_DURATION_MIN)

  // الحجم يقبل القسمة على ساعتين: حصص مزدوجة (8 خانات)
  if (weeklyMinutes % 120 === 0) {
    return Array<number>(weeklyMinutes / 120).fill(8)
  }

  // الحجم يقبل القسمة على ساعة: حصص من ساعة
  if (weeklyMinutes % 60 === 0) {
    return Array<number>(weeklyMinutes / 60).fill(HOUR_SLOTS)
  }

  // وإلا: ساعات كاملة + باقٍ (بدون تقسيم إلى 45+45)
  const hours = Math.floor(totalSlots / HOUR_SLOTS)
  const rem = totalSlots % HOUR_SLOTS
  const out = Array<number>(hours).fill(HOUR_SLOTS)
  if (rem > 0) out.push(rem)
  return out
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

  // حساب مجموع الساعات لكل قسم لتحديد أولوية المواد تلقائياً
  const classTotalMinutes = new Map<number, number>()
  for (const tc of list) {
    classTotalMinutes.set(tc.class_id, (classTotalMinutes.get(tc.class_id) ?? 0) + tc.weekly_minutes)
  }

  const computeAutoPriority = (classId: number, weeklyMinutes: number): number => {
    const total = classTotalMinutes.get(classId) || 1
    const ratio = weeklyMinutes / total
    if (ratio >= 0.20) return 1
    if (ratio >= 0.12) return 2
    if (ratio >= 0.07) return 3
    return 4
  }

  const result: Assignment[] = []
  for (const tc of list) {
    const durations = splitDurations(tc.weekly_minutes)
    const req = subjectMap.get(tc.subject_id)?.required_room_type ?? null
    const autoPriority = computeAutoPriority(tc.class_id, tc.weekly_minutes)

    let finalDurations = durations
    const subjectCode = subjectMap.get(tc.subject_id)?.code
    const totalSlots = Math.ceil(tc.weekly_minutes / SLOT_DURATION_MIN)

    // الرياضيات (غير الأدبي، متوسط/ثانوي): صباحاً وحصص مزدوجة
    const isMathMorning =
      subjectCode === 'MATH' &&
      input.schoolType !== 'primary' &&
      !isLiteraryName(classMap.get(tc.class_id)?.name ?? '')

    // الإعلام الآلي: حصص من ساعة دون حذف أي جزء من الحجم
    if (subjectCode === 'INFO') {
      const n = Math.floor(totalSlots / HOUR_SLOTS)
      const rem = totalSlots % HOUR_SLOTS
      finalDurations = Array<number>(n).fill(HOUR_SLOTS)
      if (rem > 0) finalDurations.push(rem)
    }
    // المواد الأساسية + الرياضيات: حصص مزدوجة ما أمكن + الباقي حصة مفردة
    else if (subjectCode !== 'SPO' && (autoPriority <= 2 || isMathMorning) && totalSlots >= 8) {
      const numDoubles = Math.floor(totalSlots / 8)
      const remainder = totalSlots % 8
      finalDurations = Array<number>(numDoubles).fill(8)
      if (remainder > 0) finalDurations.push(remainder)
    }
    // التربية البدنية: حصص مزدوجة بدون تضخيم الحجم الساعي
    else if (subjectCode === 'SPO') {
      const numDoubles = Math.floor(totalSlots / 8)
      const remainder = totalSlots % 8
      finalDurations = Array<number>(numDoubles).fill(8)
      if (remainder > 0) finalDurations.push(remainder)
    }

    result.push({
      class_id: tc.class_id,
      subject_id: tc.subject_id,
      teacher_id: tc.teacher_id,
      sessions_needed: finalDurations.length,
      session_duration: Math.max(...finalDurations),
      is_lab: req === 'lab',
      durations: finalDurations,
      is_core: autoPriority <= 2 || isMathMorning,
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
  const morningDemand = new Map<string, number>()
  for (const a of assignments) {
    const d = sumDurations(a)
    classDemand.set(a.class_id, (classDemand.get(a.class_id) ?? 0) + d)
    teacherDemand.set(a.teacher_id, (teacherDemand.get(a.teacher_id) ?? 0) + d)
    if (mustBeMorning(ctx, a)) {
      morningDemand.set(a.teacher_id, (morningDemand.get(a.teacher_id) ?? 0) + d)
    }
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

  for (const [teacherId, demandRaw] of teacherDemand) {
    const t = ctx.teacherMap.get(teacherId)
    const par = parallelOf(t)
    // الحصص الجماعية: الأستاذ يدرّس عدة أقسام معاً فلا تتضاعف ساعاته
    const demand = Math.ceil(demandRaw / par)
    const blocked = teacherBlockedOf(ctx, teacherId)
    let free = 0
    for (let d = 0; d < DAYS_COUNT; d++) {
      for (let s = 1; s <= SLOTS_PER_DAY; s++) if (!blocked[d][s]) free++
    }
    if (t?.max_hours_per_week && demand > t.max_hours_per_week * SLOTS_PER_HOUR) {
      warnings.push(
        `${teacherLabel(t, teacherId)}: المطلوب ${hoursText(demand)}س يتجاوز سقفه الأسبوعي ${t.max_hours_per_week}س${par > 1 ? ' (حتى مع الحصص الجماعية)' : ''}.`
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

  // الرياضيات الصباحية: هل تكفي صباحيات الأستاذ؟
  for (const [teacherId, dem] of morningDemand) {
    const t = ctx.teacherMap.get(teacherId)
    const blocked = teacherBlockedOf(ctx, teacherId)
    let free = 0
    for (let d = 0; d < DAYS_COUNT; d++) {
      for (let s = 1; s <= MORNING_LAST_SLOT; s++) if (!blocked[d][s]) free++
    }
    if (dem > free) {
      warnings.push(
        `${teacherLabel(t, teacherId)}: حصص الرياضيات الصباحية المطلوبة ${hoursText(dem)}س أكبر من فترته الصباحية الممكنة ${hoursText(free)}س — لن تكفي الصباحيات لكل الأقسام، أسند بعض الأقسام لأستاذ رياضيات آخر.`
      )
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
  const classesPerTeacher = new Map<string, Set<number>>()
  for (const a of assignments) {
    ensure(classesPerTeacher, a.teacher_id, () => new Set<number>()).add(a.class_id)
  }

  const keyed = assignments.map(a => {
    let k =
      (classesPerTeacher.get(a.teacher_id)?.size ?? 1) * 60 +
      a.session_duration * 100 +
      (needsSpecialRoom(ctx, a) ? 500 : 0) +
      (mustBeMorning(ctx, a) ? 3000 : 0) + // الرياضيات تحجز الصباح قبل غيرها
      (ctx.teacherPressure.get(a.teacher_id) ?? 0) * 300 +
      a.sessions_needed * 10 +
      (boost.get(pairKey(a.class_id, a.subject_id)) ?? 0) * 1000
    if (rng) k += (rng() - 0.5) * 800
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
  teacherOcc: Map<string, Occ>         // إشغال الأستاذ (بالعدّ: حصص جماعية)
  roomOcc: Map<string, Occ>            // إشغال القاعات الخاصة
  csGrid: Map<string, Grid>            // أين توجد حصص (قسم+مادة)
  classDay: Map<number, number[]>      // عدد الخانات المشغولة لكل قسم يومياً
  teacherDay: Map<string, number[]>    // ساعات الأستاذ الفعلية يومياً (المتزامنة تُحسب مرة)
  teacherWeek: Map<string, number>
  csDay: Map<string, number[]>         // عدد حصص (قسم+مادة) في كل يوم
  csDaySlots: Map<string, number[]>    // عدد خانات (قسم+مادة) في كل يوم
  classHome: Map<number, string>       // القاعة العادية المفضلة للقسم
  csStarts: Map<string, { day: number; start: number }[]>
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
    teacherOcc: new Map(),
    roomOcc: new Map(),
    csGrid: new Map(),
    classDay: new Map(),
    teacherDay: new Map(),
    teacherWeek: new Map(),
    csDay: new Map(),
    csDaySlots: new Map(),
    classHome: new Map(),
    csStarts: new Map(),
    entries: [],
  }
}

// يحاول بثلاثة مستويات صرامة، ثم يقسّم الحصة الطويلة إن فشل كل شيء
function placeWithFallback(
  ctx: Ctx,
  st: State,
  a: Assignment,
  d: number,
  rng: (() => number) | null,
  acc: { penalty: number }
): { failed: number[]; reason: string } {
  let level = 0
  let found = findPlacement(ctx, st, a, d, rng, level)
  while (!found.ok && !found.hard && level < MAX_LEVEL) {
    level++
    found = findPlacement(ctx, st, a, d, rng, level)
  }

  if (found.ok) {
    acc.penalty += level * 200
    commit(ctx, st, a, d, found)
    return { failed: [], reason: '' }
  }

  // قسّم الحصة الطويلة إلى جزأين بأطوال ساعات كاملة (مثلاً 120 د ← 60 + 60)
  if (!found.hard && d >= MIN_SPLIT_SLOTS) {
    const first = Math.min(d - 1, Math.ceil(d / 2 / HOUR_SLOTS) * HOUR_SLOTS)
    const second = d - first
    acc.penalty += 300
    const r1 = placeWithFallback(ctx, st, a, first, rng, acc)
    const r2 = placeWithFallback(ctx, st, a, second, rng, acc)
    return { failed: [...r1.failed, ...r2.failed], reason: r1.reason || r2.reason }
  }

  return { failed: [d], reason: found.reason }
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
    const acc = { penalty: 0 }

    for (const d of durations) {
      const r = placeWithFallback(ctx, st, a, d, rng, acc)
      if (r.failed.length > 0) {
        failedDurations.push(...r.failed)
        reason = r.reason
      }
    }
    penalty += acc.penalty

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

  // مرحلة الإصلاح: الرياضيات إلى الصباح، ثم سدّ الفراغات وسط اليوم
  repairMorning(ctx, st)
  repairGaps(ctx, st)
  penalty += qualityPenalty(ctx, st)

  return { entries: st.entries, unplaced, unplacedCount, penalty }
}

// ------------------------------------------------------------
// اختيار القاعة
// ------------------------------------------------------------
function roomFree(
  st: State, room: Room, day: number, start: number, end: number, cap: number, owner: string
): boolean {
  return occCanTake(ensure(st.roomOcc, room.id, newOcc), day, start, end, cap, owner)
}

// في الابتدائي لا تُحجز القاعة العادية. القاعات الخاصة يمكن أن يتشاركها أقسام نفس الأستاذ (حصص جماعية)
function pickRoom(
  ctx: Ctx,
  st: State,
  a: Assignment,
  par: number,
  day: number,
  start: number,
  end: number
): { ok: boolean; room: Room | null } {
  const req = requiredRoomType(ctx, a)

  if (req !== null && ctx.rooms[req].length > 0) {
    for (const r of ctx.rooms[req]) {
      if (roomFree(st, r, day, start, end, par, a.teacher_id)) return { ok: true, room: r }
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
      if (roomFree(st, r, day, start, end, 1, a.teacher_id)) return { ok: true, room: r }
    }
    return { ok: false, room: null }
  }
  return { ok: true, room: null }
}

// ------------------------------------------------------------
// الفراغات: نعدّ الخانات الفارغة (غير المحجوبة) بين الحصة الجديدة
// وأقرب حصة موجودة على كل جانب. الفسحة لا تُعدّ فراغاً.
// ------------------------------------------------------------
function gapInfo(
  isOcc: (s: number) => boolean,
  blocked: Grid,
  day: number,
  start: number,
  end: number
): { leftFree: number; hasLeft: boolean; rightFree: number; hasRight: boolean } {
  let leftFree = 0
  let hasLeft = false
  for (let s = start - 1; s >= 1; s--) {
    if (isOcc(s)) {
      hasLeft = true
      break
    }
    if (!blocked[day][s]) leftFree++
  }
  let rightFree = 0
  let hasRight = false
  for (let s = end + 1; s <= SLOTS_PER_DAY; s++) {
    if (isOcc(s)) {
      hasRight = true
      break
    }
    if (!blocked[day][s]) rightFree++
  }
  return { leftFree, hasLeft, rightFree, hasRight }
}

// أول خانة متاحة في يوم القسم (بعد الفسح/ما قبل بداية الدوام)
function firstOpenSlot(blocked: Grid, day: number): number {
  for (let s = 1; s <= SLOTS_PER_DAY; s++) if (!blocked[day][s]) return s
  return 1
}

// ------------------------------------------------------------
// فحص القيود الصلبة لوضع حصة في (يوم، بداية) محدد
// ------------------------------------------------------------
type Try =
  | { ok: true; room: Room | null }
  | { ok: false; why: 'cls' | 'teacher' | 'cap' | 'subj' | 'room' }

function tryAt(
  ctx: Ctx,
  st: State,
  a: Assignment,
  d: number,
  day: number,
  start: number,
  lim: Limits
): Try {
  const end = start + d - 1
  if (start < 1 || end > SLOTS_PER_DAY) return { ok: false, why: 'cls' }

  const key = pairKey(a.class_id, a.subject_id)
  const csDaySlots = ensure(st.csDaySlots, key, zeros)
  if (csDaySlots[day] + d > lim.maxSubjDay) return { ok: false, why: 'subj' }

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const cb = classBlockedOf(ctx, a.class_id)
  for (let s = start; s <= end; s++) {
    if (classGrid[day][s] || cb[day][s]) return { ok: false, why: 'cls' }
  }

  const tb = teacherBlockedOf(ctx, a.teacher_id)
  for (let s = start; s <= end; s++) {
    if (tb[day][s]) return { ok: false, why: 'teacher' }
  }
  const tOcc = ensure(st.teacherOcc, a.teacher_id, newOcc)
  // نفس الأستاذ في نفس الوقت: مسموح فقط لنفس المادة وضمن عدد الأقسام المحدد له
  if (!occCanTake(tOcc, day, start, end, lim.par, String(a.subject_id))) {
    return { ok: false, why: 'teacher' }
  }

  const fresh = occNew(tOcc, day, start, end)
  const teacherDay = ensure(st.teacherDay, a.teacher_id, zeros)
  if (teacherDay[day] + fresh > lim.maxDaily) return { ok: false, why: 'cap' }
  if ((st.teacherWeek.get(a.teacher_id) ?? 0) + fresh > lim.maxWeekly) {
    return { ok: false, why: 'cap' }
  }

  const rp = pickRoom(ctx, st, a, lim.par, day, start, end)
  if (!rp.ok) return { ok: false, why: 'room' }
  return { ok: true, room: rp.room }
}

// ------------------------------------------------------------
// البحث عن أفضل (يوم، خانة، قاعة) لحصة واحدة
//  level 0: صارم  (بداية على الساعة، بلا فراغ وسط اليوم، الرياضيات صباحاً)
//  level 1: مرن   (بداية على نصف الساعة، الفراغ بعقوبة كبيرة)
//  level 2: أي وقت (آخر حل قبل أن نعلن الفشل)
// القيود الصلبة في كل المستويات: لا تعارض، السقوف، ساعتان كحد أقصى للمادة يومياً
// ------------------------------------------------------------
type Found =
  | { ok: true; day: number; start: number; score: number; room: Room | null }
  | { ok: false; reason: string; hard?: boolean }

function findPlacement(
  ctx: Ctx,
  st: State,
  a: Assignment,
  d: number,
  rng: (() => number) | null,
  level: number
): Found {
  const lim = limitsOf(ctx, a)

  const teacherWeek = st.teacherWeek.get(a.teacher_id) ?? 0
  if (lim.par === 1 && teacherWeek + d > lim.maxWeekly) {
    return {
      ok: false,
      hard: true,
      reason: `تجاوز السقف الأسبوعي للأستاذ (${hoursText(teacherWeek)}س موزَّعة + ${hoursText(d)}س > ${hoursText(lim.maxWeekly)}س).`,
    }
  }

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const tOcc = ensure(st.teacherOcc, a.teacher_id, newOcc)
  const classBlocked = classBlockedOf(ctx, a.class_id)
  const teacherBlocked = teacherBlockedOf(ctx, a.teacher_id)
  const classDay = ensure(st.classDay, a.class_id, zeros)
  const teacherDay = ensure(st.teacherDay, a.teacher_id, zeros)
  const key = pairKey(a.class_id, a.subject_id)
  const csGrid = ensure(st.csGrid, key, newGrid)
  const csDay = ensure(st.csDay, key, zeros)
  const csDaySlots = ensure(st.csDaySlots, key, zeros)
  const prevStarts = st.csStarts.get(key) ?? []
  const subjectCode = ctx.subjectMap.get(a.subject_id)?.code

  const morningOnly = mustBeMorning(ctx, a)
  const literaryMath =
    subjectCode === 'MATH' &&
    ctx.input.schoolType !== 'primary' &&
    ctx.literaryClasses.has(a.class_id)

  const rej = { cap: 0, teacher: 0, cls: 0, room: 0, subj: 0, rule: 0 }
  let best: { day: number; start: number; score: number; room: Room | null } | null = null

  for (let day = 0; day < DAYS_COUNT; day++) {
    if (lim.par === 1 && teacherDay[day] + d > lim.maxDaily) {
      rej.cap++
      continue
    }
    // قيد صلب: لا تزيد المادة عن سقفها اليومي (ساعتان)
    if (csDaySlots[day] + d > lim.maxSubjDay) {
      rej.subj++
      continue
    }

    const dayStart = firstOpenSlot(classBlocked, day)

    for (let start = 1; start <= SLOTS_PER_DAY - d + 1; start++) {
      const end = start + d - 1

      // القيود الصلبة: القسم، الأستاذ (تعارض/عطلة/حصص جماعية)، السقوف، القاعة
      const t = tryAt(ctx, st, a, d, day, start, lim)
      if (!t.ok) {
        rej[t.why]++
        continue
      }

      const ci = gapInfo(s => classGrid[day][s], classBlocked, day, start, end)

      // بداية الحصة: على الساعة (صارم) أو نصف الساعة (مرن) أو بعد حصة مباشرة
      if (level < 2) {
        const step = level === 0 ? HOUR_SLOTS : HOUR_SLOTS / 2
        const aligned = (start - 1) % step === 0 || start === dayStart
        const contiguous = ci.hasLeft && ci.leftFree === 0
        if (!aligned && !contiguous) {
          rej.rule++
          continue
        }
      }

      // المستوى الصارم: لا فراغ وسط اليوم + أول حصة من بداية الدوام + الرياضيات صباحاً
      if (level === 0) {
        if (ci.hasLeft && ci.leftFree > 0) {
          rej.rule++
          continue
        }
        if (ci.hasRight && ci.rightFree > 0) {
          rej.rule++
          continue
        }
        if (!ci.hasLeft && !ci.hasRight && ci.leftFree > 0) {
          rej.rule++
          continue
        }
        if (morningOnly && end > MORNING_LAST_SLOT) {
          rej.rule++
          continue
        }
      }

      // ---------------- التقييم (الأقل أفضل) ----------------
      let score = 0

      // أ) توزيع المادة على أيام مختلفة
      if (csDay[day] > 0) {
        const adjacent = csGrid[day][start - 1] || csGrid[day][end + 1]
        if (adjacent && ctx.opts.allowConsecutiveDouble && a.is_core) score += 120
        else score += 400
      }

      // ب) التنويع: عقوبة إذا بدأت نفس المادة في نفس الخانة في يوم آخر
      for (const p of prevStarts) {
        if (p.day !== day && p.start === start) score += 40
      }

      // ج) الفرنسية: تفضيل خفيف للمساء (بعد 12:45)
      if (subjectCode === 'FR' && start < 20) score += 100

      // د) الرياضيات: صباحاً بقوة (غير الأدبي)، والعقوبة تزيد كلما تأخرت
      if (morningOnly && end > MORNING_LAST_SLOT) score += 700 + (end - MORNING_LAST_SLOT) * 15
      if (literaryMath && end > MORNING_LAST_SLOT) score += 40

      // هـ) المواد الأساسية صباحاً، والخفيفة أقرب لنهاية اليوم
      if (a.is_core) score += start * 1.5
      else score += (SLOTS_PER_DAY - start) * 0.3

      // و) توازن الحمل بين الأيام
      score += classDay[day] * 4
      score += teacherDay[day] * 2

      // ز) الفراغات: القسم بعقوبة كبيرة، والأستاذ بعقوبة خفيفة
      score += ((ci.hasLeft ? ci.leftFree : 0) + (ci.hasRight ? ci.rightFree : 0)) * 25
      if (!ci.hasLeft && !ci.hasRight) score += ci.leftFree * 2
      const ti = gapInfo(s => tOcc.cnt[day][s] > 0, teacherBlocked, day, start, end)
      score += ((ti.hasLeft ? ti.leftFree : 0) + (ti.hasRight ? ti.rightFree : 0)) * 3

      // ح) الحصص الجماعية: نفضّل الانضمام لحصة قائمة بنفس الوقت تماماً، ونمنع التداخل الجزئي
      if (lim.par > 1) {
        const shared = occShared(tOcc, day, start, end)
        if (shared === d) score -= 250
        else if (shared > 0) score += 200
      }

      // ط) كسر التعادل عشوائياً
      if (rng) score += rng() * 6

      if (best === null || score < best.score) {
        best = { day, start, score, room: t.room }
      }
    }
  }

  if (best) return { ok: true, ...best }

  // لا يوجد مكان: نحدد السبب الأرجح مع أرقام تساعد على إصلاح البيانات
  const worst = Math.max(rej.cap, rej.teacher, rej.cls, rej.room, rej.subj)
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
    } else if (rej.subj === worst) {
      reason = `بلغت المادة سقفها اليومي (${hoursText(lim.maxSubjDay)}س/يوم) في كل الأيام.`
    } else {
      reason = `تجاوز السقف اليومي/الأسبوعي للأستاذ (${lim.maxDaily === Infinity ? '∞' : hoursText(lim.maxDaily)}س/يوم) في كل الأيام.`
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
  _ctx: Ctx,
  st: State,
  a: Assignment,
  d: number,
  p: { day: number; start: number; room: Room | null }
): ScheduledEntry {
  const end = p.start + d - 1
  const key = pairKey(a.class_id, a.subject_id)

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const csGrid = ensure(st.csGrid, key, newGrid)
  const tOcc = ensure(st.teacherOcc, a.teacher_id, newOcc)

  for (let s = p.start; s <= end; s++) {
    classGrid[p.day][s] = true
    csGrid[p.day][s] = true
  }
  // ساعات الأستاذ الفعلية: الحصص المتزامنة (جماعية) تُحسب مرة واحدة
  const fresh = occAdd(tOcc, p.day, p.start, end, String(a.subject_id))

  // احجز القاعة فقط لو كانت مخبر/رياضة (لأن العادية خاصة بكل قسم)
  if (p.room && p.room.room_type !== 'regular') {
    occAdd(ensure(st.roomOcc, p.room.id, newOcc), p.day, p.start, end, a.teacher_id)
  }

  // إذا كانت عادية نحفظها كقاعة القسم المفضلة فقط (دون حجزها)
  if (p.room && p.room.room_type === 'regular' && !st.classHome.has(a.class_id)) {
    st.classHome.set(a.class_id, p.room.id)
  }

  ensure(st.classDay, a.class_id, zeros)[p.day] += d
  ensure(st.teacherDay, a.teacher_id, zeros)[p.day] += fresh
  ensure(st.csDay, key, zeros)[p.day] += 1
  ensure(st.csDaySlots, key, zeros)[p.day] += d
  st.teacherWeek.set(a.teacher_id, (st.teacherWeek.get(a.teacher_id) ?? 0) + fresh)

  ensure(st.csStarts, key, () => [] as { day: number; start: number }[]).push({
    day: p.day,
    start: p.start,
  })

  const entry: ScheduledEntry = {
    class_id: a.class_id,
    subject_id: a.subject_id,
    teacher_id: a.teacher_id,
    day: p.day,
    start_slot: p.start,
    duration_slots: d,
    room: p.room?.name ?? null,
    room_id: p.room?.id ?? null,
    is_break: false,
  }
  st.entries.push(entry)
  return entry
}

// عكس commit (يُستعمل في مرحلة الإصلاح)
function uncommit(ctx: Ctx, st: State, a: Assignment, e: ScheduledEntry) {
  const d = e.duration_slots
  const end = e.start_slot + d - 1
  const key = pairKey(a.class_id, a.subject_id)

  const classGrid = ensure(st.classGrid, a.class_id, newGrid)
  const csGrid = ensure(st.csGrid, key, newGrid)
  for (let s = e.start_slot; s <= end; s++) {
    classGrid[e.day][s] = false
    csGrid[e.day][s] = false
  }

  const freed = occRemove(ensure(st.teacherOcc, a.teacher_id, newOcc), e.day, e.start_slot, end)

  const room = e.room_id ? ctx.roomById.get(e.room_id) : undefined
  if (room && room.room_type !== 'regular') {
    const ro = st.roomOcc.get(room.id)
    if (ro) occRemove(ro, e.day, e.start_slot, end)
  }

  ensure(st.classDay, a.class_id, zeros)[e.day] -= d
  ensure(st.teacherDay, a.teacher_id, zeros)[e.day] -= freed
  ensure(st.csDay, key, zeros)[e.day] -= 1
  ensure(st.csDaySlots, key, zeros)[e.day] -= d
  st.teacherWeek.set(a.teacher_id, (st.teacherWeek.get(a.teacher_id) ?? 0) - freed)

  const starts = st.csStarts.get(key)
  if (starts) {
    const i = starts.findIndex(x => x.day === e.day && x.start === e.start_slot)
    if (i >= 0) starts.splice(i, 1)
  }

  const idx = st.entries.indexOf(e)
  if (idx >= 0) st.entries.splice(idx, 1)
}

// إعادة حصة إلى مكانها الأصلي بعد محاولة نقل فاشلة
function recommit(ctx: Ctx, st: State, a: Assignment, e: ScheduledEntry): ScheduledEntry {
  const room = e.room_id ? ctx.roomById.get(e.room_id) ?? null : null
  return commit(ctx, st, a, e.duration_slots, { day: e.day, start: e.start_slot, room })
}

const assignOf = (ctx: Ctx, e: ScheduledEntry) =>
  ctx.assignByKey.get(pairKey(e.class_id, e.subject_id))

// ============================================================
// مرحلة الإصلاح
// ============================================================

// عدد الخانات الفارغة (غير المحجوبة) التي تقع قبل آخر حصة في اليوم، لقسم معيّن
function classHoles(ctx: Ctx, st: State, cid: number): number {
  const g = st.classGrid.get(cid)
  if (!g) return 0
  const b = classBlockedOf(ctx, cid)
  let total = 0
  for (let day = 0; day < DAYS_COUNT; day++) {
    let last = 0
    for (let s = SLOTS_PER_DAY; s >= 1; s--) {
      if (g[day][s]) {
        last = s
        break
      }
    }
    for (let s = 1; s <= last; s++) if (!g[day][s] && !b[day][s]) total++
  }
  return total
}

// هل تصلح هذه البداية؟ (على الساعة، أو بعد حصة/فسحة مباشرة)
function startOk(grid: Grid, blocked: Grid, day: number, start: number): boolean {
  return (start - 1) % HOUR_SLOTS === 0 || grid[day][start - 1] || blocked[day][start - 1]
}

// نقل حصص الرياضيات المسائية (لغير الأدبيين) إلى الصباح، مباشرة أو بالتبديل مع حصة صباحية أخرى
function repairMorning(ctx: Ctx, st: State) {
  const todo = st.entries.filter(e => {
    const a = assignOf(ctx, e)
    return !!a && mustBeMorning(ctx, a) && e.start_slot + e.duration_slots - 1 > MORNING_LAST_SLOT
  })

  for (const e of todo) {
    if (!st.entries.includes(e)) continue
    const a = assignOf(ctx, e)
    if (!a) continue
    const d = e.duration_slots
    const lim = limitsOf(ctx, a)

    uncommit(ctx, st, a, e)

    // 1) نقل مباشر إلى أفضل خانة صباحية
    const classGrid = ensure(st.classGrid, a.class_id, newGrid)
    const cb = classBlockedOf(ctx, a.class_id)
    let best: { day: number; start: number; room: Room | null; score: number } | null = null
    for (let day = 0; day < DAYS_COUNT; day++) {
      for (let start = 1; start + d - 1 <= MORNING_LAST_SLOT; start++) {
        const t = tryAt(ctx, st, a, d, day, start, lim)
        if (!t.ok) continue
        const gi = gapInfo(s => classGrid[day][s], cb, day, start, start + d - 1)
        const score =
          ((gi.hasLeft ? gi.leftFree : 0) + (gi.hasRight ? gi.rightFree : 0)) * 10 +
          (!gi.hasLeft && !gi.hasRight ? gi.leftFree : 0) +
          (ensure(st.csDay, pairKey(a.class_id, a.subject_id), zeros)[day] > 0 ? 50 : 0)
        if (best === null || score < best.score) best = { day, start, room: t.room, score }
      }
    }
    if (best) {
      commit(ctx, st, a, d, best)
      continue
    }

    // 2) تبديل مع حصة صباحية (غير رياضيات) من نفس القسم بنفس المدة
    let swapped = false
    for (const x of [...st.entries]) {
      if (x === e || x.class_id !== e.class_id || x.duration_slots !== d) continue
      if (x.start_slot + d - 1 > MORNING_LAST_SLOT) continue
      const ax = assignOf(ctx, x)
      if (!ax || mustBeMorning(ctx, ax)) continue
      const limX = limitsOf(ctx, ax)

      uncommit(ctx, st, ax, x)
      const t1 = tryAt(ctx, st, a, d, x.day, x.start_slot, lim)
      if (t1.ok) {
        const ne = commit(ctx, st, a, d, { day: x.day, start: x.start_slot, room: t1.room })
        const t2 = tryAt(ctx, st, ax, d, e.day, e.start_slot, limX)
        if (t2.ok) {
          commit(ctx, st, ax, d, { day: e.day, start: e.start_slot, room: t2.room })
          swapped = true
          break
        }
        uncommit(ctx, st, a, ne)
      }
      recommit(ctx, st, ax, x)
    }
    if (!swapped) recommit(ctx, st, a, e)
  }
}

// يحاول سدّ ثقب [hs..he] في يوم قسم: بسحب الحصة التي تليه، أو بنقل حصة أخرى إليه
function tryFillHole(
  ctx: Ctx, st: State, cid: number, day: number, hs: number, he: number
): boolean {
  const grid = ensure(st.classGrid, cid, newGrid)
  const blocked = classBlockedOf(ctx, cid)
  const L = he - hs + 1
  const before = classHoles(ctx, st, cid)

  // أ) سحب الحصة التي تلي الثقب مباشرة إلى بدايته (يُقبل ما دام الثقوب لم تزد، لأنها تتقدم للأمام)
  const next = st.entries.find(
    e => e.class_id === cid && e.day === day && e.start_slot === he + 1
  )
  if (next && startOk(grid, blocked, day, hs)) {
    const a = assignOf(ctx, next)
    if (a) {
      const lim = limitsOf(ctx, a)
      uncommit(ctx, st, a, next)
      const t = tryAt(ctx, st, a, next.duration_slots, day, hs, lim)
      if (t.ok) {
        const ne = commit(ctx, st, a, next.duration_slots, { day, start: hs, room: t.room })
        if (classHoles(ctx, st, cid) <= before) return true
        uncommit(ctx, st, a, ne)
      }
      recommit(ctx, st, a, next)
    }
  }

  // ب) نقل حصة أخرى من القسم (يُفضَّل آخر حصة في يومها حتى لا تنشأ ثقوب جديدة)
  const lastOfDay = (e: ScheduledEntry) =>
    !st.entries.some(o => o !== e && o.class_id === cid && o.day === e.day && o.start_slot > e.start_slot)
  const cands = st.entries
    .filter(e => e.class_id === cid && e.duration_slots <= L)
    .sort((x, y) => {
      const lx = lastOfDay(x) ? 0 : 1
      const ly = lastOfDay(y) ? 0 : 1
      if (lx !== ly) return lx - ly
      return y.duration_slots - x.duration_slots
    })

  for (const e of cands) {
    if (!st.entries.includes(e)) continue
    const a = assignOf(ctx, e)
    if (!a) continue
    const d = e.duration_slots
    const lim = limitsOf(ctx, a)
    const oldWasMorning = e.start_slot + d - 1 <= MORNING_LAST_SLOT

    uncommit(ctx, st, a, e)
    const positions = d === L ? [hs] : [hs, he - d + 1]
    let done = false
    for (const pos of positions) {
      if (!startOk(grid, blocked, day, pos)) continue
      // لا نُخرج الرياضيات من الصباح
      if (mustBeMorning(ctx, a) && oldWasMorning && pos + d - 1 > MORNING_LAST_SLOT) continue
      const t = tryAt(ctx, st, a, d, day, pos, lim)
      if (!t.ok) continue
      const ne = commit(ctx, st, a, d, { day, start: pos, room: t.room })
      if (classHoles(ctx, st, cid) < before) {
        done = true
        break
      }
      uncommit(ctx, st, a, ne)
    }
    if (done) return true
    recommit(ctx, st, a, e)
  }
  return false
}

// يبحث عن أول ثقب في يوم قسم ويحاول سدّه
function fixOneHole(ctx: Ctx, st: State, cid: number, day: number): boolean {
  const grid = st.classGrid.get(cid)
  if (!grid) return false
  const blocked = classBlockedOf(ctx, cid)

  let last = 0
  for (let s = SLOTS_PER_DAY; s >= 1; s--) {
    if (grid[day][s]) {
      last = s
      break
    }
  }
  if (last === 0) return false

  let s = 1
  while (s <= last) {
    if (!grid[day][s] && !blocked[day][s]) {
      let he = s
      while (he + 1 <= last && !grid[day][he + 1] && !blocked[day][he + 1]) he++
      if (tryFillHole(ctx, st, cid, day, s, he)) return true
      s = he + 1
    } else {
      s++
    }
  }
  return false
}

function repairGaps(ctx: Ctx, st: State) {
  const classIds = [...st.classGrid.keys()]
  for (let pass = 0; pass < 3; pass++) {
    let changed = false
    for (const cid of classIds) {
      for (let day = 0; day < DAYS_COUNT; day++) {
        let guard = 0
        while (guard++ < 12 && fixOneHole(ctx, st, cid, day)) changed = true
      }
    }
    if (!changed) break
  }
}

// عقوبة الجودة بعد الإصلاح: ثقوب القسم + الرياضيات المسائية
function qualityPenalty(ctx: Ctx, st: State): number {
  let p = 0
  for (const cid of st.classGrid.keys()) p += classHoles(ctx, st, cid) * 30
  for (const e of st.entries) {
    const a = assignOf(ctx, e)
    if (a && mustBeMorning(ctx, a) && e.start_slot + e.duration_slots - 1 > MORNING_LAST_SLOT) {
      p += 300
    }
  }
  return p
}