import { validWellness } from './wellness'
import { validGym } from './gym'
import { makeInitialData, type AppData } from './model'
import { calendarDate, occurrenceId, seriesIdPattern } from './recurrence'
export const STORAGE_KEY = 'dayflow.local.v1'
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const str = (v: unknown) => typeof v === 'string'
const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const date = (v: unknown) => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string)
function validSeries(s: unknown) {
  if (
    !record(s) ||
    s.version !== 1 ||
    !str(s.id) ||
    !seriesIdPattern.test(s.id) ||
    !str(s.status) ||
    !['active', 'paused', 'cancelled'].includes(s.status) ||
    !record(s.schedule) ||
    !record(s.template)
  )
    return false
  const { start, end, frequency, weekdays, monthDay } = s.schedule
  if (s.changedOn !== undefined && !calendarDate(s.changedOn)) return false
  if (!calendarDate(start) || (end !== undefined && (!calendarDate(end) || end < start)))
    return false
  if (frequency === 'weekly') {
    if (
      !Array.isArray(weekdays) ||
      !weekdays.length ||
      new Set(weekdays).size !== weekdays.length ||
      !weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
      return false
  } else if (frequency === 'monthly') {
    if (
      typeof monthDay !== 'number' ||
      !Number.isInteger(monthDay) ||
      monthDay < 1 ||
      monthDay > 31
    )
      return false
  } else if (frequency !== 'daily') return false
  const t = s.template
  return (
    Object.keys(t).every((k) =>
      ['title', 'minutes', 'category', 'priority', 'required', 'subtasks', 'notes'].includes(k),
    ) &&
    str(t.title) &&
    !!t.title.trim() &&
    t.title.length <= 140 &&
    typeof t.priority === 'boolean' &&
    typeof t.required === 'boolean' &&
    (t.minutes === undefined ||
      (typeof t.minutes === 'number' &&
        Number.isInteger(t.minutes) &&
        t.minutes >= 1 &&
        t.minutes <= 720)) &&
    (t.category === undefined ||
      (str(t.category) && ['Personal', 'Estudios', 'Trabajo', 'Bienestar'].includes(t.category))) &&
    (t.notes === undefined || (str(t.notes) && t.notes.length <= 2000)) &&
    (t.subtasks === undefined ||
      (Array.isArray(t.subtasks) &&
        t.subtasks.length <= 50 &&
        t.subtasks.every(
          (step) =>
            record(step) &&
            str(step.id) &&
            !!step.id &&
            step.id.length <= 160 &&
            str(step.title) &&
            !!step.title.trim() &&
            step.title.length <= 140 &&
            step.done === false,
        ) &&
        new Set(t.subtasks.map((step) => step.id)).size === t.subtasks.length))
  )
}
function validOmission(id: unknown) {
  if (!str(id)) return false
  const [, seriesId, day] = id.split(':')
  return seriesIdPattern.test(seriesId) && calendarDate(day) && id === occurrenceId(seriesId, day)
}
export function isAppData(v: unknown): v is AppData {
  if (!record(v) || v.version !== 1 || !record(v.settings)) return false
  return (
    str(v.settings.name) &&
    ['light', 'dark', 'system'].includes(String(v.settings.theme)) &&
    typeof v.settings.haptics === 'boolean' &&
    typeof v.demo === 'boolean' &&
    (v.series === undefined ||
      (Array.isArray(v.series) &&
        v.series.every(validSeries) &&
        new Set(v.series.map((s) => s.id)).size === v.series.length)) &&
    (v.omitted === undefined ||
      (Array.isArray(v.omitted) &&
        v.omitted.every(validOmission) &&
        new Set(v.omitted).size === v.omitted.length)) &&
    Array.isArray(v.tasks) &&
    v.tasks.every(
      (t) =>
        record(t) &&
        (t.planOrder === undefined ||
          (record(t.planOrder) &&
            t.planOrder.version === 1 &&
            Number.isSafeInteger(t.planOrder.rank) &&
            calendarDate(t.date))) &&
        (t.seriesId === undefined
          ? (t.taskVersion === undefined || t.taskVersion === 2) &&
            t.generated === undefined &&
            !validOmission(t.id)
          : t.taskVersion === 3 &&
            str(t.seriesId) &&
            seriesIdPattern.test(t.seriesId) &&
            calendarDate(t.date) &&
            t.id === occurrenceId(t.seriesId, t.date) &&
            (t.generated === undefined ||
              (t.generated === true &&
                t.completedAt === undefined &&
                t.actualMinutes === undefined &&
                (!Array.isArray(t.subtasks) || !t.subtasks.some((s) => s?.done))))) &&
        str(t.id) &&
        str(t.title) &&
        (t.date === undefined || date(t.date)) &&
        (t.originalDate === undefined || date(t.originalDate)) &&
        (t.dueDate === undefined || date(t.dueDate)) &&
        (t.minutes === undefined || finite(t.minutes)) &&
        (t.actualMinutes === undefined || finite(t.actualMinutes)) &&
        (t.category === undefined ||
          ['Personal', 'Estudios', 'Trabajo', 'Bienestar'].includes(String(t.category))) &&
        typeof t.required === 'boolean' &&
        typeof t.priority === 'boolean' &&
        (!t.priority || !!t.date) &&
        (t.notes === undefined || str(t.notes)) &&
        (t.subtasks === undefined ||
          (Array.isArray(t.subtasks) &&
            t.subtasks.every(
              (s) => record(s) && str(s.id) && str(s.title) && typeof s.done === 'boolean',
            ))) &&
        (t.completedAt === undefined || str(t.completedAt)) &&
        (t.demo === undefined || typeof t.demo === 'boolean'),
    ) &&
    Array.isArray(v.events) &&
    v.events.every(
      (e) =>
        record(e) &&
        str(e.id) &&
        str(e.title) &&
        date(e.date) &&
        str(e.time) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time as string) &&
        finite(e.duration),
    ) &&
    Array.isArray(v.workouts) &&
    v.workouts.every(date) &&
    new Set(v.workouts).size === v.workouts.length &&
    validWellness(v.wellness) &&
    validGym(v as unknown as AppData) &&
    Array.isArray(v.sessions) &&
    v.sessions.every((s) => record(s) && str(s.id) && date(s.date) && finite(s.minutes)) &&
    (v.focus === null ||
      (record(v.focus) &&
        (v.focus.endsAt === null || finite(v.focus.endsAt)) &&
        finite(v.focus.remaining) &&
        finite(v.focus.total)))
  )
}
export function loadData(): { data: AppData; error: string | null; raw?: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { data: makeInitialData(), error: null }
    const parsed: unknown = JSON.parse(raw)
    if (!isAppData(parsed)) throw new Error('schema')
    return { data: parsed, error: null, raw }
  } catch {
    return {
      data: makeInitialData(false),
      error:
        'No se pudieron leer los datos guardados. No los sobrescribiremos. Puedes descargar el archivo original desde Ajustes antes de restablecer.',
    }
  }
}
export function saveData(data: AppData, previous?: string) {
  const raw = JSON.stringify({
    ...data,
    wellness: undefined,
    weights: undefined,
    photos: undefined,
  })
  // Hidratar o editar IndexedDB privado no debe sobrescribir las tareas de otra pestaña.
  if (raw !== previous) localStorage.setItem(STORAGE_KEY, raw)
  return raw
}
