import { makeInitialData, type AppData } from './model'
export const STORAGE_KEY = 'dayflow.local.v1'
const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const str = (v: unknown) => typeof v === 'string'
const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const date = (v: unknown) => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string)
export function isAppData(v: unknown): v is AppData {
  if (!record(v) || v.version !== 1 || !record(v.settings)) return false
  return (
    str(v.settings.name) &&
    ['light', 'dark', 'system'].includes(String(v.settings.theme)) &&
    typeof v.settings.haptics === 'boolean' &&
    typeof v.demo === 'boolean' &&
    Array.isArray(v.tasks) &&
    v.tasks.every(
      (t) =>
        record(t) &&
        (t.taskVersion === undefined || t.taskVersion === 2) &&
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
    Array.isArray(v.sessions) &&
    v.sessions.every((s) => record(s) && str(s.id) && date(s.date) && finite(s.minutes)) &&
    (v.focus === null ||
      (record(v.focus) &&
        (v.focus.endsAt === null || finite(v.focus.endsAt)) &&
        finite(v.focus.remaining) &&
        finite(v.focus.total)))
  )
}
export function loadData(): { data: AppData; error: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { data: makeInitialData(), error: null }
    const parsed: unknown = JSON.parse(raw)
    if (!isAppData(parsed)) throw new Error('schema')
    return { data: parsed, error: null }
  } catch {
    return {
      data: makeInitialData(false),
      error:
        'No se pudieron leer los datos guardados. No los sobrescribiremos. Puedes descargar el archivo original desde Ajustes antes de restablecer.',
    }
  }
}
export function saveData(data: AppData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}
