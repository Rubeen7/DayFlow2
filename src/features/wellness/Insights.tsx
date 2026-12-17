import { useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { addDays, dayKey, formatDate } from '../../core/model'
import { records, energyLabels, moods, moodLabels } from '../../core/wellness'
import { useStore } from '../../core/store'
import { Card, SectionTitle } from '../../ui/components'
import { Trend } from './Trend'
const labels = [
  'Horas de sueño',
  'Energía de mañana',
  'Energía de noche',
  'Estado de ánimo',
  'Estrés',
  'Tristeza',
]
function display(i: number, value?: number) {
  if (value === undefined) return 'Sin registro'
  if (i === 0) return value.toLocaleString('es-ES') + ' h'
  if (i === 3) return moods[value - 1] + ' ' + moodLabels[value - 1]
  if (i === 1 || i === 2) return value + ' · ' + energyLabels[value - 1]
  return value + ' / 5'
}
export function Insights() {
  const { data } = useStore()
  const [period, choose] = useState(7)
  const [active, set] = useState([0, 1, 2])
  const [chosen, select] = useState('')
  const today = dayKey()
  const points = labels.map(() => new Map<string, number>())
  for (const r of records(data, 'sleep')) points[0].set(r.date, r.hours)
  for (const r of records(data, 'morning')) if (r.energy) points[1].set(r.date, r.energy)
  for (const r of records(data, 'night')) {
    const numbers = [r.energy, r.mood, r.stress, r.sadness]
    numbers.forEach((v, i) => {
      if (v !== undefined) points[i + 2].set(r.date, v)
    })
  }
  const first = period
    ? addDays(today, 1 - period)
    : points
        .flatMap((m) => [...m.keys()])
        .concat(today)
        .sort()[0]
  const date = chosen && chosen >= first && chosen <= today ? chosen : today
  return (
    <div className="well-grid insights">
      <Card>
        <SectionTitle title="Evolución" icon={CalendarDays} />
        <label>
          Periodo
          <select value={period} onChange={(e) => choose(Number(e.target.value))}>
            {[7, 30, 90, 0].map((n) => (
              <option key={n} value={n}>
                {n ? 'Últimos ' + n + ' días' : 'Historial completo'}
              </option>
            ))}
          </select>
        </label>
        <div className="indicator-list">
          {labels.map((l, i) => (
            <button
              key={l}
              aria-pressed={active.includes(i)}
              onClick={() =>
                set(active.includes(i) ? active.filter((n) => n !== i) : [...active, i])
              }
            >
              {l}
            </button>
          ))}
        </div>
        <div className="well-selector">
          <button
            className="icon-button"
            aria-label="Fecha anterior"
            disabled={date <= first}
            onClick={() => select(addDays(date, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <input
            aria-label="Fecha de consulta"
            type="date"
            min={first}
            max={today}
            value={date}
            onChange={(e) => {
              if (e.target.validity.valid) select(e.target.value)
            }}
          />
          <button
            className="icon-button"
            aria-label="Fecha siguiente"
            disabled={date >= today}
            onClick={() => select(addDays(date, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <dl
          className="day-values"
          aria-live="polite"
          aria-label={formatDate(date, { dateStyle: 'long' })}
        >
          {labels.map(
            (label, i) =>
              active.includes(i) && (
                <div key={i}>
                  <dt>{label}</dt>
                  <dd>{display(i, points[i].get(date))}</dd>
                </div>
              ),
          )}
        </dl>
      </Card>
      <Card>
        <SectionTitle title="Tendencias" />
        <p className="caption">
          {active.length
            ? 'Toca una fecha en la gráfica o usa el selector. Los huecos son días sin registro.'
            : 'Elige qué indicadores quieres consultar.'}
        </p>
        {labels.map(
          (title, i) =>
            active.includes(i) && (
              <Trend
                key={i}
                title={title}
                first={first}
                last={today}
                selected={date}
                onPick={select}
                hours={i === 0}
                values={points[i]}
              />
            ),
        )}
      </Card>
    </div>
  )
}
