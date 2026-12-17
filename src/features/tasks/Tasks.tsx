import { useState } from 'react'
import { Search, X, ListTodo, CalendarClock } from 'lucide-react'
import { addDays, dayKey, formatDate, reschedulableTasks, type Task } from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Empty, Modal, SectionTitle, TaskRow } from '../../ui/components'
import { QuickTask } from '../../ui/QuickTask'
import { isPending, inPlan } from '../../core/recurrence'
import { comparePlan } from '../../core/planning'
import { SeriesManager } from './SeriesControls'
import { TaskEditor } from './TaskEditor'
import type { Series } from '../../core/model'
export function Tasks({
  edit,
  obligationFilter,
}: {
  edit: (t: Task) => void
  obligationFilter?: 'Sin fecha' | 'Pendientes'
}) {
  const { data, rescheduleTask } = useStore()
  const [filter, setFilter] = useState<string>(obligationFilter ?? 'Pendientes')
  const [kind, setKind] = useState(obligationFilter ? 'Obligaciones' : 'Todas')
  const [query, setQuery] = useState('')
  const [series, setSeries] = useState<Series>()
  const [choosingDate, setChoosingDate] = useState<string | null>(null)
  const today = dayKey()
  const byKind = data.tasks.filter(
    (t) => kind === 'Todas' || (kind === 'Obligaciones' ? t.required : !t.required),
  )
  const pendingCount = byKind.filter((t) => isPending(data, t, today)).length
  const tomorrow = addDays(today, 1)
  const matches = (t: Task, f: string) =>
    f === 'Todas' ||
    (f === 'Hoy'
      ? t.date === today && inPlan(data, t, today)
      : f === 'Sin fecha'
        ? !t.date && !t.completedAt
        : f === 'Completadas'
          ? !!t.completedAt
          : isPending(data, t, today))
  const filtered = byKind
    .filter(
      (t) =>
        matches(t, filter) &&
        t.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => {
      if (!a.date && b.date) return 1
      if (a.date && !b.date) return -1
      return (
        (a.date ?? '').localeCompare(b.date ?? '') ||
        comparePlan(a, b) ||
        Number(b.priority) - Number(a.priority)
      )
    })
  const overdue = reschedulableTasks(filtered, today)
  const selected = overdue.find((t) => t.id === choosingDate)
  const tasks = filtered.filter((t) => t.seriesId || !t.date || t.date >= today || t.completedAt)
  const groups = [...new Set(tasks.map((t) => t.date ?? ''))]
  return (
    <>
      <header className="page-intro">
        <div>
          <span className="eyebrow">ORGANIZACIÓN</span>
          <h1>
            Tus tareas<span>.</span>
          </h1>
          <p>
            {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'} · Una cosa cada vez.
          </p>
        </div>
      </header>
      <SeriesManager edit={setSeries} />
      {series && <TaskEditor series={series} close={() => setSeries(undefined)} />}
      <div className="tasks-toolbar">
        <label className="search">
          <Search size={18} />
          <input
            placeholder="Buscar una tarea"
            aria-label="Buscar una tarea"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="icon-button"
              aria-label="Limpiar búsqueda"
              onClick={() => setQuery('')}
            >
              <X size={17} />
            </button>
          )}
        </label>
        <div className="tabs task-filters" aria-label="Estado de las tareas">
          {['Pendientes', 'Hoy', 'Sin fecha', 'Completadas', 'Todas'].map((f) => (
            <button
              key={f}
              aria-pressed={f === filter}
              className={f === filter ? 'active' : ''}
              onClick={() => setFilter(f)}
            >
              {f}
              <span className="filter-count">{byKind.filter((t) => matches(t, f)).length}</span>
            </button>
          ))}
        </div>
      </div>
      {overdue.length > 0 && (
        <Card className="reschedule-card">
          <SectionTitle
            icon={CalendarClock}
            title="Pendientes de reprogramar"
            action={<span className="section-count">{overdue.length}</span>}
          />
          <p className="caption">
            Solo las obligaciones que muevas a hoy contarán para tu barra de libertad.
          </p>
          <div className="reschedule-list">
            {overdue.map((t) => (
              <div key={t.id} className="reschedule-item">
                <TaskRow task={t} edit={() => edit(t)} showDate />
                <div className="reschedule-actions">
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => rescheduleTask(t.id, today)}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => rescheduleTask(t.id, tomorrow)}
                  >
                    Mañana
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setChoosingDate(t.id)}
                  >
                    Elegir fecha
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {selected && (
        <Modal title="Elegir fecha" close={() => setChoosingDate(null)}>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              const date = new FormData(event.currentTarget).get('date')
              if (typeof date === 'string' && date) {
                rescheduleTask(selected.id, date)
                setChoosingDate(null)
              }
            }}
          >
            <label>
              Reprogramar {selected.title} a una fecha
              <input
                data-autofocus
                name="date"
                type="date"
                required
                max="9999-12-31"
                defaultValue={today}
              />
            </label>
            <button type="submit" className="button primary">
              Reprogramar
            </button>
          </form>
        </Modal>
      )}
      <Card className="task-list-card">
        <div className="list-toolbar">
          <h2>
            <ListTodo size={18} />
            Mi lista <span className="section-count">{tasks.length}</span>
          </h2>
          <div className="type-filters" aria-label="Tipo de tarea">
            {['Todas', 'Obligaciones', 'Opcionales'].map((k) => (
              <button
                key={k}
                className={kind === k ? 'active' : ''}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <QuickTask />
        {groups.length ? (
          groups.map((date) => (
            <section key={date || 'undated'} className="task-group">
              <h3 className="date-divider">
                {!date
                  ? 'Sin fecha prevista'
                  : date === today
                    ? 'Hoy'
                    : formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
              </h3>
              {tasks
                .filter((t) => (t.date ?? '') === date)
                .map((t) => (
                  <TaskRow key={t.id} task={t} edit={() => edit(t)} showDate />
                ))}
            </section>
          ))
        ) : overdue.length ? null : (
          <Empty
            title={
              query
                ? 'No encontramos esa tarea'
                : filter === 'Completadas'
                  ? 'Tus avances aparecerán aquí'
                  : 'Todo despejado'
            }
            text={
              query
                ? 'Prueba con otras palabras o cambia los filtros.'
                : 'No hay tareas en esta vista.'
            }
            action={
              (query || kind !== 'Todas') && (
                <button
                  className="text-button"
                  onClick={() => {
                    setQuery('')
                    setKind('Todas')
                  }}
                >
                  Limpiar filtros
                </button>
              )
            }
          />
        )}
      </Card>
    </>
  )
}
