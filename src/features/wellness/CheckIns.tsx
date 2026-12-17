import { useState } from 'react'
import { Advice } from './Advice'
import { ChevronRight, Moon, Sun, CalendarDays } from 'lucide-react'
import { dayKey, formatDate } from '../../core/model'
import {
  energyLabels,
  lookup,
  moods,
  moodLabels,
  records,
  updatePersonal,
  type Answer,
  type Period,
  type Personal,
} from '../../core/wellness'
import { useStore } from '../../core/store'
import { Card, Modal, SectionTitle } from '../../ui/components'

const titles = { morning: 'Mañana', night: 'Noche' }
const scales = { energy: 'Energía', mood: 'Estado de ánimo', stress: 'Estrés', sadness: 'Tristeza' }
const numbers = ['1', '2', '3', '4', '5']
function Scale({
  name,
  value,
  onChange,
}: {
  name: Answer
  value?: number
  onChange: (n?: number) => void
}) {
  const labels = name === 'energy' ? energyLabels : name === 'mood' ? moodLabels : numbers
  return (
    <fieldset className="well-scale">
      <legend>
        {scales[name]} <span>{value ? labels[value - 1] : 'Opcional'}</span>
      </legend>
      <div>
        {labels.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-label={scales[name] + ': ' + label}
            aria-pressed={value === i + 1}
            onClick={() => onChange(value === i + 1 ? undefined : i + 1)}
          >
            {name === 'mood' ? (
              <span className="well-emoji">{moods[i]}</span>
            ) : name === 'energy' ? (
              <>
                <span className="well-bars">
                  {numbers.map((n, j) => (
                    <i key={n} style={{ height: 6 + j * 3, opacity: j <= i ? 1 : 0.2 }} />
                  ))}
                </span>
                {i + 1}
              </>
            ) : (
              i + 1
            )}
          </button>
        ))}
      </div>
      {name !== 'mood' && (
        <small>
          <span>
            {name === 'energy' ? labels[0] : name === 'sadness' ? 'Muy baja' : 'Muy bajo'}
          </span>
          <span>
            {name === 'energy' ? labels[4] : name === 'sadness' ? 'Muy alta' : 'Muy alto'}
          </span>
        </small>
      )}
    </fieldset>
  )
}

export function Hours({ initial, required = false }: { initial?: number; required?: boolean }) {
  return (
    <label>
      Horas dormidas
      <input
        type="number"
        step="0.01"
        min="0"
        max="24"
        name="hours"
        defaultValue={initial}
        required={required}
        placeholder="Ej. 7,5"
        inputMode="decimal"
      />
    </label>
  )
}

