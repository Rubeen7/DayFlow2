import { useState } from 'react'
import { Repeat2, Pause, Play, Pencil, CalendarX2 } from 'lucide-react'
import { dayKey, formatDate, type Schedule, type Series } from '../../core/model'
import { nextDate, weekday, weekLabels } from '../../core/recurrence'
import { useStore } from '../../core/store'
import { Modal } from '../../ui/components'

export function RepeatFields({
  schedule,
  change,
}: {
  schedule: Schedule
  change: (s: Schedule) => void
}) {
  const { start, end, frequency } = schedule
  return (
    <section className="repeat-fields" aria-label="Repetición">
      <label>
        Frecuencia
        <select
          value={frequency}
          onChange={(e) => {
            const choice = e.target.value
            const base = { start, end }
            change(
              choice === 'weekly'
                ? { ...base, frequency: 'weekly', weekdays: [weekday(start || dayKey())] }
                : choice === 'monthly'
                  ? {
                      ...base,
                      frequency: 'monthly',
                      monthDay: Number((start || dayKey()).slice(-2)),
                    }
                  : { ...base, frequency: 'daily' },
            )
          }}
        >
          <option value="daily">Diariamente</option>
          <option value="weekly">Días de la semana</option>
          <option value="monthly">Mensualmente</option>
        </select>
      </label>
      {schedule.frequency === 'weekly' && (
        <div className="repeat-week" role="group" aria-label="Días de repetición">
          {weekLabels.map((label, i) => {
            const selected = schedule.weekdays.includes(i)
            return (
              <button
                type="button"
                key={label}
                aria-label={label}
                aria-pressed={selected}
                onClick={() =>
                  change({
                    ...schedule,
                    weekdays: selected
                      ? schedule.weekdays.filter((d) => d !== i)
                      : [...schedule.weekdays, i].sort(),
                  })
                }
              >
                {'LMXJVSD'[i]}
              </button>
            )
          })}
        </div>
      )}
      {schedule.frequency === 'monthly' && (
        <>
          <label>
            Día del mes
            <select
              value={schedule.monthDay}
              onChange={(e) => change({ ...schedule, monthDay: Number(e.target.value) })}
            >
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          {schedule.monthDay > 28 && (
            <p className="caption">Si ese día no existe, se usará el último del mes.</p>
          )}
        </>
      )}
      <div className="form-grid">
        <label>
          Fecha de inicio
          <input
            required
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={start}
            onChange={(e) => change({ ...schedule, start: e.target.value })}
          />
        </label>
        <label>
          Fin (opcional)
          <input
            type="date"
            min={start}
            max="9999-12-31"
            value={end ?? ''}
            onChange={(e) => change({ ...schedule, end: e.target.value || undefined })}
          />
        </label>
      </div>
      <p className="caption">
        {!end ? 'Sin fecha de fin. ' : ''}Hora de Madrid. No se acumulan tareas de días anteriores.
      </p>
    </section>
  )
}

function description(s: Schedule) {
  if (s.frequency === 'daily') return 'Cada día'
  if (s.frequency === 'monthly') return 'Día ' + s.monthDay + ' de cada mes'
  return s.weekdays.map((d) => weekLabels[d].slice(0, 3)).join(' · ')
}

export function SeriesManager({ edit }: { edit: (s: Series) => void }) {
  const { data, saveSeries } = useStore()
  const [cancelling, setCancelling] = useState<string>()
  const list = (data.series ?? []).filter((s) => s.status !== 'cancelled')
  const cancel = list.find((s) => s.id === cancelling)
  if (!list.length) return null
  return (
    <>
      <details className="series-manager">
        <summary>
          <Repeat2 size={17} /> Mis series · {list.length}
        </summary>
        <p className="caption">
          Los cambios se aplican a próximas apariciones. Se conserva el historial.
        </p>
        {list.map((s) => {
          const paused = s.status === 'paused'
          const next = nextDate(s.schedule, dayKey())
          return (
            <div key={s.id} className="series-line">
              <div>
                <strong>{s.template.title}</strong>
                <span>
                  {description(s.schedule)} ·{' '}
                  {!next ? 'Finalizada' : paused ? 'En pausa' : 'Activa'}
                </span>
                {s.schedule.end && (
                  <span>
                    Hasta el{' '}
                    {formatDate(s.schedule.end, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>
              <div className="series-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={'Editar serie: ' + s.template.title}
                  onClick={() => edit(s)}
                >
                  <Pencil size={16} />
                </button>
                {next && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => saveSeries({ ...s, status: paused ? 'active' : 'paused' })}
                  >
                    {paused ? <Play size={15} /> : <Pause size={15} />}
                    {paused ? 'Reanudar' : 'Pausar'}
                  </button>
                )}
                <button
                  type="button"
                  className="icon-button"
                  aria-label={'Cancelar serie: ' + s.template.title}
                  onClick={() => setCancelling(s.id)}
                >
                  <CalendarX2 size={17} />
                </button>
              </div>
            </div>
          )
        })}
      </details>
      {cancel && (
        <Modal title="Cancelar futuras repeticiones" close={() => setCancelling(undefined)}>
          <div className="form-stack">
            <p>
              «{cancel.template.title}» dejará de repetirse. Se conservan la aparición de hoy, el
              historial y los avances.
            </p>
            <button
              className="button danger"
              onClick={() => {
                saveSeries({ ...cancel, status: 'cancelled' })
                setCancelling(undefined)
              }}
            >
              Cancelar serie
            </button>
            <button className="button secondary" onClick={() => setCancelling(undefined)}>
              Volver
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
