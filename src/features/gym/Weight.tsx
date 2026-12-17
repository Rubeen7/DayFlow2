import { useState } from 'react'
import { Plus, Pencil, Scale, History } from 'lucide-react'
import { newId } from '../../core/id'
import { dayKey, formatDate, type Measurement } from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Modal, SectionTitle } from '../../ui/components'
const kg = (n: number, sign = false) =>
  n.toLocaleString('es-ES', {
    maximumFractionDigits: 2,
    signDisplay: sign ? 'exceptZero' : 'auto',
  }) + ' kg'
const short = (date: string) =>
  formatDate(date, { day: 'numeric', month: 'short', year: '2-digit' })
function Chart({ list }: { list: Measurement[] }) {
  const values = list.map((m) => m.kg),
    min = Math.min(...values),
    max = Math.max(...values)
  const dates = list.map((m) => Date.parse(m.date + 'T12:00:00Z'))
  const range = dates.at(-1)! - dates[0]
  const points = values.map((v, i) => ({
    x: 16 + 328 * (range ? (dates[i] - dates[0]) / range : i / (list.length - 1)),
    y: max === min ? 80 : 140 - (120 * (v - min)) / (max - min),
  }))
  const path = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  return (
    <figure className="weight-chart">
      <svg
        viewBox="0 0 360 160"
        role="img"
        aria-label={'Evolución del peso: de ' + kg(values[0]) + ' a ' + kg(values.at(-1)!)}
      >
        {[20, 80, 140].map((y) => (
          <path
            key={y}
            d={'M16 ' + y + 'h328'}
            stroke="var(--control-border)"
            strokeDasharray="2 5"
            opacity=".45"
          />
        ))}
        <path d={path + ' V155 H16 Z'} fill="currentColor" opacity=".09" />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        {points.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === list.length - 1 ? 5 : 3.5}
            fill="var(--surface)"
            stroke="currentColor"
            strokeWidth="2"
          >
            <title>{short(list[i].date) + ' · ' + kg(values[i])}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        <span>{short(list[0].date)}</span>
        <span>{short(list.at(-1)!.date)}</span>
      </figcaption>
    </figure>
  )
}
export function Weight() {
  const { data, setData, notify } = useStore()
  const [editing, edit] = useState<Measurement | 'new'>()
  const [deleting, confirm] = useState(false)
  const current = editing === 'new' ? undefined : editing
  const list = [...(data.weights ?? [])].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  )
  const last = list.at(-1),
    prev = list.at(-2)
  function close() {
    edit(undefined)
    confirm(false)
  }
  function save(m?: Measurement) {
    setData((d) => ({
      ...d,
      weights: [...(d.weights ?? []).filter((w) => w.id !== current?.id), ...(m ? [m] : [])],
    }))
    notify(m ? 'Medición guardada' : 'Medición eliminada')
    close()
  }
  return (
    <div className="gym-layout">
      <Card>
        <SectionTitle title="Peso corporal" icon={Scale} />
        {last ? (
          <>
            <p className="weight-now">{kg(last.kg)}</p>
            <p className="caption">Último registro · {short(last.date)}</p>
            {prev ? (
              <>
                <Chart list={list} />
                <div className="weight-changes">
                  <span>
                    Desde la anterior<strong>{kg(last.kg - prev.kg, true)}</strong>
                  </span>
                  <span>
                    Desde el inicio<strong>{kg(last.kg - list[0].kg, true)}</strong>
                  </span>
                </div>
              </>
            ) : (
              <p className="muted">La gráfica aparecerá con la segunda medición.</p>
            )}
          </>
        ) : (
          <p className="muted">Registra tu peso a tu ritmo, por ejemplo una vez a la semana.</p>
        )}
        <button className="button primary full weight-add" onClick={() => edit('new')}>
          <Plus size={16} />
          Registrar peso
        </button>
      </Card>
      <Card>
        <SectionTitle title="Historial" icon={History} />
        {!last && <p className="muted">Sin mediciones todavía.</p>}
        <div className="history-group">
          {list
            .slice()
            .reverse()
            .map((m) => (
              <button key={m.id} onClick={() => edit(m)}>
                <span>{formatDate(m.date, { dateStyle: 'medium' })}</span>
                <strong>{kg(m.kg)}</strong>
                <Pencil size={16} />
              </button>
            ))}
        </div>
      </Card>
      {editing && (
        <Modal title={current ? 'Editar medición' : 'Registrar peso'} close={close}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              save({
                gymVersion: 1,
                // Mantener el orden de registro si hay varias mediciones en una fecha.
                id: current?.id ?? Date.now() + ':' + newId(),
                date: String(f.get('date')),
                kg: Number(f.get('kg')),
              })
            }}
          >
            <label>
              Peso (kg)
              <input
                name="kg"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="1000"
                required
                defaultValue={current?.kg}
              />
            </label>
            <label>
              Fecha de medición
              <input
                name="date"
                type="date"
                min="0001-01-01"
                max={dayKey()}
                defaultValue={current?.date ?? dayKey()}
                required
              />
            </label>
            <button className="button primary">Guardar medición</button>
            {current && (
              <button
                type="button"
                className="button danger"
                onClick={() => (deleting ? save() : confirm(true))}
              >
                {deleting ? 'Confirmar eliminación' : 'Eliminar medición'}
              </button>
            )}
          </form>
        </Modal>
      )}
    </div>
  )
}
