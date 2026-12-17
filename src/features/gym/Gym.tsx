import { Photos } from './Photos'
import { Weight } from './Weight'
import { TrainingCalendar } from './Calendar'
import { useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Dumbbell,
  Leaf,
  Clock3,
  Camera,
  ChartNoAxesCombined,
  Settings2,
  CalendarCheck,
} from 'lucide-react'
import { addDays, dayKey, dateFromKey, formatDate } from '../../core/model'
import { useStore } from '../../core/store'
import { RoutineEditor } from './RoutineEditor'
import { workoutOn } from '../../core/gym'
import { Badge, Card, SectionTitle } from '../../ui/components'
const sections = [
  { title: 'Hoy', Icon: Dumbbell },
  { title: 'Calendario', Icon: CalendarCheck },
  { title: 'Peso', Icon: ChartNoAxesCombined },
  { title: 'Fotos', Icon: Camera },
]
export function Gym({ compact = false, open }: { compact?: boolean; open?: () => void }) {
  const { data, toggleWorkout } = useStore()
  const [chosen, setSelected] = useState<string>()
  const [editing, setEditing] = useState(false)
  const selected = chosen ?? dayKey()
  const demo = data.demo && !data.routines?.length
  const [section, setSection] = useState('Hoy')
  const today = dayKey()
  const day = dateFromKey(compact ? today : selected).getDay()
  const routine = workoutOn(data, compact ? today : selected)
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
            <h3>
              {routine?.title ?? (completed ? 'Entrenamiento adicional' : 'Día de recuperación')}
            </h3>
            <p>
              {routine
                ? `${routine.minutes} min · ${routine.exercises.length} ejercicios`
                : completed
                  ? 'Fuera del plan'
                  : 'Descanso programado'}
            </p>
            <span className="caption">
              {completed ? 'Completado · +40 XP' : demo ? 'Rutina de ejemplo' : ''}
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
          {demo && <p>Rutina de ejemplo</p>}
        </div>
        <button className="button secondary" onClick={() => setEditing(true)}>
          <Settings2 size={17} />
          Rutina
        </button>
        {editing && <RoutineEditor day={day} close={() => setEditing(false)} />}
      </header>
      <nav className="section-nav gym-nav" aria-label="Secciones de gimnasio">
        {sections.map((s) => (
          <button
            key={s.title}
            className={section === s.title ? 'active' : ''}
            aria-current={section === s.title ? 'page' : undefined}
            onClick={() => {
              setSelected(undefined)
              setSection(s.title)
            }}
          >
            <s.Icon size={18} />
            {s.title}
          </button>
        ))}
      </nav>
      {section === 'Hoy' ? (
        <div className="gym-layout">
          <Card className="training-card">
            <div className="week-strip">
              {Array.from({ length: 7 }, (_, i) => {
                const date = addDays(monday, i)
                const done = data.workouts.includes(date)
                const training = !!workoutOn(data, date)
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
                <h2>
                  {routine?.title ??
                    (completed ? 'Entrenamiento adicional' : 'Día de recuperación')}
                </h2>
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
                    <div key={i}>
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
                {selected <= today && (
                  <button className="text-button" onClick={() => toggleWorkout(selected)}>
                    {completed ? 'Registrado · Deshacer' : 'Registrar entrenamiento adicional'}
                  </button>
                )}
              </div>
            )}
          </Card>
          <div className="stack">
            <Card className="weekly-training">
              <SectionTitle title="Esta semana" />
              <div className="big-stat">
                {weekCount}
                <span> entrenamientos</span>
              </div>
              <p className="caption">Los descansos no rompen tu racha.</p>
              <button className="text-button" onClick={() => setSection('Calendario')}>
                Calendario e historial <ArrowUpRight size={16} />
              </button>
            </Card>
          </div>
        </div>
      ) : section === 'Calendario' ? (
        <TrainingCalendar />
      ) : section === 'Peso' ? (
        <Weight />
      ) : (
        <Photos />
      )}
    </>
  )
}
