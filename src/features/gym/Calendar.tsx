import { useState } from 'react'
import { ChevronLeft, ChevronRight, Flame, Leaf, Plus, Check, History } from 'lucide-react'
import { addDays, dayKey, dateFromKey, formatDate } from '../../core/model'
import { trainingStats, workoutOn } from '../../core/gym'
import { useStore } from '../../core/store'
import { Card, Modal, SectionTitle } from '../../ui/components'

export function TrainingCalendar() {
  const { data, toggleWorkout } = useStore()
  const today = dayKey()
  const current = today.slice(0, 7)
  const [month, select] = useState(current)
  const [selected, show] = useState('')
  const first = month + '-01'
  const start = dateFromKey(first)
  const offset = (start.getDay() + 6) % 7
  const last = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  const monthTitle = formatDate(first, { month: 'long', year: 'numeric' })
  function move(delta: number) {
    const d = dateFromKey(first)
    d.setMonth(d.getMonth() + delta)
    select(dayKey(d).slice(0, 7))
  }
  const stats = trainingStats(data, month, today)
  const done = new Set(data.workouts)
  const days = Array.from({ length: last }, (_, i) => addDays(first, i))
  const plan = selected ? workoutOn(data, selected) : null
  const extra = (date: string) => data.workoutDetails?.some((w) => w.date === date && !w.routine)
  const label = (d: string) =>
    workoutOn(data, d)?.title ?? (extra(d) ? 'Entrenamiento adicional' : 'Entrenamiento registrado')
  const monday = (d: string) => addDays(d, -((dateFromKey(d).getDay() + 6) % 7))
  const weeks = [...new Set(days.map(monday))]
  const hits = days.filter((d) => done.has(d) && workoutOn(data, d))
  const links = new Set<string>()
  for (let i = 1; i < hits.length; i++) {
    const between = days.filter((d) => d > hits[i - 1] && d < hits[i])
    if (!between.some((d) => workoutOn(data, d)))
      for (const d of [hits[i - 1], ...between]) links.add(d)
  }
  return (
    <>
      <div className="gym-stats">
        <div>
          <span>Racha actual</span>
          <strong>
            <Flame size={25} fill="currentColor" />
            {stats.streak}
          </strong>
        </div>
        <div>
          <span>Mejor racha</span>
          <strong>{stats.best}</strong>
        </div>
        <div>
          <span>Sesiones del mes</span>
          <strong>{stats.monthly.length}</strong>
        </div>
        <div>
          <span>Constancia</span>
          <strong>{stats.consistency === null ? 'Sin datos' : stats.consistency + ' %'}</strong>
        </div>
      </div>
      <div className="gym-layout">
        <Card className="streak-card">
          <div className="gym-month">
            <button className="icon-button" aria-label="Mes anterior" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <h2>{monthTitle}</h2>
            <button className="icon-button" aria-label="Mes siguiente" onClick={() => move(1)}>
              <ChevronRight />
            </button>
            <button className="text-button" onClick={() => select(current)}>
              Hoy
            </button>
          </div>
          <div className="streak-grid">
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l) => (
              <b key={l}>{l}</b>
            ))}
            {days.map((date, i) => {
              const training = workoutOn(data, date)
              const status = done.has(date)
                ? training
                  ? 'Hecho'
                  : extra(date)
                    ? 'Extra'
                    : 'Registro'
                : !stats.start || date < stats.start
                  ? 'Sin seguimiento'
                  : !training
                    ? 'Descanso'
                    : date > today
                      ? 'Previsto'
                      : date === today
                        ? 'Pendiente'
                        : 'Sin registrar'
              return (
                <button
                  key={date}
                  style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                  className={
                    (date > today ? 'future ' : '') +
                    (links.has(date) && dateFromKey(date).getDay() !== 0 ? 'connected' : '')
                  }
                  data-state={status}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={date + ' · ' + status}
                  onClick={() => show(date)}
                >
                  <span>{i + 1}</span>
                  {status === 'Hecho' ? (
                    <Flame size={16} fill="currentColor" />
                  ) : status === 'Descanso' ? (
                    <Leaf size={14} />
                  ) : done.has(date) ? (
                    <Check size={15} />
                  ) : (
                    <i />
                  )}
                </button>
              )
            })}
          </div>
          <div className="streak-key">
            <span>
              <Flame size={14} />
              Hecho
            </span>
            <span>
              <Leaf size={14} />
              Descanso
            </span>
            <span>○ Sin registrar</span>
            <span>● Previsto</span>
            <span>✓ Extra o anterior</span>
          </div>
          <p className="caption">
            {stats.expected
              ? stats.kept + ' de ' + stats.expected + ' entrenamientos previstos hasta la fecha.'
              : 'Aún no hay sesiones previstas para calcular la constancia.'}{' '}
            El descanso no rompe la racha.
          </p>
        </Card>
        <Card>
          <SectionTitle title="Historial" icon={History} />
          {!stats.monthly.length && (
            <p className="muted">Aún no has registrado entrenamientos este mes.</p>
          )}
          {weeks.reverse().map((w) => {
            const records = stats.monthly.filter((d) => monday(d) === w).reverse()
            return (
              records.length > 0 && (
                <div className="history-group" key={w}>
                  <h3>
                    Semana del {formatDate(w, { day: 'numeric', month: 'short' })} ·{' '}
                    {data.workouts.filter((d) => d >= w && d <= addDays(w, 6) && d <= today).length}{' '}
                    en la semana
                  </h3>
                  {records.map((d) => (
                    <button key={d} onClick={() => show(d)}>
                      <span>{formatDate(d, { day: 'numeric', month: 'short' })}</span>
                      <strong>{label(d)}</strong>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              )
            )
          })}
        </Card>
      </div>
      {selected && (
        <Modal title={formatDate(selected, { dateStyle: 'long' })} close={() => show('')}>
          <div className="form-stack">
            <h3>
              {done.has(selected) ? label(selected) : (plan?.title ?? 'Sin entrenamiento previsto')}
            </h3>
            {plan && (
              <>
                <p>
                  {plan.subtitle} · {plan.minutes} min · Programado
                </p>
                {plan.exercises.map((x, i) => (
                  <p key={i}>
                    {x.name} · {x.sets}
                  </p>
                ))}
              </>
            )}
            {!plan && done.has(selected) && !extra(selected) && (
              <p>Sin detalle de la rutina original.</p>
            )}
            {selected <= today && (
              <button
                className="button primary"
                onClick={() => {
                  toggleWorkout(selected)
                  show('')
                }}
              >
                {done.has(selected) ? (
                  'Deshacer registro'
                ) : (
                  <>
                    <Plus size={16} />
                    {plan ? 'Registrar entrenamiento' : 'Registrar entrenamiento adicional'}
                  </>
                )}
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
