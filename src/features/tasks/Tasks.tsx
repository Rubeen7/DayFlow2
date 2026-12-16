import { useState } from 'react'
import { Search, X, ListTodo, CalendarClock } from 'lucide-react'
import {
  addDays,
  dayKey,
  formatDate,
  isDueOverdue,
  reschedulableTasks,
  type Task,
} from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Empty, SectionTitle, TaskRow } from '../../ui/components'
import { QuickTask } from '../../ui/QuickTask'
export function Tasks({ edit }: { edit: (t: Task) => void }) {
  const { data, rescheduleTask } = useStore()
  const [filter, setFilter] = useState('Pendientes')
  const [kind, setKind] = useState('Todas')
  const [query, setQuery] = useState('')
  const today = dayKey()
  const tomorrow = addDays(today, 1)
  const overdue = reschedulableTasks(data.tasks, today).sort((a, b) =>
    (a.date ?? '').localeCompare(b.date ?? ''),
  )
  const matches = (t: Task, f: string) =>
    f === 'Todas' ||
    (f === 'Hoy'
      ? t.date === today
      : f === 'Sin fecha'
        ? !t.date && !t.completedAt
        : f === 'Completadas'
          ? !!t.completedAt
          : !t.completedAt)
  const tasks = data.tasks
    .filter(
      (t) =>
        matches(t, filter) &&
        (kind === 'Todas' || (kind === 'Obligaciones' ? t.required : !t.required)) &&
        t.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => {
      if (!a.date && b.date) return 1
      if (a.date && !b.date) return -1
      return (a.date ?? '').localeCompare(b.date ?? '') || Number(b.priority) - Number(a.priority)
    })
  const groups = [...new Set(tasks.map((t) => t.date ?? ''))]
  return (
    <>
      <header className="page-intro">
        <div>
          <span className="eyebrow">ORGANIZACIÓN</span>
          <h1>
            Tus tareas<span>.</span>
          </h1>
          <p>{data.tasks.filter((t) => !t.completedAt).length} pendientes · Una cosa cada vez.</p>
        </div>
      </header>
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
              <span className="filter-count">{data.tasks.filter((t) => matches(t, f)).length}</span>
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
            Su fecha prevista ya pasó. Conservan su fecha original y no cuentan en tu libertad de
            hoy hasta que las reprogrames.
          </p>
          <div className="reschedule-list">
            {overdue.map((t) => (
              <div key={t.id} className="reschedule-item">
                <TaskRow task={t} edit={() => edit(t)} showDate />
                <div className="reschedule-actions">
                  {isDueOverdue(t, today) && (
                    <span className="overdue-pill">Fecha límite vencida</span>
                  )}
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
                  <label className="reschedule-date">
                    <span>Elegir fecha</span>
                    <input
                      type="date"
                      aria-label={`Reprogramar ${t.title} a una fecha`}
                      defaultValue={today}
                      onChange={(e) => {
                        if (e.target.value) rescheduleTask(t.id, e.target.value)
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </Card>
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
                {date && date < today && <span>Pendientes de otro día</span>}
              </h3>
              {tasks
                .filter((t) => (t.date ?? '') === date)
                .map((t) => (
                  <TaskRow key={t.id} task={t} edit={() => edit(t)} showDate />
                ))}
            </section>
          ))
        ) : (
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
