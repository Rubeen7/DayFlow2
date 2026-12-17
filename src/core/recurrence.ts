import { addDays, dayKey, type AppData, type Schedule, type Series, type Task } from './model'
import { comparePlan } from './planning'

export const weekLabels = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
export const occurrenceId = (id: string, date: string) => 'repeat:' + id + ':' + date
export const seriesIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
export function calendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false
  const d = new Date(value + 'T12:00:00Z')
  return Number.isFinite(d.getTime()) && d.getUTCDate() === Number(value.slice(-2))
}
export function weekday(date: string) {
  return (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7
}
export function scheduled(rule: Schedule, date: string) {
  if (date < rule.start || (rule.end && date > rule.end)) return false
  if (rule.frequency === 'daily') return true
  if (rule.frequency === 'weekly') return rule.weekdays.includes(weekday(date))
  const last = new Date(date + 'T12:00:00Z')
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  return Number(date.slice(-2)) === Math.min(rule.monthDay, last.getUTCDate())
}
export function nextDate(rule: Schedule, from: string) {
  let date = rule.start > from ? rule.start : from
  // Como máximo hay que mirar hasta el mes siguiente; nunca expandir una serie.
  for (let i = 0; i < 32 && date.length === 10 && (!rule.end || date <= rule.end); i++) {
    if (scheduled(rule, date)) return date
    date = addDays(date, 1)
  }
}
export function templateOf(t: Series['template']): Series['template'] {
  const { title, category, minutes, required, priority, notes, subtasks } = t
  return {
    title,
    category,
    minutes,
    required,
    priority,
    notes,
    subtasks: subtasks?.map(({ id, title }) => ({ id, title, done: false })),
  }
}
export function occurrence(series: Series, date: string, priority: boolean): Task {
  return {
    ...templateOf(series.template),
    taskVersion: 3,
    id: occurrenceId(series.id, date),
    seriesId: series.id,
    date,
    priority,
    generated: true,
  }
}
// Las excepciones adelantadas no vuelven al plan al llegar el día si se canceló
// la serie. Se conservan en el historial, igual que el progreso anterior al cambio.
export function inPlan(data: AppData, t: Task, today: string) {
  if (!t.seriesId || !t.date || t.date < today || t.completedAt) return true
  const series = data.series?.find((s) => s.id === t.seriesId)
  return (
    series?.changedOn === t.date ||
    (!!series && series.status === 'active' && scheduled(series.schedule, t.date))
  )
}
export function tasksOn(data: AppData, date: string, today = dayKey()) {
  const stored = data.tasks.filter((t) => t.date === date && inPlan(data, t, today))
  if (date < today || !data.series?.length) return stored.sort(comparePlan)
  const reserved = new Set([...stored.map((t) => t.id), ...(data.omitted ?? [])])
  // También cuentan las excepciones persistidas fuera del plan visible:
  // conservan su prioridad histórica y el servidor aplica el cupo por fecha.
  let available = 3 - data.tasks.filter((t) => t.date === date && t.priority).length
  for (const s of [...data.series].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (
      s.status !== 'active' ||
      !scheduled(s.schedule, date) ||
      reserved.has(occurrenceId(s.id, date))
    )
      continue
    const priority = s.template.priority && available > 0
    if (priority) available--
    stored.push(occurrence(s, date, priority))
  }
  return stored.sort(comparePlan)
}
// El cupo incluye excepciones guardadas de series pausadas y previsiones aún virtuales.
export function priorityLimitReached(data: AppData, date: string, exceptId?: string) {
  const reserved = new Set(data.tasks.filter((t) => t.date === date && t.priority).map((t) => t.id))
  for (const t of tasksOn(data, date)) if (t.priority) reserved.add(t.id)
  if (exceptId) reserved.delete(exceptId)
  return reserved.size >= 3
}
export function materializeToday(data: AppData, today = dayKey()): AppData {
  if (!data.series?.length) return data
  const existing = new Set(data.tasks.map((t) => t.id))
  const fresh = tasksOn(data, today, today).filter((t) => !existing.has(t.id))
  return fresh.length ? { ...data, tasks: [...data.tasks, ...fresh] } : data
}
export function isPending(data: AppData, t: Task, today: string) {
  return !t.completedAt && (!t.seriesId || (t.date === today && inPlan(data, t, today)))
}
export function persistTask(data: AppData, task: Task): AppData {
  const next = { ...task, taskVersion: task.seriesId ? (3 as const) : (2 as const) }
  delete next.generated
  if (
    next.priority &&
    data.tasks.filter((t) => t.id !== next.id && t.priority && t.date === next.date).length >= 3
  )
    next.priority = false
  return {
    ...data,
    tasks: data.tasks.some((t) => t.id === next.id)
      ? data.tasks.map((t) => (t.id === next.id ? next : t))
      : [...data.tasks, next],
  }
}
export function putSeries(data: AppData, series: Series, source?: Task, today = dayKey()): AppData {
  series = { ...series, changedOn: today }
  const list = data.series ?? []
  const next = {
    ...data,
    series: list.some((s) => s.id === series.id)
      ? list.map((s) => (s.id === series.id ? series : s))
      : [...list, series],
  }
  if (source && !source.completedAt) {
    const first = nextDate(series.schedule, today)
    if (!first) return data
    // Convertir una tarea no debe borrar sus avances ni duplicar la primera aparición.
    next.tasks = data.tasks.filter((t) => t.id !== source.id)
    const converted = {
      ...source,
      id: occurrenceId(series.id, first),
      date: first,
      seriesId: series.id,
    }
    if (source.date !== first) delete converted.planOrder
    if (source.date && source.date !== first)
      converted.originalDate = source.originalDate ?? source.date
    return materializeToday(persistTask(next, converted), today)
  }
  return materializeToday(next, today)
}
