import type { AppData } from './model'
import { lookup, records, type Entry } from './wellness'

export const visions = {
  vision:
    'Quiero una vida con libertad, tranquilidad y estabilidad. Quiero conseguir independencia económica, tener un buen trabajo sin sacrificar todo mi tiempo y poder decidir cómo vivir. Quiero disfrutar de mi vida sin estar constantemente preocupado por mis obligaciones.',
  avoid:
    'No quiero vivir constantemente estresado, preocupado por el dinero o dependiendo de otras personas. No quiero dedicar toda mi vida a trabajar ni sentir que nunca tengo tiempo para mí. No quiero que la procrastinación y las obligaciones pendientes condicionen mi tranquilidad.',
}
const initial: Entry<'quote'>[] = [
  'Esta etapa de mi vida es temporal.',
  'No necesito tener ganas para empezar.',
  'No tengo que resolver toda mi vida hoy, solamente dar el siguiente paso.',
  'No necesito disfrutar de esta etapa para avanzar hacia la siguiente.',
  'No debo juzgar toda mi vida por cómo me siento en este momento.',
  'La disciplina de hoy es una inversión en mi tranquilidad de mañana.',
  'No busco una vida llena de obligaciones, sino una vida en la que pueda elegir.',
].map((text, index) => ({ id: 'quote:base-' + index, kind: 'quote', text, favorite: false }))

// Las frases iniciales son una base de lectura, no altas automáticas en cada sesión.
export function phrases(d: AppData) {
  const list = new Map(initial.map((r) => [r.id, r]))
  for (const row of records(d, 'quote')) list.set(row.id, row)
  return [...list.values()].filter((r) => !r.hidden).sort((a, b) => a.id.localeCompare(b.id))
}
// Proyección mínima para Mi día y, en el futuro, el widget. Sin diario ni métricas.
export function reminder(d: AppData, date: string, offset = 0) {
  const all = phrases(d)
  if (!all.length) return null
  const config = lookup(d, 'rotation')
  const start = config?.daily
    ? Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000)
    : Math.max(
        0,
        all.findIndex((r) => r.id === config?.pinned),
      )
  const index = (((start + offset) % all.length) + all.length) % all.length
  return { text: all[index].text, hasNext: all.length > 1 }
}
