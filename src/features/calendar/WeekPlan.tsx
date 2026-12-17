import { CalendarDays, CheckCheck, CircleDashed, ListChecks } from 'lucide-react'
import { addDays, formatDate, minutesLabel, type AppData } from '../../core/model'
import { dayLoad, eventsOn } from '../../core/planning'
import { tasksOn } from '../../core/recurrence'

type Load = ReturnType<typeof dayLoad>

function compactTime(value: number) {
  const mins = value % 60
  return value < 60
    ? value + 'm'
    : Math.floor(value / 60) + 'h' + (mins ? String(mins).padStart(2, '0') : '')
}

export function WeekStrip({
  data,
  start,
  today,
  selected,
  select,
  dragging,
  drop,
}: {
  data: AppData
  start: string
  today: string
  selected: string
  select: (date: string) => void
  dragging: boolean
  drop: (date: string) => void
}) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    const tasks = tasksOn(data, date, today)
    const events = eventsOn(data.events, date)
    return {
      date,
      load: dayLoad(tasks, events),
      taskCount: tasks.length,
      eventCount: events.length,
    }
  })
  const peak = Math.max(...days.map((d) => d.load.total))
  return (
    <div className="week-strip week-plan" role="group" aria-label="Carga de lunes a domingo">
      {days.map(({ date, load, taskCount, eventCount }) => {
        const target = dragging && date !== selected
        const label = formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })
        const detail = load.total
          ? minutesLabel(load.total)
          : taskCount
            ? 'Sin estimación'
            : 'Sin planes'
        return (
          <button
            key={date}
            data-date={date}
            className={[
              date === selected ? 'selected' : '',
              date === today ? 'is-today' : '',
              target ? 'drop-day' : '',
            ].join(' ')}
            aria-pressed={date === selected}
            aria-current={date === today ? 'date' : undefined}
            aria-label={
              label +
              ': ' +
              eventCount +
              ' eventos, ' +
              taskCount +
              ' tareas. ' +
              detail +
              '. ' +
              load.pending +
              ' pendientes, ' +
              load.completed +
              ' completadas. ' +
              load.missing +
              ' sin estimación.'
            }
            onClick={() => select(date)}
            onDragOver={(e) => {
              if (target) e.preventDefault()
            }}
            onDrop={(e) => {
              if (target) {
                e.preventDefault()
                drop(date)
              }
            }}
          >
            <span>{formatDate(date, { weekday: 'short' }).replace('.', '')}</span>
            <strong>{Number(date.slice(-2))}</strong>
            <span className="load-track" aria-hidden="true">
              {(['pendingRequired', 'pendingOptional', 'occupied', 'doneMinutes'] as const).map(
                (key) =>
                  load[key] > 0 && (
                    <i
                      key={key}
                      className={key}
                      style={{ width: (100 * load[key]) / peak + '%' }}
                    />
                  ),
              )}
            </span>
            <span className="load-time">
              {load.total
                ? compactTime(load.total)
                : load.pending
                  ? load.pending + ' pend.'
                  : load.completed
                    ? '✓'
                    : '—'}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function DaySummary({ load }: { load: Load }) {
  return (
    <section className="plan-summary" aria-label="Estimaciones del día">
      <dl>
        <div>
          <dt>
            <ListChecks size={16} />
            Obligaciones
          </dt>
          <dd>
            {load.unknownRequired && !load.required ? 'Sin estimar' : minutesLabel(load.required)}
          </dd>
        </div>
        <div>
          <dt>
            <CircleDashed size={16} />
            Opcionales
          </dt>
          <dd>
            {load.unknownOptional && !load.optional ? 'Sin estimar' : minutesLabel(load.optional)}
          </dd>
        </div>
        <div>
          <dt>
            <CalendarDays size={16} />
            Eventos
          </dt>
          <dd>{minutesLabel(load.occupied)}</dd>
        </div>
      </dl>
      <div className="plan-counts">
        <span>
          {load.pending} {load.pending === 1 ? 'pendiente' : 'pendientes'}
        </span>
        <span>
          <CheckCheck size={16} />
          {load.completed} {load.completed === 1 ? 'completada' : 'completadas'}
        </span>
        {load.missing > 0 && <span>{load.missing} sin estimación</span>}
      </div>
    </section>
  )
}
