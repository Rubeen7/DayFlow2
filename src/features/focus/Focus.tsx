import { isPending } from '../../core/recurrence'
import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, Timer } from 'lucide-react'
import { useStore } from '../../core/store'
import { dayKey, minutesLabel } from '../../core/model'
import { Modal } from '../../ui/components'
export function Focus({
  close,
  initialMinutes = 25,
}: {
  close: () => void
  initialMinutes?: number
}) {
  const { data, setData, completeFocus } = useStore()
  const [duration, setDuration] = useState(initialMinutes)
  const [taskId, setTaskId] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  const focus = data.focus
  const remaining = focus
    ? focus.endsAt
      ? Math.max(0, Math.ceil((focus.endsAt - now) / 1000))
      : focus.remaining
    : duration * 60
  const done = !!focus && remaining === 0
  function start() {
    setNow(Date.now())
    setData((d) => ({
      ...d,
      focus: d.focus
        ? { ...d.focus, endsAt: Date.now() + d.focus.remaining * 1000 }
        : {
            total: duration * 60,
            remaining: duration * 60,
            endsAt: Date.now() + duration * 60000,
            taskId: taskId || undefined,
          },
    }))
  }
  function pause() {
    setData((d) => ({ ...d, focus: d.focus ? { ...d.focus, remaining, endsAt: null } : null }))
  }
  const todaySessions = data.sessions.filter((s) => s.date === dayKey())
  return (
    <Modal title="Un momento de concentración" close={close}>
      <div className="focus-body">
        <span className="focus-symbol">
          <Timer size={27} />
        </span>
        <p className="muted">No necesitas hacerlo todo. Solo empezar.</p>
        <div
          className="timer-digits"
          role="timer"
          aria-label={`${Math.floor(remaining / 60)} minutos y ${remaining % 60} segundos`}
        >
          {String(Math.floor(remaining / 60)).padStart(2, '0')}
          <span>:</span>
          {String(remaining % 60).padStart(2, '0')}
        </div>
        {!focus && (
          <>
            <div className="tabs duration-tabs">
              {[5, 25, 50].map((n) => (
                <button
                  key={n}
                  className={duration === n ? 'active' : ''}
                  onClick={() => setDuration(n)}
                >
                  {n} min
                </button>
              ))}
            </div>
            <label className="custom-duration">
              O elige tus minutos
              <input
                type="number"
                min="1"
                max="180"
                value={duration}
                onChange={(e) => setDuration(Math.min(180, Math.max(1, Number(e.target.value))))}
              />
            </label>
            <p className="caption">La regla de los 5 minutos: empieza pequeño y después decide.</p>
            <label className="text-left">
              Asociar a una tarea
              <select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                <option value="">Solo concentrarme</option>
                {data.tasks
                  .filter((t) => isPending(data, t, dayKey()))
                  .map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </label>
          </>
        )}
        <div className="focus-actions">
          {done ? (
            <button className="button primary" onClick={completeFocus}>
              Guardar sesión completada
            </button>
          ) : (
            <button className="button primary" onClick={focus?.endsAt ? pause : start}>
              {focus?.endsAt ? <Pause size={18} /> : <Play size={18} />}
              {focus?.endsAt ? 'Pausar' : focus ? 'Continuar' : 'Empezar'}
            </button>
          )}
          {focus && (
            <button
              className="button secondary"
              onClick={() => setData((d) => ({ ...d, focus: null }))}
            >
              <RotateCcw size={16} />
              Descartar
            </button>
          )}
        </div>
        <p className="caption">
          Puedes cerrar este panel: el tiempo continúa. En iPhone, vuelve a la app para ver el
          final; no hay alarma en segundo plano.
        </p>
        <div className="focus-history">
          <strong>Hoy, a tu ritmo</strong>
          <span>
            {todaySessions.length} sesiones ·{' '}
            {minutesLabel(todaySessions.reduce((sum, s) => sum + s.minutes, 0))}
          </span>
        </div>
      </div>
    </Modal>
  )
}
