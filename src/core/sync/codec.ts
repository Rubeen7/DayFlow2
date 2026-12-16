import { makeInitialData, type AppData } from '../model'
import { isAppData } from '../storage'
import { keyOf, type Body, type Kind, type LocalAccount } from './types'
type Entry = { kind: Kind; id: string; body: Body; deleted?: true }
export function entries(data: AppData) {
  const result = new Map<string, Entry>()
  const add = (kind: Kind, id: string, body: Body) =>
    result.set(keyOf(kind, id), { kind, id, body: JSON.parse(JSON.stringify(body)) })
  add('profiles', 'self', { name: data.settings.name })
  add('preferences', 'self', { theme: data.settings.theme, haptics: data.settings.haptics })
  for (const { id, ...body } of data.series ?? []) add('series', id, body)
  // Una excepción puede eliminarse en Agenda antes de que exista una fila física.
  for (const id of data.omitted ?? []) {
    const [, seriesId, date] = id.split(':')
    result.set(keyOf('tasks', id), {
      kind: 'tasks',
      id,
      deleted: true,
      body: {
        taskVersion: 3,
        seriesId,
        date,
        title: 'Omitida',
        priority: false,
        required: false,
      },
    })
  }
  for (const kind of ['tasks', 'events', 'sessions'] as const)
    for (const item of data[kind]) {
      const { id, ...body } = item
      add(kind, id, body)
    }
  for (const date of data.workouts) add('workouts', date, { date })
  return result
}
export function project(state: LocalAccount): AppData {
  const data = makeInitialData(false)
  const records = new Map(
    Object.entries(state.rows).map(([k, r]) => [k, { id: r.id, body: r.body, deleted: r.deleted }]),
  )
  for (const op of state.outbox) {
    const key = keyOf(op.kind, op.recordId)
    const conflict = state.conflicts[key]
    // Mostrar el plan posible sin modificar la operación original antes de la elección.
    const full = conflict?.priorityFull && op.body.date === conflict.operation.body.date
    records.set(key, {
      id: op.recordId,
      body: full ? { ...op.body, priority: false } : op.body,
      deleted: op.deleted,
    })
  }
  for (const [key, r] of records) {
    const kind = key.slice(0, key.indexOf(':'))
    if (r.deleted) {
      if (
        kind === 'tasks' &&
        r.body.seriesId &&
        !records.get(keyOf('series', String(r.body.seriesId)))?.deleted
      )
        (data.omitted ??= []).push(r.id)
      continue
    }
    if (kind === 'series') {
      ;(data.series ??= []).push({ ...r.body, id: r.id } as NonNullable<AppData['series']>[number])
      continue
    }
    if (kind === 'profiles') data.settings.name = String(r.body.name)
    else if (kind === 'preferences') Object.assign(data.settings, r.body)
    else if (kind === 'workouts') data.workouts.push(String(r.body.date))
    else if (kind === 'tasks' || kind === 'events' || kind === 'sessions')
      (data[kind] as unknown[]).push({ ...r.body, id: r.id })
  }
  data.focus = state.focus
  if (!isAppData(data))
    throw new Error('Los registros recibidos no son compatibles. No se han sustituido tus datos.')
  return data
}
// jsonb no conserva el orden de las claves. El orden de arrays sí importa.
function canonical(value: unknown) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((key) => [key, v[key]]),
        )
      : v,
  )
}
export const same = (a: unknown, b: unknown) => canonical(a) === canonical(b)
