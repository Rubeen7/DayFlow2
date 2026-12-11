import { useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Dumbbell,
  Leaf,
  Clock3,
  Camera,
  ChartNoAxesCombined,
  CalendarCheck,
} from 'lucide-react'
import { addDays, dayKey, dateFromKey, routines, formatDate } from '../../core/model'
import { useStore } from '../../core/store'
import { Badge, Card, Empty, SectionTitle } from '../../ui/components'
const sections = [
  { title: 'Entrenamiento', Icon: Dumbbell },
  { title: 'Constancia', Icon: CalendarCheck },
  { title: 'Evolución física', Icon: ChartNoAxesCombined },
  { title: 'Fotografías', Icon: Camera },
]
export function Gym({ compact = false, open }: { compact?: boolean; open?: () => void }) {
  const { data, toggleWorkout } = useStore()
  const [selected, setSelected] = useState(dayKey())
  const [section, setSection] = useState('Entrenamiento')
  const today = dayKey()
  const day = dateFromKey(compact ? today : selected).getDay()
  const routine = routines[day]
  const completed = data.workouts.includes(compact ? today : selected)
  const monday = addDays(today, -((dateFromKey(today).getDay() + 6) % 7))
  const weekCount = data.workouts.filter((d) => d >= monday && d <= addDays(monday, 6)).length
  if (compact)
    return (
      <Card className="gym-card">
        <SectionTitle
          icon={Dumbbell}
          title="Entrenamiento de hoy"
          action={
            <button className="icon-button" aria-label="Ver gimnasio" onClick={open}>
              <ArrowUpRight size={18} />
            </button>
          }
        />
        <div className="gym-preview">
          <div className={`gym-art ${!routine ? 'rest-art' : ''}`}>
            {routine ? <Dumbbell size={30} /> : <Leaf size={30} />}
          </div>
          <div>
            <h3>{routine?.title ?? 'Día de recuperación'}</h3>
            <p>
              {routine
                ? `${routine.minutes} min · ${routine.exercises.length} ejercicios`
                : 'Descanso programado'}
            </p>
            <span className="caption">
              {completed ? 'Completado · +40 XP' : 'Rutina de ejemplo'}
            </span>
          </div>
        </div>
        <button className="button full secondary" onClick={open}>
          {completed
            ? 'Ver entrenamiento registrado'
            : routine
              ? 'Ver entrenamiento'
              : 'Ver mi semana'}
          <ArrowUpRight size={16} />
        </button>
      </Card>
    )
  return (
    <>
      <header className="page-intro gym-heading">
        <div>
          <span className="eyebrow">MOVIMIENTO Y RECUPERACIÓN</span>
          <h1>
            Tu entrenamiento<span>.</span>
          </h1>
          <p>Tu semana de fuerza, con espacio para descansar.</p>
        </div>
        <Badge tone="peach">Rutina de ejemplo</Badge>
      </header>
      <nav className="section-nav gym-nav" aria-label="Secciones de gimnasio">
        {sections.map((s) => (
          <button
            key={s.title}
            className={section === s.title ? 'active' : ''}
            aria-current={section === s.title ? 'page' : undefined}
            onClick={() => setSection(s.title)}
          >
            <s.Icon size={18} />
            {s.title}
          </button>
        ))}
      </nav>
      {section === 'Entrenamiento' ? (
        <div className="gym-layout">
          <Card className="training-card">
            <div className="week-strip">
              {Array.from({ length: 7 }, (_, i) => {
                const date = addDays(monday, i)
                const done = data.workouts.includes(date)
                const training = !!routines[dateFromKey(date).getDay()]
                return (
                  <button
                    key={date}
                    className={`${selected === date ? 'selected' : ''} ${done ? 'trained' : ''}`}
                    aria-pressed={selected === date}
                    aria-label={`${formatDate(date, { weekday: 'long', day: 'numeric' })}, ${done ? 'completado' : training ? 'entrenamiento' : 'descanso'}`}
                    onClick={() => setSelected(date)}
                  >
                    <span>{formatDate(date, { weekday: 'short' }).replace('.', '')}</span>
                    <strong>{dateFromKey(date).getDate()}</strong>
                    {done ? (
                      <Check size={14} />
                    ) : training ? (
                      <span className="day-dot" />
                    ) : (
                      <Leaf size={14} />
                    )}
                  </button>
                )
              })}
            </div>
            <div className={`workout-title ${!routine ? 'is-rest' : ''}`}>
              <div className={`tile-icon ${routine ? 'peach' : 'green'}`}>
                {routine ? <Dumbbell size={26} /> : <Leaf size={26} />}
              </div>
              <div>
                <span className="eyebrow">
                  {selected === today
                    ? 'HOY'
                    : formatDate(selected, { weekday: 'long', day: 'numeric' })}
                </span>
                <h2>{routine?.title ?? 'Día de recuperación'}</h2>
                <p>{routine?.subtitle ?? 'Sin entrenamiento programado.'}</p>
              </div>
              {completed && (
                <Badge tone="green">
                  <Check size={13} />
                  Completado
                </Badge>
              )}
            </div>
            {routine ? (
              <>
                <div className="workout-meta">
                  <span>
                    <Clock3 size={15} />
                    {routine.minutes} min
                  </span>
                  <span>
                    <Dumbbell size={15} />
                    {routine.exercises.length} ejercicios
                  </span>
                  <span>+40 XP al registrar</span>
                </div>
                <div className="exercise-table-heading">
                  <span>Ejercicio</span>
                  <span>Series × repeticiones</span>
                </div>
                <div className="exercise-list">
                  {routine.exercises.map((e, i) => (
                    <div key={e.name}>
                      <span className="exercise-number">{String(i + 1).padStart(2, '0')}</span>
                      <strong>{e.name}</strong>
                      <span className="exercise-dose">{e.sets}</span>
                    </div>
                  ))}
                </div>
                <button
                  disabled={selected > today}
                  className={`button full ${completed ? 'success' : 'primary workout-button'}`}
                  onClick={() => toggleWorkout(selected)}
                >
                  {completed ? <Check size={18} /> : <Dumbbell size={18} />}
                  {selected > today
                    ? 'Entrenamiento planificado'
                    : completed
                      ? 'Registrado · Deshacer'
                      : 'Marcar entrenamiento completado'}
                </button>
              </>
            ) : (
              <div className="rest-block">
                <Leaf size={30} />
                <p>Los días de descanso no interrumpen tu constancia.</p>
                <span>Hoy no hay nada que completar.</span>
              </div>
            )}
          </Card>
          <div className="stack">
            <Card className="weekly-training">
              <SectionTitle title="Esta semana" />
              <div className="big-stat">
                {weekCount}
                <span> / 4</span>
              </div>
              <p className="muted">entrenamientos registrados</p>
              <div
                className="progress-track peach-track"
                role="progressbar"
                aria-label="Entrenamientos esta semana"
                aria-valuenow={weekCount}
                aria-valuemin={0}
                aria-valuemax={4}
              >
                <span style={{ width: `${Math.min(100, (weekCount / 4) * 100)}%` }} />
              </div>
              <button className="text-button" onClick={() => setSection('Constancia')}>
                Ver mi constancia <ArrowUpRight size={15} />
              </button>
            </Card>
            <div className="gym-legend">
              <span>
                <Dumbbell size={16} />4 días de entrenamiento
              </span>
              <span>
                <Leaf size={16} />3 días de recuperación
              </span>
              <p>La rutina es un ejemplo. Su personalización llegará más adelante.</p>
            </div>
          </div>
        </div>
      ) : section === 'Constancia' ? (
        <Card className="consistency-card">
          <SectionTitle
            title="Tus últimas cuatro semanas"
            action={
              <Badge tone="peach">
                {
                  data.workouts.filter((date) => date >= addDays(today, -27) && date <= today)
                    .length
                }{' '}
                entrenamientos
              </Badge>
            }
          />
          <div className="training-heatmap">
            {Array.from({ length: 28 }, (_, i) => {
              const date = addDays(today, i - 27)
              const done = data.workouts.includes(date)
              const rest = !routines[dateFromKey(date).getDay()]
              return (
                <div
                  key={date}
                  className={done ? 'done' : rest ? 'rest' : ''}
                  aria-label={`${formatDate(date, { day: 'numeric', month: 'long' })}: ${done ? 'entrenamiento registrado' : rest ? 'descanso programado' : 'sin registro'}`}
                >
                  <small>{formatDate(date, { weekday: 'short' }).replace('.', '')}</small>
                  <strong>{dateFromKey(date).getDate()}</strong>
                  {done ? <Check size={16} /> : rest ? <Leaf size={16} /> : <span>·</span>}
                </div>
              )
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <Check size={14} />
              Registrado
            </span>
            <span>
              <Leaf size={14} />
              Descanso
            </span>
            <span>· Sin registro</span>
          </div>
          {!data.workouts.length && (
            <p className="inline-empty">
              Aún no has registrado entrenamientos. No se ha generado un historial de ejemplo.
            </p>
          )}
          <p className="caption">
            Los descansos no penalizan. Los días sin registro no generan deuda.
          </p>
        </Card>
      ) : (
        <Card className="gym-pending">
          <span className="tile-icon peach">
            {section === 'Fotografías' ? <Camera size={24} /> : <ChartNoAxesCombined size={24} />}
          </span>
          <Badge tone="peach">Pendiente</Badge>
          <Empty
            title={
              section === 'Fotografías'
                ? 'Tu evolución, con privacidad'
                : 'Más allá del entrenamiento'
            }
            text={
              section === 'Fotografías'
                ? 'La galería y el comparador mensual llegarán en una fase específica. Todavía no se almacenan fotografías.'
                : 'El registro de peso y los gráficos físicos aún no están disponibles. No se recogen datos de salud en esta fase.'
            }
          />
        </Card>
      )}
    </>
  )
}
