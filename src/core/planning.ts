import { addDays, type DayEvent, type Task } from './model'

// Un evento de dos días tiene una sola fila. Cada jornada recibe solo su tramo.
export function eventsOn(events: DayEvent[], date: string) {
  const yesterday = addDays(date, -1)
  return events
    .flatMap((event) => {
      if (event.date !== date && event.date !== yesterday) return []
      const [hour, minute] = event.time.split(':').map(Number)
      const start = hour * 60 + minute - (event.date === date ? 0 : 1440)
      const end = start + event.duration
      if (end <= 0) return []
      return [{ event, from: Math.max(0, start), to: Math.min(1440, end), continues: end > 1440 }]
    })
    .sort((a, b) => a.from - b.from)
}

export function dayLoad(tasks: Task[], events: ReturnType<typeof eventsOn>) {
  let required = 0,
    optional = 0,
    completed = 0,
    doneMinutes = 0,
    pendingRequired = 0,
    missing = 0
  let unknownRequired = false,
    unknownOptional = false
  for (const task of tasks) {
    const minutes = task.minutes ?? 0
    if (task.minutes === undefined) {
      if (task.required) unknownRequired = true
      else unknownOptional = true
    }
    if (task.required) required += minutes
    else optional += minutes
    if (task.completedAt) {
      completed++
      doneMinutes += minutes
    } else {
      if (task.required) pendingRequired += minutes
      if (task.minutes === undefined) missing++
    }
  }
  // Unión de intervalos ordenados: una hora solapada no se compromete dos veces.
  let occupied = 0,
    until = 0
  for (const { from, to } of events) {
    occupied += Math.max(0, to - Math.max(until, from))
    until = Math.max(until, to)
  }
  return {
    required,
    optional,
    occupied,
    completed,
    missing,
    unknownRequired,
    unknownOptional,
    pending: tasks.length - completed,
    total: required + optional + occupied,
    doneMinutes,
    pendingRequired,
    pendingOptional: required + optional - doneMinutes - pendingRequired,
  }
}

export function comparePlan(a: Task, b: Task) {
  const first = a.planOrder?.rank,
    second = b.planOrder?.rank
  if (first === undefined && second === undefined) return 0
  if (first === undefined) return 1
  if (second === undefined) return -1
  return first - second || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

// La primera ordenación fija la secuencia del día. Después solo se escribe
// la tarea movida salvo que ya no quede un entero entre sus vecinas.
export function reorderDay(tasks: Task[], id: string, target: number): Task[] {
  const index = tasks.findIndex((t) => t.id === id)
  if (index < 0 || target < 0 || target >= tasks.length || target === index) return []
  const ordered = [...tasks]
  const [moved] = ordered.splice(index, 1)
  ordered.splice(target, 0, moved)
  const before = ordered[target - 1]?.planOrder?.rank
  const after = ordered[target + 1]?.planOrder?.rank
  const step = 1024
  function ranked(t: Task, rank: number): Task {
    return { ...t, planOrder: { version: 1, rank } }
  }
  if (ordered.every((t) => t === moved || t.planOrder)) {
    const rank =
      before === undefined
        ? (after ?? 0) - step
        : after === undefined
          ? before + step
          : Math.floor(before / 2 + after / 2)
    if (
      Number.isSafeInteger(rank) &&
      (before === undefined || rank > before) &&
      (after === undefined || rank < after)
    )
      return [ranked(moved, rank)]
  }
  // Las previsiones de serie que quedan al final ya están en orden por UUID.
  // No convertirlas en excepciones por ordenar otras tareas.
  let length = ordered.length
  while (length > target + 1 && ordered[length - 1].generated && !ordered[length - 1].planOrder)
    length--
  return ordered
    .slice(0, length)
    .flatMap((t, i) => (t.planOrder?.rank === (i + 1) * step ? [] : [ranked(t, (i + 1) * step)]))
}

export function clockLabel(minutes: number) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  )
}
