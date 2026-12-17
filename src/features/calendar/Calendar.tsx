import { workoutOn } from '../../core/gym'
import { Dumbbell } from 'lucide-react'
import { newId } from '../../core/id'
import { useState, type SubmitEvent } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays, Plus, Trash2 } from 'lucide-react'
import { addDays, dayKey, dateFromKey, formatDate, minutesLabel, type Task } from '../../core/model'
import { useStore } from '../../core/store'
import { tasksOn } from '../../core/recurrence'
import { dayLoad, eventsOn, clockLabel } from '../../core/planning'
import { PlanTasks, PlanningShelf } from './PlanTasks'
import { WeekStrip, DaySummary } from './WeekPlan'
import { Card, Empty, Modal, SectionTitle } from '../../ui/components'
export function Calendar({
  edit,
  add,
  selected = dayKey(),
  setSelected,
}: {
  edit: (t: Task) => void
  add: () => void
  selected?: string
  setSelected: (date: string) => void
}) {
  const { data, addEvent, setData, notify, rescheduleTask } = useStore()
  const [view, setView] = useState('Semana')
  const [adding, setAdding] = useState(false)
  const [drag, setDrag] = useState<Task>()
  const d = dateFromKey(selected)
  const first = dayKey(new Date(d.getFullYear(), d.getMonth(), 1))
  const start =
    view === 'Mes'
      ? addDays(first, -((dateFromKey(first).getDay() + 6) % 7))
      : addDays(selected, -((d.getDay() + 6) % 7))
  function move(direction: number) {
    setSelected(
      view === 'Mes'
        ? dayKey(new Date(d.getFullYear(), d.getMonth() + direction, 1))
        : addDays(selected, direction * (view === 'Día' ? 1 : 7)),
    )
  }
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const title = String(f.get('title')).trim()
    if (!title) return
    addEvent({
      id: newId(),
      title,
      date: selected,
      time: String(f.get('time')),
      duration: Number(f.get('duration')),
    })
    setAdding(false)
  }
  const training = workoutOn(data, selected)
  const events = eventsOn(data.events, selected)
  const today = dayKey()
  const tasks = tasksOn(data, selected, today)
  const load = dayLoad(tasks, events)
  const week = view === 'Semana'
  return (
    <>
      <header className="page-intro">
        <div>
          <span className="eyebrow">PLANIFICACIÓN</span>
          <h1>
            {week ? 'Mi semana' : 'Tu agenda'}
            <span>.</span>
          </h1>
        </div>
        {week && (
          <span className="week-range">
            {formatDate(start, { day: 'numeric', month: 'short' })} –{' '}
            {formatDate(addDays(start, 6), { day: 'numeric', month: 'short' })}
          </span>
        )}
      </header>
      <Card className="calendar-card">
        <div className="calendar-toolbar">
          <div className="calendar-month">
            <button className="icon-button" aria-label="Periodo anterior" onClick={() => move(-1)}>
              <ChevronLeft size={20} />
            </button>
            <h2>
              {formatDate(
                selected,
                view === 'Día'
                  ? { day: 'numeric', month: 'long' }
                  : { month: 'long', year: 'numeric' },
              )}
            </h2>
            <button className="icon-button" aria-label="Periodo siguiente" onClick={() => move(1)}>
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="tabs" aria-label="Vista de agenda">
            {['Día', 'Semana', 'Mes'].map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                className={view === v ? 'active' : ''}
                onClick={() => setView(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <button className="button secondary today-button" onClick={() => setSelected(dayKey())}>
            Hoy
          </button>
        </div>
        {week && (
          <WeekStrip
            data={data}
            start={start}
            today={today}
            selected={selected}
            select={setSelected}
            dragging={!!drag && !drag.seriesId}
            drop={(date) => {
              if (drag && !drag.seriesId) rescheduleTask(drag.id, date)
              setDrag(undefined)
            }}
          />
        )}
        {view === 'Mes' && (
          <>
            <div className="calendar-weekdays" aria-hidden="true">
              {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
            <div className="month-grid">
              {Array.from({ length: 42 }, (_, i) => {
                const date = addDays(start, i)
                const eventCount = eventsOn(data.events, date).length
                const taskCount = tasksOn(data, date, today).length
                return (
                  <button
                    key={date}
                    className={`${selected === date ? 'selected' : ''} ${date === dayKey() ? 'is-today' : ''} ${dateFromKey(date).getMonth() !== d.getMonth() ? 'outside-month' : ''}`}
                    aria-pressed={selected === date}
                    aria-current={date === dayKey() ? 'date' : undefined}
                    aria-label={`${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${eventCount} eventos, ${taskCount} tareas`}
                    onClick={() => setSelected(date)}
                  >
                    <strong>{dateFromKey(date).getDate()}</strong>
                    <span className="date-markers" aria-hidden="true">
                      <i className={`event-marker ${eventCount ? '' : 'invisible'}`} />
                      <i className={`task-marker ${taskCount ? '' : 'invisible'}`} />
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
        <div className="calendar-bottom">
          {week ? (
            <div className="week-legend">
              <span>Obligaciones</span>
              <span>Opcionales</span>
              <span>Eventos</span>
              <span>Hechas</span>
            </div>
          ) : (
            <div className="calendar-legend">
              <span>
                <i className="event-marker" />
                Eventos
              </span>
              <span>
                <i className="task-marker" />
                Tareas
              </span>
            </div>
          )}
          <label className="date-jump">
            Ir a fecha
            <input
              type="date"
              aria-label="Ir a fecha"
              value={selected}
              onChange={(e) => {
                if (e.target.value) setSelected(e.target.value)
              }}
            />
          </label>
        </div>
      </Card>
      <div className="selected-date-heading">
        <h2>
          {selected === dayKey() ? 'Hoy · ' : ''}
          {formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}
        </h2>
        <span>
          {load.total
            ? minutesLabel(load.total) + ' previstos'
            : tasks.length
              ? 'Sin estimación'
              : 'Sin planes'}
        </span>
      </div>
      <DaySummary load={load} />
      <div className="agenda-layout daily-plan">
        <div className="day-work">
          <PlanTasks
            key={selected}
            date={selected}
            tasks={tasks}
            edit={edit}
            add={add}
            drag={drag}
            setDrag={setDrag}
          />
          <PlanningShelf date={selected} today={today} edit={edit} />
        </div>
        <section className="timeline-panel">
          {(training || data.workouts.includes(selected)) && (
            <div className="agenda-training">
              <Dumbbell size={18} />
              <strong>{training?.title ?? 'Entrenamiento adicional'}</strong>
              {training && minutesLabel(training.minutes)}
              {data.workouts.includes(selected) && ' · Hecho'}
            </div>
          )}
          <SectionTitle
            icon={CalendarDays}
            title="Con hora"
            action={
              <button className="text-button" onClick={() => setAdding(true)}>
                <Plus size={16} />
                Evento
              </button>
            }
          />
          {events.length ? (
            <ol className="event-list">
              {events.map(({ event: e, from, to, continues }) => (
                <li className="event-row" key={e.id}>
                  <div className="event-time">
                    <time>{clockLabel(from)}</time>
                    <small>{clockLabel(to)}</small>
                  </div>
                  <div className="event-content">
                    <span className="event-kind">
                      Evento
                      {e.date !== selected ? ' · Desde ayer' : continues ? ' · Hasta mañana' : ''}
                      {e.demo ? ' · Ejemplo' : ''}
                    </span>
                    <strong>{e.title}</strong>
                    <p>{minutesLabel(to - from)}</p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={`Eliminar evento: ${e.title}`}
                    onClick={() => {
                      setData((d) => ({
                        ...d,
                        events: d.events.filter((item) => item.id !== e.id),
                      }))
                      notify('Evento eliminado')
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <Empty
              title="Sin eventos para este día"
              text="Tu tiempo está disponible."
              action={
                <button className="text-button" onClick={() => setAdding(true)}>
                  Reservar un momento <Plus size={15} />
                </button>
              }
            />
          )}
        </section>
      </div>
      <p className="page-note">
        Los tiempos incluyen las tareas hechas. Los eventos que coinciden solo cuentan una vez.
      </p>
      {adding && (
        <Modal title="Nuevo evento" close={() => setAdding(false)}>
          <form className="form-stack" onSubmit={submit}>
            <p className="muted">
              {formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <label>
              Nombre del evento
              <input
                name="title"
                data-autofocus
                required
                maxLength={100}
                placeholder="¿Qué tienes previsto?"
              />
            </label>
            <div className="form-grid">
              <label>
                Hora
                <input name="time" type="time" required defaultValue="17:00" />
              </label>
              <label>
                Duración (min)
                <input
                  name="duration"
                  type="number"
                  min="5"
                  max="1440"
                  defaultValue="30"
                  required
                />
              </label>
            </div>
            <button className="button primary" type="submit">
              Añadir evento
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}
