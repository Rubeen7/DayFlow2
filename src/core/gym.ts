import {
  addDays,
  dateFromKey,
  dayKey,
  routines,
  type AppData,
  type Routine,
  type RoutinePlan,
} from './model'
import { calendarDate } from './recurrence'

export const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export const week = [1, 2, 3, 4, 5, 6, 0]

function validRoutine(r: Routine) {
  return (
    !!r &&
    typeof r.title === 'string' &&
    !!r.title.trim() &&
    r.title.length <= 100 &&
    typeof r.subtitle === 'string' &&
    r.subtitle.length <= 200 &&
    Number.isInteger(r.minutes) &&
    r.minutes >= 0 &&
    r.minutes <= 1440 &&
    Array.isArray(r.exercises) &&
    r.exercises.length <= 60 &&
    r.exercises.every(
      (e) =>
        e &&
        typeof e.name === 'string' &&
        e.name.trim() &&
        e.name.length <= 140 &&
        typeof e.sets === 'string' &&
        e.sets.trim() &&
        e.sets.length <= 60,
    )
  )
}
export function validGym(data: AppData) {
  const plans = data.routines,
    details = data.workoutDetails
  return (
    (data.weights === undefined ||
      (Array.isArray(data.weights) &&
        data.weights.every(
          (m) =>
            m &&
            typeof m.id === 'string' &&
            m.id.length > 0 &&
            m.id.length <= 160 &&
            calendarDate(m.date) &&
            m.gymVersion === 1 &&
            typeof m.kg === 'number' &&
            m.kg > 0 &&
            m.kg <= 1000 &&
            Object.keys(m).length === 4,
        ) &&
        new Set(data.weights.map((m) => m.id)).size === data.weights.length)) &&
    (data.photos === undefined ||
      (Array.isArray(data.photos) &&
        data.photos.every(
          (p) =>
            p &&
            p.gymVersion === 1 &&
            calendarDate(p.month + '-01') &&
            ['front', 'side', 'back'].includes(p.view) &&
            p.id === p.month + ':' + p.view &&
            typeof p.file === 'string' &&
            /^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}\.jpg$/.test(p.file) &&
            Object.keys(p).length === 5,
        ) &&
        new Set(data.photos.map((p) => p.id)).size === data.photos.length &&
        new Set(data.photos.map((p) => p.file)).size === data.photos.length)) &&
    (plans === undefined ||
      (Array.isArray(plans) &&
        plans.every(
          (p) =>
            validRoutine(p) &&
            typeof p.id === 'string' &&
            p.id.length > 0 &&
            p.id.length <= 160 &&
            calendarDate(p.since) &&
            Number.isInteger(p.weekday) &&
            p.weekday >= 0 &&
            p.weekday <= 6 &&
            (p.gymVersion === undefined || p.gymVersion === 1) &&
            (p.rest === undefined || typeof p.rest === 'boolean'),
        ) &&
        new Set(plans.map((p) => p.id)).size === plans.length)) &&
    (details === undefined ||
      (Array.isArray(details) &&
        details.every(
          (w) =>
            w &&
            w.gymVersion === 1 &&
            calendarDate(w.date) &&
            data.workouts.includes(w.date) &&
            (w.routine === null || validRoutine(w.routine)),
        ) &&
        new Set(details.map((w) => w.date)).size === details.length))
  )
}
export function activePlan(data: AppData, weekday: number, date: string) {
  let active: RoutinePlan | undefined
  for (const p of data.routines ?? []) {
    if (p.weekday !== weekday || p.since > date) continue
    if (
      !active ||
      p.since > active.since ||
      (p.since === active.since && (p.gymVersion ?? 0) > (active.gymVersion ?? 0))
    )
      active = p
  }
  return active
}
export function planned(data: AppData, date: string): Routine | null {
  const day = dateFromKey(date).getDay()
  const plan = activePlan(data, day, date)
  if (!plan) return data.demo && !data.routines?.length ? routines[day] : null
  if (plan.rest) return null
  const { title, subtitle, minutes, exercises } = plan
  return { title, subtitle, minutes, exercises }
}
export function workoutOn(data: AppData, date: string) {
  const entry = data.workoutDetails?.find((w) => w.date === date)
  return entry ? entry.routine : planned(data, date)
}
export function changePlan(
  data: AppData,
  weekday: number,
  routine: Routine | null,
  today = dayKey(),
): AppData {
  // Una sesión registrada hoy conserva su previsión, incluso si después se desmarca.
  const since =
    data.workouts.includes(today) && dateFromKey(today).getDay() === weekday
      ? addDays(today, 1)
      : today
  const id = 'plan:' + weekday + ':' + since
  const next: RoutinePlan = {
    ...(routine ?? { title: 'Descanso', subtitle: '', minutes: 0, exercises: [], rest: true }),
    id,
    weekday,
    since,
    gymVersion: 1,
  }
  return { ...data, routines: [...(data.routines ?? []).filter((p) => p.id !== id), next] }
}
export function recordWorkout(data: AppData, date: string): AppData {
  if (date > dayKey()) return data
  const remove = data.workouts.includes(date)
  const workoutDetails = (data.workoutDetails ?? []).filter((w) => w.date !== date)
  if (!remove) workoutDetails.push({ date, gymVersion: 1, routine: planned(data, date) })
  return {
    ...data,
    workouts: remove ? data.workouts.filter((d) => d !== date) : [...data.workouts, date],
    workoutDetails,
  }
}

export function trainingStats(data: AppData, month: string, today = dayKey()) {
  const dates = data.workouts.filter((d) => d <= today).sort()
  const done = new Set(dates)
  const first = month + '-01'
  const start =
    data.routines?.map((p) => p.since).sort()[0] ?? (data.demo ? (dates[0] ?? today) : undefined)
  let streak = 0,
    best = 0,
    expected = 0,
    kept = 0
  // Hasta la primera sesión no hay racha que romper. No reconstruir faltas antes del plan.
  const begin = dates[0] && dates[0] < first ? dates[0] : first
  const actualStart = start && start < begin ? begin : start
  if (actualStart)
    for (let date = actualStart; date <= today; date = addDays(date, 1)) {
      if (!workoutOn(data, date)) continue
      if (date.startsWith(month)) {
        expected++
        if (done.has(date)) kept++
      }
      if (done.has(date)) {
        streak++
        best = Math.max(best, streak)
      } else if (date < today) streak = 0
    }
  const monthly = dates.filter((d) => d.startsWith(month))
  return {
    start,
    streak,
    best,
    monthly,
    expected,
    kept,
    consistency: expected ? Math.round((100 * kept) / expected) : null,
  }
}
