import { useState } from 'react'
import { Search, X, ListTodo } from 'lucide-react'
import { dayKey, formatDate, type Task } from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Empty, TaskRow } from '../../ui/components'
import { QuickTask } from '../../ui/QuickTask'
export function Tasks({ edit }: { edit: (t: Task) => void }) {
  const { data } = useStore()
  const [filter, setFilter] = useState('Pendientes')
  const [kind, setKind] = useState('Todas')
  const [query, setQuery] = useState('')
  const matches = (t: Task, f: string) =>
    f === 'Todas' ||
    (f === 'Hoy' ? t.date === dayKey() : f === 'Completadas' ? !!t.completedAt : !t.completedAt)
  const tasks = data.tasks
    .filter(
      (t) =>
        matches(t, filter) &&
        (kind === 'Todas' || (kind === 'Obligaciones' ? t.required : !t.required)) &&
        t.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.priority) - Number(a.priority))
  const dates = [...new Set(tasks.map((t) => t.date))]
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
          {['Pendientes', 'Hoy', 'Completadas', 'Todas'].map((f) => (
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
        {dates.length ? (
          dates.map((date) => (
            <section key={date} className="task-group">
              <h3 className="date-divider">
                {date === dayKey()
                  ? 'Hoy'
                  : formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
                {date < dayKey() && <span>Pendientes de otro día</span>}
              </h3>
              {tasks
                .filter((t) => t.date === date)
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
