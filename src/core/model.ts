import type { Personal } from './wellness'
export type Route = 'today' | 'tasks' | 'calendar' | 'gym' | 'more' | 'mind' | 'sleep'
export type Theme = 'light' | 'dark' | 'system'
export type Category = 'Personal' | 'Estudios' | 'Trabajo' | 'Bienestar'
export interface Subtask {
  id: string
  title: string
  done: boolean
}
export interface Task {
  /** Ausente en los registros de fase 2.5. Se actualiza al editar, nunca al leer. */
  taskVersion?: 2 | 3
  planOrder?: { version: 1; rank: number }
  seriesId?: string
  generated?: true
  id: string
  title: string
  date?: string
  originalDate?: string
  dueDate?: string
  minutes?: number
  actualMinutes?: number
  category?: Category
  required: boolean
  priority: boolean
  notes?: string
  subtasks?: Subtask[]
  completedAt?: string
  demo?: boolean
}
export type Schedule = { start: string; end?: string } & (
  | { frequency: 'daily' }
  | { frequency: 'weekly'; weekdays: number[] }
  | { frequency: 'monthly'; monthDay: number }
)
export interface Series {
  id: string
  version: 1
  status: 'active' | 'paused' | 'cancelled'
  changedOn?: string
  schedule: Schedule
  template: Pick<
    Task,
    'title' | 'category' | 'minutes' | 'required' | 'priority' | 'notes' | 'subtasks'
  >
}
export interface DayEvent {
  id: string
  title: string
  date: string
  time: string
  duration: number
  demo?: boolean
}
export interface Exercise {
  name: string
  sets: string
}
export interface Routine {
  title: string
  subtitle: string
  minutes: number
  exercises: Exercise[]
}
export interface RoutinePlan extends Routine {
  id: string
  weekday: number
  since: string
  rest?: boolean
  gymVersion?: 1
}
export interface FocusSession {
  id: string
  date: string
  minutes: number
  taskId?: string
}
export interface ActiveFocus {
  endsAt: number | null
  remaining: number
  total: number
  taskId?: string
}
export interface Measurement {
  id: string
  date: string
  kg: number
  gymVersion: 1
}
export type View = 'front' | 'side' | 'back'
export interface ProgressPhoto {
  id: string
  month: string
  view: View
  file: string
  gymVersion: 1
}
export interface AppData {
  wellness?: Personal[]
  version: 1
  tasks: Task[]
  series?: Series[]
  omitted?: string[]
  events: DayEvent[]
  workouts: string[]
  weights?: Measurement[]
  photos?: ProgressPhoto[]
  routines?: RoutinePlan[]
  workoutDetails?: { date: string; routine: Routine | null; gymVersion: 1 }[]
  sessions: FocusSession[]
  focus: ActiveFocus | null
  settings: { name: string; theme: Theme; haptics: boolean }
  demo: boolean
}
const madrid = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function planningDay(instant = new Date()) {
  return madrid.format(instant)
}
export function dayKey(date?: Date): string {
  if (!date) return planningDay()
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}
export function addDays(key: string, days: number) {
  const d = dateFromKey(key)
  d.setDate(d.getDate() + days)
  return dayKey(d)
}
export function formatDate(key: string, options: Intl.DateTimeFormatOptions) {
  return dateFromKey(key).toLocaleDateString('es-ES', options)
}
export function minutesLabel(minutes: number) {
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}
export function freedom(tasks: Task[], date: string) {
  let total = 0,
    done = 0,
    estimated = 0,
    minutes = 0,
    remaining = 0,
    missing = 0
  for (const task of tasks) {
    if (!task.required || task.date !== date) continue
    total++
    if (task.completedAt) done++
    if (task.minutes && task.minutes > 0) {
      estimated++
      minutes += task.minutes
      if (!task.completedAt) remaining += task.minutes
    } else if (!task.completedAt) missing++
  }
  // Cada grupo pesa según su tamaño. Solo dentro del estimado se pondera por minutos.
  const unestimated = total - estimated
  const byTime = minutes ? estimated * ((minutes - remaining) / minutes) : 0
  const byCount = unestimated - missing
  const percent =
    done === total
      ? 100
      : done === 0
        ? 0
        : Math.min(99, Math.max(1, Math.round((100 * (byTime + byCount)) / total)))
  return { total, done, percent, remaining, missing, minutes, unestimated }
}
export function reschedulableTasks(tasks: Task[], today = dayKey()) {
  return tasks.filter((t) => !t.seriesId && !t.completedAt && !!t.date && t.date < today)
}
export function originalPlan(task: Task | undefined, nextDate?: string) {
  const originalDate = task?.originalDate ?? (task?.date !== nextDate ? task?.date : undefined)
  return originalDate ? { originalDate } : {}
}
export function isDueOverdue(task: Task, today = dayKey()) {
  return !task.completedAt && !!task.dueDate && task.dueDate < today
}
export function subtaskStats(task: Task) {
  const list = task.subtasks ?? []
  const total = list.length
  const done = list.filter((s) => s.done).length
  return {
    total,
    done,
    pending: total - done,
    percent: total ? Math.round((done / total) * 100) : 0,
  }
}
export function earnedXp(data: AppData) {
  return (
    data.tasks.filter((t) => t.completedAt).length * 20 +
    data.workouts.length * 40 +
    data.sessions.length * 10
  )
}
export const routines: Record<number, Routine | null> = {
  0: null,
  1: {
    title: 'Tren superior',
    subtitle: 'Pecho, espalda y hombros',
    minutes: 50,
    exercises: [
      { name: 'Press de banca', sets: '3 × 10' },
      { name: 'Remo con mancuerna', sets: '3 × 12' },
      { name: 'Press de hombros', sets: '3 × 10' },
      { name: 'Jalón al pecho', sets: '3 × 12' },
    ],
  },
  2: {
    title: 'Tren inferior',
    subtitle: 'Piernas y core',
    minutes: 45,
    exercises: [
      { name: 'Sentadilla', sets: '3 × 10' },
      { name: 'Peso muerto rumano', sets: '3 × 10' },
      { name: 'Zancadas', sets: '3 × 12' },
      { name: 'Plancha', sets: '3 × 30 s' },
    ],
  },
  3: null,
  4: {
    title: 'Tren superior',
    subtitle: 'Espalda, pecho y brazos',
    minutes: 50,
    exercises: [
      { name: 'Remo con barra', sets: '3 × 10' },
      { name: 'Press inclinado', sets: '3 × 10' },
      { name: 'Curl de bíceps', sets: '3 × 12' },
      { name: 'Extensión de tríceps', sets: '3 × 12' },
    ],
  },
  5: {
    title: 'Tren inferior',
    subtitle: 'Piernas, glúteos y core',
    minutes: 45,
    exercises: [
      { name: 'Sentadilla goblet', sets: '3 × 12' },
      { name: 'Hip thrust', sets: '3 × 10' },
      { name: 'Prensa de piernas', sets: '3 × 12' },
      { name: 'Plancha lateral', sets: '3 × 30 s' },
    ],
  },
  6: null,
}
export function makeInitialData(demo = true): AppData {
  const today = dayKey()
  return {
    version: 1,
    demo,
    settings: { name: '', theme: 'system', haptics: true },
    workouts: [],
    sessions: [],
    focus: null,
    tasks: demo
      ? [
          {
            id: 'demo-1',
            title: 'Avanzar con el proyecto personal',
            minutes: 45,
            category: 'Personal',
            required: true,
            priority: true,
          },
          {
            id: 'demo-2',
            title: 'Repasar el próximo examen',
            minutes: 30,
            category: 'Estudios',
            required: true,
            priority: true,
          },
          {
            id: 'demo-3',
            title: 'Organizar los apuntes de la semana',
            minutes: 15,
            category: 'Estudios',
            required: true,
            priority: true,
            completedAt: new Date().toISOString(),
          },
          {
            id: 'demo-4',
            title: 'Responder los correos pendientes',
            minutes: 15,
            category: 'Trabajo',
            required: true,
            priority: false,
            completedAt: new Date().toISOString(),
          },
          {
            id: 'demo-5',
            title: 'Leer un capítulo, sin prisa',
            minutes: 20,
            category: 'Personal',
            required: false,
            priority: false,
          },
        ].map((t) => ({ ...t, date: today, demo: true }) as Task)
      : [],
    events: demo
      ? [
          {
            id: 'demo-event-1',
            title: 'Tiempo para aprender',
            date: today,
            time: '16:00',
            duration: 45,
            demo: true,
          },
          {
            id: 'demo-event-2',
            title: 'Un paseo y desconectar',
            date: today,
            time: '19:30',
            duration: 30,
            demo: true,
          },
        ]
      : [],
  }
}
