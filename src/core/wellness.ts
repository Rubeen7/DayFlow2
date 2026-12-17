import type { AppData } from './model'
import { calendarDate } from './recurrence'

export type Period = 'morning' | 'night'
export type Answer = 'energy' | 'mood' | 'stress' | 'sadness'
export type CheckIn = { kind: Period; date: string; skipped?: true; reflection?: string } & Partial<
  Record<Answer, number>
>
export type Preferences = {
  kind: 'reminders'
  morning: string
  night: string
  morningOn: boolean
  nightOn: boolean
  bedtime?: string
}
type Content =
  | CheckIn
  | { kind: 'sleep'; date: string; hours: number }
  | {
      kind: 'concern'
      date: string
      text: string
      review?: string
      resolved: boolean
      taskId?: string
    }
  | { kind: 'journal'; date: string; text: string }
  | { kind: 'quote'; text: string; favorite: boolean; hidden?: true }
  | { kind: 'vision' | 'avoid'; text: string }
  | { kind: 'rotation'; daily: boolean; pinned?: string }
  | Preferences
export type Personal = Content & { id: string }
export type Entry<K extends Personal['kind']> = Personal & { kind: K }
export const energyLabels = ['Agotado', 'Cansado', 'Normal', 'Con energía', 'Con mucha energía']
export const moods = ['😞', '🙁', '😐', '🙂', '😊']
export const moodLabels = ['Muy bajo', 'Bajo', 'Neutro', 'Bueno', 'Muy bueno']
export const defaultTimes: Preferences = {
  kind: 'reminders',
  morning: '10:15',
  night: '23:00',
  morningOn: true,
  nightOn: true,
}
export const timeInMadrid = (now = new Date()) =>
  new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)
export function records<K extends Personal['kind']>(d: AppData, k: K) {
  return (d.wellness ?? []).filter((r): r is Entry<K> => r.kind === k)
}
export function lookup<K extends Personal['kind']>(d: AppData, k: K, date?: string) {
  return records(d, k).find((r) => r.id === (date ? k + ':' + date : k))
}
export function updatePersonal(d: AppData, ...changes: (Personal | string)[]): AppData {
  const items = new Map((d.wellness ?? []).map((r) => [r.id, r]))
  for (const row of changes) {
    if (typeof row === 'string') items.delete(row)
    else items.set(row.id, row)
  }
  return { ...d, wellness: [...items.values()] }
}
export function validWellness(list: unknown) {
  return (
    list === undefined ||
    (Array.isArray(list) &&
      list.every(validEntry) &&
      new Set(list.map((r) => r.id)).size === list.length)
  )
}
const clock = (s: unknown) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
const identifier = (s: unknown) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(s)
function validEntry(r: Personal) {
  if (!r || typeof r.id !== 'string' || typeof r.kind !== 'string') return false
  const only = (...keys: string[]) =>
    Object.keys(r).every((k) => ['id', 'kind', ...keys].includes(k))
  const text = (s: unknown, max = 10000) => typeof s === 'string' && s.length <= max
  if ('date' in r && !calendarDate(r.date)) return false
  const fixed = 'date' in r && r.id === r.kind + ':' + r.date
  const custom = r.id.startsWith(r.kind + ':') && identifier(r.id.slice(r.kind.length + 1))
  switch (r.kind) {
    case 'morning':
    case 'night': {
      if (!fixed) return false
      if (r.skipped !== undefined) return r.skipped === true && only('date', 'skipped')
      const metrics: Answer[] =
        r.kind === 'morning' ? ['energy'] : ['energy', 'mood', 'stress', 'sadness']
      return (
        only('date', ...metrics, ...(r.kind === 'night' ? ['reflection'] : [])) &&
        metrics.every((k) => r[k] === undefined || [1, 2, 3, 4, 5].includes(r[k])) &&
        (r.reflection === undefined || text(r.reflection))
      )
    }
    case 'sleep':
      return (
        fixed &&
        only('date', 'hours') &&
        typeof r.hours === 'number' &&
        r.hours >= 0 &&
        r.hours <= 24
      )
    case 'journal':
      return (
        custom && calendarDate(r.date) && only('date', 'text') && text(r.text) && !!r.text.trim()
      )
    case 'concern':
      return (
        custom &&
        calendarDate(r.date) &&
        only('date', 'text', 'resolved', 'review', 'taskId') &&
        text(r.text) &&
        !!r.text.trim() &&
        typeof r.resolved === 'boolean' &&
        (r.review === undefined || calendarDate(r.review)) &&
        (r.taskId === undefined || identifier(r.taskId))
      )
    case 'quote':
      return (
        custom &&
        only('text', 'favorite', 'hidden') &&
        text(r.text, 500) &&
        typeof r.favorite === 'boolean' &&
        (r.hidden === true || (r.hidden === undefined && !!r.text.trim()))
      )
    case 'vision':
    case 'avoid':
      return r.id === r.kind && only('text') && text(r.text)
    case 'rotation':
      return (
        r.id === r.kind &&
        only('daily', 'pinned') &&
        typeof r.daily === 'boolean' &&
        (r.pinned === undefined ||
          (typeof r.pinned === 'string' && /^quote:[a-zA-Z0-9_-]{1,100}$/.test(r.pinned)))
      )
    case 'reminders':
      return (
        r.id === r.kind &&
        only('morning', 'night', 'morningOn', 'nightOn', 'bedtime') &&
        clock(r.morning) &&
        clock(r.night) &&
        (r.bedtime === undefined || clock(r.bedtime)) &&
        typeof r.morningOn === 'boolean' &&
        typeof r.nightOn === 'boolean'
      )
    default:
      return false
  }
}