export function CheckEditor({
  period,
  date,
  close,
  afterMorning,
}: {
  period: Period
  date: string
  close: () => void
  afterMorning?: () => void
}) {
  const { data, setData, notify, whenSaved } = useStore()
  const existing = lookup(data, period, date)
  const sleep = lookup(data, 'sleep', date)
  const [answers, set] = useState<Partial<Record<Answer, number>>>({})
  const [reflectionText, write] = useState<string>()
  const [remove, ask] = useState(false)
  const morning = period === 'morning'
  const fields: Answer[] = morning ? ['energy'] : ['mood', 'energy', 'stress', 'sadness']
  const id = period + ':' + date
  const [saving, busy] = useState(false)
  async function finish(...changes: (Personal | string)[]) {
    if (saving) return
    busy(true)
    setData((d) => updatePersonal(d, ...changes))
    if (await whenSaved()) {
      notify('Registro actualizado')
      if (changes.some((c) => typeof c !== 'string' && c.kind === 'morning' && !c.skipped))
        afterMorning?.()
    }
    close()
  }
  return (
    <Modal title={'Check-in de ' + titles[period].toLowerCase()} close={close}>
      <form
        className="form-stack well-form"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          const hours = form.get('hours')
          const reflection = (reflectionText ?? existing?.reflection ?? '').trim()
          const values = Object.fromEntries(
            fields.flatMap((k) => {
              const n = k in answers ? answers[k] : existing?.[k]
              return n ? [[k, n]] : []
            }),
          )
          const changes: Personal[] = []
          if (hours !== null && hours !== '')
            changes.push({ kind: 'sleep', id: 'sleep:' + date, date, hours: Number(hours) })
          if (
            (!existing || existing.skipped) &&
            !changes.length &&
            !reflection &&
            !Object.keys(values).length
          ) {
            close()
            return
          }
          finish(
            { kind: period, id, date, ...values, ...(reflection ? { reflection } : {}) },
            ...changes,
          )
        }}
      >
        <p className="caption">
          {formatDate(date, { dateStyle: 'long' })} · Puedes dejar preguntas en blanco.
        </p>
        {morning && !sleep && <Hours />}
        {fields.map((k) => (
          <Scale
            key={k}
            name={k}
            value={k in answers ? answers[k] : existing?.[k]}
            onChange={(n) => set({ ...answers, [k]: n })}
          />
        ))}
        {!morning && (
          <label>
            Reflexión opcional
            <textarea
              rows={3}
              maxLength={10000}
              name="reflection"
              value={reflectionText ?? existing?.reflection ?? ''}
              onChange={(e) => write(e.target.value)}
              placeholder="¿Qué te gustaría recordar?"
            />
          </label>
        )}
        <button className="button primary">Guardar check-in</button>
        {existing && !existing.skipped ? (
          <button
            type="button"
            className="button danger"
            onClick={() => (remove ? finish(id) : ask(true))}
          >
            {remove ? 'Confirmar eliminación' : 'Eliminar check-in'}
          </button>
        ) : (
          <button
            className="text-button"
            type="button"
            onClick={() => finish({ id, kind: period, date, skipped: true })}
          >
            Omitir este registro
          </button>
        )}
      </form>
    </Modal>
  )
}

export function CheckIns() {
  const { data } = useStore()
  const today = dayKey()
  const [chosen, select] = useState('')
  const date = chosen || today
  const [edit, open] = useState<{ period: Period; date: string }>()
  const past = [...records(data, 'morning'), ...records(data, 'night')].sort(
    (a, b) => b.id.slice(-10).localeCompare(a.id.slice(-10)) || b.kind.localeCompare(a.kind),
  )
  return (
    <div className="well-grid">
      <Card>
        <SectionTitle title={date === today ? '¿Cómo estás hoy?' : 'Tu día'} icon={Sun} />
        <label className="well-date">
          Fecha del check-in
          <input
            type="date"
            min="0001-01-01"
            max={today}
            value={date}
            onChange={(e) => {
              if (e.target.validity.valid) select(e.target.value)
            }}
          />
        </label>
        {(['morning', 'night'] as const).map((period) => {
          const entry = lookup(data, period, date)
          const Icon = period === 'morning' ? Sun : Moon
          return (
            <button key={period} className="well-row" onClick={() => open({ period, date })}>
              <span className={'tile-icon ' + (period === 'morning' ? 'rose' : 'indigo')}>
                <Icon size={20} />
              </span>
              <span>
                <strong>{titles[period]}</strong>
                <small>
                  {entry?.skipped
                    ? 'Omitido · Abrir'
                    : entry
                      ? 'Registrado · Editar'
                      : period === 'morning'
                        ? 'Sueño y energía'
                        : 'Ánimo, energía y reflexión'}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          )
        })}
        {date === today &&
          lookup(data, 'morning', date) &&
          !lookup(data, 'morning', date)?.skipped && <Advice />}
      </Card>
      <Card>
        <SectionTitle title="Historial" icon={CalendarDays} />
        {!past.length && <p className="muted">Aquí podrás consultar y editar tus registros.</p>}
        {past.map((r) => (
          <button
            key={r.id}
            className="well-row"
            onClick={() => open({ period: r.kind, date: r.date })}
          >
            <span>
              <strong>
                {formatDate(r.date, { dateStyle: 'medium' })} · {titles[r.kind]}
              </strong>
              <small>
                {r.skipped
                  ? 'Omitido'
                  : [r.energy && energyLabels[r.energy - 1], r.mood && moods[r.mood - 1]]
                      .filter(Boolean)
                      .join(' · ') || 'Ver registro'}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </Card>
      {edit && <CheckEditor {...edit} close={() => open(undefined)} />}
    </div>
  )
}
