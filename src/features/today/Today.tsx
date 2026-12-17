import { tasksOn } from '../../core/recurrence'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Coffee,
  Flag,
  Leaf,
  Play,
  Sparkles,
  Sun,
  ListTodo,
} from 'lucide-react'
import {
  addDays,
  dateFromKey,
  planningDay,
  formatDate,
  freedom,
  minutesLabel,
  reschedulableTasks,
  type Route,
  type Task,
} from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Empty, SectionTitle, TaskRow } from '../../ui/components'
import { LevelProgress } from '../../ui/LevelProgress'
import { QuickTask } from '../../ui/QuickTask'
import { Gym } from '../gym/Gym'
export function Today({
  navigate,
  edit,
  focus,
  add,
  now,
}: {
  navigate: (r: Route) => void
  edit: (t: Task) => void
  focus: (minutes?: number) => void
  add: () => void
  now: number
}) {
  const { data, clearDemo } = useStore()
  const today = planningDay(new Date(now))
  const tasks = tasksOn(data, today, today)
  const stats = freedom(tasks, today)
  const reschedulable = reschedulableTasks(data.tasks, today)
  const priorities = tasks.filter((t) => t.priority)
  const required = tasks.filter((t) => !t.priority && t.required)
  const optional = tasks.filter((t) => !t.priority && !t.required)
  const monday = addDays(today, -((dateFromKey(today).getDay() + 6) % 7))
  const completed = tasks.filter((t) => t.completedAt).length
  const hour = new Date(now).getHours()
  const greeting = hour < 12 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches'
  const events = data.events
    .filter(
      (e) =>
        e.date === today && new Date(`${e.date}T${e.time}`).getTime() + e.duration * 60000 >= now,
    )
    .sort((a, b) => a.time.localeCompare(b.time))
  return (
    <>
      <header className="today-heading">
        <div>
          <p className="today-date">
            <Sun size={16} />
            <time dateTime={today}>
              {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
            </time>
          </p>
          <h1>
            {greeting}
            {data.settings.name.trim() ? `, ${data.settings.name.trim()}` : ''}
            <span>.</span>
          </h1>
        </div>
        <span className="day-summary">
          <Check size={16} />
          {completed}/{tasks.length} misiones
        </span>
      </header>
      {data.demo && (
        <div className="demo-banner">
          <span>
            <Sparkles size={14} />
            Vista con datos de ejemplo
          </span>
          <button onClick={clearDemo}>
            Empezar sin ejemplos <ArrowRight size={14} />
          </button>
        </div>
      )}
      <section
        className={`freedom-card ${stats.percent === 100 ? 'freedom-complete' : ''}`}
        aria-label="Tu libertad de hoy"
      >
        <div className="freedom-copy">
          <span className="eyebrow">
            <span className="live-dot" />
            TU LIBERTAD DE HOY
          </span>
          <h2>
            {stats.percent === 100 ? 'El resto del día es tuyo.' : 'Menos pendientes. Más vida.'}
          </h2>
          <p>
            {stats.total
              ? `${stats.done} de ${stats.total} obligaciones completadas`
              : 'Sin obligaciones planificadas para hoy'}
            {stats.remaining > 0 && (
              <span className="freedom-load"> · {minutesLabel(stats.remaining)} pendientes</span>
            )}
          </p>
          <div className="freedom-progress">
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Obligaciones completadas"
              aria-valuenow={stats.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${stats.percent}%` }} />
            </div>
            <strong>
              {stats.percent}
              <span>%</span>
            </strong>
          </div>
          {stats.percent === 100 && (
            <p className="freedom-invitation">
              <Coffee size={15} />
              Disfruta de tu tiempo, sin añadir nada más.
            </p>
          )}
        </div>
        <div className="freedom-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="art-sun" />
          <div className="art-hill hill-back" />
          <div className="art-hill hill-front" />
          <div className="art-leaf leaf-one" />
          <div className="art-leaf leaf-two" />
        </div>
      </section>
      <div className="dashboard-grid">
        <div className="stack">
          <Card className="priorities-card">
            <SectionTitle
              icon={Flag}
              title="Tus prioridades"
              action={
                <span className="section-count">
                  {priorities.filter((t) => t.completedAt).length}/{priorities.length} completadas
                </span>
              }
            />
            {priorities.length ? (
              priorities.map((t) => <TaskRow key={t.id} task={t} edit={() => edit(t)} />)
            ) : (
              <Empty
                title="Lo importante, a la vista"
                text="Puedes elegir hasta tres prioridades al crear o editar una tarea."
                action={
                  <button className="text-button" onClick={add}>
                    Elegir una prioridad <ArrowRight size={16} />
                  </button>
                }
              />
            )}
            <QuickTask />
          </Card>
          <Card className="missions-card">
            <SectionTitle
              icon={ListTodo}
              title="Misiones del día"
              action={
                <button className="text-button" onClick={() => navigate('tasks')}>
                  Ver todas <ArrowRight size={15} />
                </button>
              }
            />
            <div className="mission-heading">
              <span>Obligaciones</span>
              <span>
                {required.filter((t) => t.completedAt).length}/{required.length}
              </span>
            </div>
            {required.length ? (
              required.map((t) => <TaskRow key={t.id} task={t} edit={() => edit(t)} />)
            ) : (
              <p className="inline-empty">Sin otras obligaciones para hoy.</p>
            )}
            <div className="mission-heading optional-heading">
              <span>Si te apetece</span>
              <span>Opcionales</span>
            </div>
            {optional.length ? (
              optional.map((t) => <TaskRow key={t.id} task={t} edit={() => edit(t)} />)
            ) : (
              <p className="inline-empty">Este espacio no necesita llenarse.</p>
            )}
            {reschedulable.length > 0 && (
              <div className="reschedule-notice">
                <span>
                  {reschedulable.length} tarea{reschedulable.length === 1 ? '' : 's'} de días
                  anteriores por reprogramar
                </span>
                <button className="text-button" onClick={() => navigate('tasks')}>
                  Revisar <ArrowRight size={14} />
                </button>
              </div>
            )}
          </Card>
          <section className="week-card">
            <SectionTitle
              title="Tu semana, paso a paso"
              action={
                <button className="text-button" onClick={() => navigate('calendar')}>
                  Mi semana <ArrowRight size={15} />
                </button>
              }
            />
            <div className="week-activity">
              {Array.from({ length: 7 }, (_, i) => {
                const date = addDays(monday, i)
                const count = data.tasks.filter(
                  (t) => t.completedAt && planningDay(new Date(t.completedAt)) === date,
                ).length
                return (
                  <div
                    key={date}
                    className={date === today ? 'current' : ''}
                    aria-label={`${formatDate(date, { weekday: 'long' })}: ${count} tareas completadas`}
                  >
                    <span>{formatDate(date, { weekday: 'short' }).replace('.', '')}</span>
                    <div className={`activity-dot ${count ? 'filled' : ''}`}>
                      {count ? <Check size={17} /> : <span>·</span>}
                    </div>
                    <small>{dateFromKey(date).getDate()}</small>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
        <div className="stack dashboard-support">
          <LevelProgress />
          <section className="focus-card">
            <div className="focus-inline">
              <span className="tile-icon violet">
                <Clock3 size={22} />
              </span>
              <div>
                <h2>Empieza por 5 minutos</h2>
                <p>Un comienzo pequeño, sin distracciones.</p>
              </div>
            </div>
            <div className="focus-choices">
              <button className="button primary" onClick={() => focus(5)}>
                <Play size={16} />
                {data.focus ? 'Volver a mi sesión' : 'Empezar 5 minutos'}
              </button>
              {!data.focus && (
                <button className="text-button" onClick={() => focus(25)}>
                  Entrar en foco <ArrowRight size={14} />
                </button>
              )}
            </div>
          </section>
          <Gym compact open={() => navigate('gym')} />
          <Card>
            <SectionTitle
              title="Próximos eventos"
              action={
                <button
                  className="icon-button"
                  aria-label="Ver agenda"
                  onClick={() => navigate('calendar')}
                >
                  <ArrowUpRight size={18} />
                </button>
              }
            />
            {events.length ? (
              events.slice(0, 3).map((e) => (
                <div className="mini-event" key={e.id}>
                  <time>{e.time}</time>
                  <div>
                    <strong>{e.title}</strong>
                    <small>
                      {e.duration} min {e.demo && '· Ejemplo'}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <div className="horizon-empty">
                <Leaf size={22} />
                <p>Sin más eventos hoy.</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
