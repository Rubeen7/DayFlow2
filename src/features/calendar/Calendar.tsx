import { newId } from '../../core/id'
import { useState, type SubmitEvent } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays, Plus, Trash2, ListTodo } from 'lucide-react'
import { addDays, dayKey, dateFromKey, formatDate, type Task } from '../../core/model'
import { useStore } from '../../core/store'
import { tasksOn } from '../../core/recurrence'
import { Card, Empty, Modal, SectionTitle, TaskRow } from '../../ui/components'
export function Calendar({ edit, add }: { edit: (t: Task) => void; add: (date: string) => void }) {
  const { data, addEvent, setData, notify } = useStore()
  const [selected, setSelected] = useState(dayKey())
  const [view, setView] = useState('Semana')
  const [adding, setAdding] = useState(false)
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
  const events = data.events
    .filter((e) => e.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time))
  const today = dayKey()
  const tasks = tasksOn(data, selected, today)
  function endTime(time: string, duration: number) {
    const [h, m] = time.split(':').map(Number)
    const end = h * 60 + m + duration
    return `${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}${end >= 1440 ? ' (+1 día)' : ''}`
  }
  return (
    <>
      <header className="page-intro">
        <div>
          <span className="eyebrow">PLANIFICACIÓN</span>
          <h1>
            Tu agenda<span>.</span>
          </h1>
          <p>Eventos con hora. Tareas con espacio.</p>
        </div>
        <BadgeLocal />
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
        {view !== 'Día' && (
          <>
            {view === 'Mes' && (
              <div className="calendar-weekdays" aria-hidden="true">
                {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
            )}
            <div className={view === 'Mes' ? 'month-grid' : 'week-strip'}>
              {Array.from({ length: view === 'Mes' ? 42 : 7 }, (_, i) => {
                const date = addDays(start, i)
                const eventCount = data.events.filter((e) => e.date === date).length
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
                    {view !== 'Mes' && (
                      <span>{formatDate(date, { weekday: 'short' }).replace('.', '')}</span>
                    )}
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
          {events.length} eventos · {tasks.length} tareas
        </span>
      </div>
      <div className="agenda-layout">
        <section className="timeline-panel">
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
              {events.map((e) => (
                <li className="event-row" key={e.id}>
                  <div className="event-time">
                    <time>{e.time}</time>
                    <small>{endTime(e.time, e.duration)}</small>
                  </div>
                  <div className="event-content">
                    <span className="event-kind">Evento{e.demo ? ' · Ejemplo' : ''}</span>
                    <strong>{e.title}</strong>
                    <p>{e.duration} min</p>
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
        <Card className="agenda-tasks">
          <SectionTitle
            icon={ListTodo}
            title="Sin hora fija"
            action={
              <button className="text-button" onClick={() => add(selected)}>
                <Plus size={16} />
                Tarea
              </button>
            }
          />
          {tasks.length ? (
            tasks.map((t) => <TaskRow key={t.id} task={t} edit={() => edit(t)} />)
          ) : (
            <Empty
              title="Sin tareas planificadas"
              text="Añade una tarea solo si la necesitas."
              action={
                <button className="text-button" onClick={() => add(selected)}>
                  Planificar una tarea
                </button>
              }
            />
          )}
        </Card>
      </div>
      <p className="page-note">Calendario interno de DayFlow.</p>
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
function BadgeLocal() {
  return (
    <span className="local-badge">
      <span />
      En este dispositivo
    </span>
  )
}
