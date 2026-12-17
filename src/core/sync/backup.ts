import type { AppData } from '../model'
import { isAppData } from '../storage'
import { saveOriginal } from './local'
import { same } from './codec'
import { calendarDate } from '../recurrence'
export async function digest(text: string) {
  if (!crypto.subtle) throw new Error('Las copias verificadas necesitan HTTPS o localhost.')
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')
}
export function validateImport(data: unknown): asserts data is AppData {
  if (!isAppData(data)) throw new Error('La copia no tiene un formato DayFlow compatible.')
  const validDate = calendarDate
  for (const list of [data.events, data.sessions]) {
    if (new Set(list.map((r) => r.id)).size !== list.length)
      throw new Error('La copia contiene identificadores duplicados.')
    for (const r of list)
      if (!r.id || r.id.length > 160 || !validDate(r.date))
        throw new Error('La copia contiene registros inválidos.')
  }
  if (new Set(data.tasks.map((t) => t.id)).size !== data.tasks.length)
    throw new Error('La copia contiene identificadores duplicados.')
  const counts = new Map<string, number>()
  const series = new Set(data.series?.map((s) => s.id))
  const omitted = new Set(data.omitted)
  for (const id of omitted)
    if (!series.has(id.split(':')[1])) throw new Error('Omisión sin serie en la copia.')
  for (const t of data.tasks) {
    if (omitted.has(t.id) || (t.seriesId && !series.has(t.seriesId)))
      throw new Error('Aparición duplicada, eliminada o sin serie en la copia.')
    if (
      !t.id ||
      t.id.length > 160 ||
      !t.title.trim() ||
      t.title.length > 140 ||
      (t.date !== undefined && !validDate(t.date)) ||
      (t.originalDate !== undefined && !validDate(t.originalDate)) ||
      (t.dueDate !== undefined && !validDate(t.dueDate)) ||
      (t.minutes !== undefined &&
        (t.minutes < 1 || t.minutes > 720 || !Number.isInteger(t.minutes))) ||
      (t.actualMinutes !== undefined &&
        (t.actualMinutes < 0 || t.actualMinutes > 1440 || !Number.isInteger(t.actualMinutes))) ||
      (t.notes !== undefined && t.notes.length > 2000) ||
      (t.completedAt && !Number.isFinite(Date.parse(t.completedAt)))
    )
      throw new Error('Tarea inválida en la copia.')
    if (t.subtasks !== undefined) {
      if (t.subtasks.length > 50 || new Set(t.subtasks.map((s) => s.id)).size !== t.subtasks.length)
        throw new Error('Subtareas inválidas en la copia.')
      for (const s of t.subtasks)
        if (!s.id || s.id.length > 160 || !s.title.trim() || s.title.length > 140)
          throw new Error('Subtarea inválida en la copia.')
    }
    if (t.demo !== undefined && typeof t.demo !== 'boolean')
      throw new Error('Marca de ejemplo inválida.')
    if (t.priority) {
      if (!t.date) throw new Error('Una prioridad diaria necesita fecha prevista.')
      const count = (counts.get(t.date) ?? 0) + 1
      counts.set(t.date, count)
      if (count > 3) throw new Error('La copia supera tres prioridades en un día.')
    }
  }
  for (const e of data.events)
    if (
      !e.title.trim() ||
      e.title.length > 100 ||
      e.duration < 5 ||
      e.duration > 1440 ||
      !Number.isInteger(e.duration) ||
      (e.demo !== undefined && typeof e.demo !== 'boolean')
    )
      throw new Error('Evento inválido en la copia.')
  for (const s of data.sessions)
    if (
      s.minutes < 1 ||
      s.minutes > 240 ||
      (s.taskId !== undefined && typeof s.taskId !== 'string')
    )
      throw new Error('Sesión inválida en la copia.')
  if (
    data.workouts.some((d) => !validDate(d)) ||
    new Set(data.workouts).size !== data.workouts.length
  )
    throw new Error('Entrenamientos inválidos en la copia.')
}
export async function prepareImport(raw: string, owner = 'guest') {
  if (raw.length > 10_000_000) throw new Error('La copia supera el límite de 10 MB.')
  const fingerprint = await digest(raw)
  await saveOriginal(fingerprint, raw) // Preserve even a corrupt source; never overwrite it.
  const parsed: unknown = JSON.parse(raw)
  let data: unknown = parsed
  if (typeof parsed === 'object' && parsed !== null && 'format' in parsed) {
    const envelope = parsed as { format: unknown; data: unknown; checksum: unknown; owner?: string }
    if (envelope.owner && envelope.owner !== 'guest' && envelope.owner !== owner)
      throw new Error('Esta copia pertenece a otra cuenta.')
    if (
      envelope.format !== 'dayflow-backup-v2' ||
      (await digest(
        JSON.stringify(envelope.owner ? [envelope.owner, envelope.data] : envelope.data),
      )) !== envelope.checksum
    )
      throw new Error('La integridad de la copia no coincide.')
    data = envelope.data
  }
  validateImport(data)
  return {
    data,
    fingerprint,
    examples: data.tasks.filter((t) => t.demo).length + data.events.filter((e) => e.demo).length,
  }
}
export async function exportBackup(data: AppData, owner = 'guest') {
  return JSON.stringify(
    {
      format: 'dayflow-backup-v2',
      exportedAt: new Date().toISOString(),
      owner,
      checksum: await digest(JSON.stringify([owner, data])),
      data,
    },
    null,
    2,
  )
}
export function withoutExamples(data: AppData): AppData {
  return {
    ...data,
    demo: false,
    tasks: data.tasks.filter((t) => !t.demo),
    events: data.events.filter((e) => !e.demo),
  }
}
export function mergeLocal(current: AppData, incoming: AppData): AppData {
  const merge = <T extends { id: string }>(a: T[], b: T[]) => {
    const items = new Map(a.map((r) => [r.id, r]))
    for (const row of b) {
      const old = items.get(row.id)
      if (old && !same(old, row))
        throw new Error(
          'Hay registros con el mismo identificador y contenido distinto. No se ha importado nada.',
        )
      items.set(row.id, row)
    }
    return [...items.values()]
  }
  const data: AppData = {
    ...current,
    tasks: merge(current.tasks, incoming.tasks),
    series: merge(current.series ?? [], incoming.series ?? []),
    omitted: [...new Set([...(current.omitted ?? []), ...(incoming.omitted ?? [])])],
    events: merge(current.events, incoming.events),
    sessions: merge(current.sessions, incoming.sessions),
    wellness: merge(current.wellness ?? [], incoming.wellness ?? []),
    weights: merge(current.weights ?? [], incoming.weights ?? []),
    photos: merge(current.photos ?? [], incoming.photos ?? []),
    routines: merge(current.routines ?? [], incoming.routines ?? []),
    workoutDetails: merge(
      (current.workoutDetails ?? []).map((w) => ({ ...w, id: w.date })),
      (incoming.workoutDetails ?? []).map((w) => ({ ...w, id: w.date })),
    ).map(({ date, routine, gymVersion }) => ({ date, routine, gymVersion })),
    workouts: [...new Set([...current.workouts, ...incoming.workouts])],
  }
  // El codec no crea colecciones vacías cuando no hay registros privados o de gimnasio.
  for (const key of ['weights', 'photos', 'routines', 'workoutDetails', 'wellness'] as const)
    if (!data[key]?.length) delete data[key]
  validateImport(data)
  return data
}
