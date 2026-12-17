import { useState } from 'react'
import { CheckCircle2, Clock3, Coffee, Info, Leaf } from 'lucide-react'
import { minutesLabel, type freedom } from '../../core/model'
import { Modal } from '../../ui/components'

export function FreedomCard({ stats }: { stats: ReturnType<typeof freedom> }) {
  const [explaining, setExplaining] = useState(false)
  const { total, done, remaining, missing, percent, minutes, unestimated } = stats
  const pending = total - done
  const free = total === 0
  const title = free
    ? 'Día libre.'
    : !pending
      ? 'El resto del día es tuyo.'
      : pending === 1
        ? 'Queda una obligación.'
        : `Te quedan ${pending} obligaciones.`
  const count = total === 1 ? `${done} de 1 completada` : `${done} de ${total} completadas`
  return (
    <section
      className={`freedom-card ${!pending ? 'freedom-complete' : ''}`}
      aria-label="Tu libertad de hoy"
    >
      <div className="freedom-copy">
        <div className="freedom-label">
          <span className="eyebrow">
            <span className="live-dot" />
            TU LIBERTAD DE HOY
          </span>
          {pending > 0 && (
            <button
              className="icon-button"
              aria-label="Cómo se calcula tu libertad"
              onClick={() => setExplaining(true)}
            >
              <Info size={16} />
            </button>
          )}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2>{title}</h2>
          {free ? (
            <p>Hoy no tienes obligaciones planificadas.</p>
          ) : (
            <p className="freedom-load">
              <span>
                <CheckCircle2 size={15} />
                {count}
              </span>
              {remaining > 0 && (
                <span>
                  <Clock3 size={15} />
                  {minutesLabel(remaining)} aprox.
                </span>
              )}
              {missing > 0 && <span className="without-estimate">{missing} sin estimación</span>}
            </p>
          )}
          <div className="freedom-progress">
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Obligaciones completadas"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={free ? 'Día libre, sin obligaciones' : `${percent} %, ${count}`}
            >
              <span style={{ width: percent + '%' }} />
            </div>
            {free ? (
              <Leaf size={21} aria-hidden="true" />
            ) : (
              <strong aria-hidden="true">
                {percent}
                <span>%</span>
              </strong>
            )}
          </div>
          {!pending && !free && (
            <p className="freedom-invitation">
              <Coffee size={15} />
              Disfruta de tu tiempo.
            </p>
          )}
        </div>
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

      {explaining && (
        <Modal title="Tu barra de libertad" close={() => setExplaining(false)}>
          <div className="form-stack">
            <p>
              Solo cuentan las obligaciones de hoy. Las actividades opcionales, las subtareas y el
              tiempo real no cambian la barra.
            </p>
            {minutes > 0 && (
              <p>
                <strong>
                  Con estimación · {total - unestimated} de {total}
                </strong>
                <br />
                Has completado {minutesLabel(minutes - remaining)} de {minutesLabel(minutes)}{' '}
                previstos. Las tareas más largas pesan más.
              </p>
            )}
            {unestimated > 0 && (
              <p>
                <strong>
                  Sin estimación · {unestimated} de {total}
                </strong>
                <br />
                Has completado {unestimated - missing} de {unestimated}. Cada una cuenta por igual,
                sin sumar minutos.
              </p>
            )}
            {minutes > 0 && unestimated > 0 && (
              <p>
                Cada grupo ocupa una parte de la barra proporcional al número de obligaciones que
                contiene.
              </p>
            )}
          </div>
        </Modal>
      )}
    </section>
  )
}
