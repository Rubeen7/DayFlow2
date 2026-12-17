import { useState } from 'react'
import { ArrowLeft, Moon, Plus, History, ChevronRight } from 'lucide-react'
import { useStore } from '../../core/store'
import { dayKey, formatDate, addDays } from '../../core/model'
import { lookup, records, updatePersonal, defaultTimes, energyLabels } from '../../core/wellness'
import { Card, SectionTitle, Modal } from '../../ui/components'
import { Hours } from './CheckIns'
import { Advice } from './Advice'
import { Trend } from './Trend'
import { Insights } from './Insights'
import { Reminders } from './Reminders'
const display = (hours?: number) =>
  hours === undefined ? 'Sin registro' : hours.toLocaleString('es-ES') + ' h'
export function Sleep() {
  const { data, setData, whenSaved, notify } = useStore()
  const today = dayKey()
  const [analysis, show] = useState(false)
  const [date, edit] = useState('')
  const [remove, ask] = useState(false)
  const current = lookup(data, 'sleep', date)
  const prefs = lookup(data, 'reminders') ?? defaultTimes
  const hours = lookup(data, 'sleep', today)?.hours
  const values = new Map(records(data, 'sleep').map((r) => [r.date, r.hours]))
  const am = new Map(records(data, 'morning').map((r) => [r.date, r.energy]))
  const pm = new Map(records(data, 'night').map((r) => [r.date, r.energy]))
  const dates = [...new Set([...values.keys(), ...am.keys(), ...pm.keys()])]
    .filter((d) => values.has(d) || am.get(d) || pm.get(d))
    .sort()
    .reverse()
  function close() {
    edit('')
    ask(false)
  }
  async function save(n?: number) {
    const id = 'sleep:' + date
    setData((d) => updatePersonal(d, n === undefined ? id : { kind: 'sleep', id, date, hours: n }))
    if (await whenSaved()) notify(n === undefined ? 'Registro eliminado' : 'Sueño guardado')
    close()
  }
  return (
    <div className="well sleep">
      <a href="#more" className="well-back">
        <ArrowLeft size={16} />
        Más
      </a>
      <header className="page-intro">
        <h1>
          Sueño y recuperación<span>.</span>
        </h1>
        <Reminders />
      </header>
      <nav className="well-nav" aria-label="Sueño">
        <button aria-pressed={!analysis} onClick={() => show(false)}>
          Descanso
        </button>
        <button aria-pressed={analysis} onClick={() => show(true)}>
          Análisis
        </button>
      </nav>
      {analysis ? (
        <Insights />
      ) : (
        <div className="well-grid">
          <div className="stack">
            <Card>
              <SectionTitle title="Al despertar hoy" icon={Moon} />
              <p className="sleep-hours">{display(hours)}</p>
              <button className="button primary" onClick={() => edit(today)}>
                <Plus size={16} />
                {hours === undefined ? 'Registrar sueño' : 'Editar sueño'}
              </button>
              <Trend
                title="Últimos 7 días"
                first={addDays(today, -6)}
                last={today}
                values={values}
                hours
              />
            </Card>
            <Card>
              <Advice />
              <form
                key={prefs.bedtime}
                className="well-date"
                onSubmit={(e) => {
                  e.preventDefault()
                  const bedtime = String(new FormData(e.currentTarget).get('bedtime') ?? '')
                  setData((d) => {
                    const base = lookup(d, 'reminders') ?? defaultTimes
                    const { bedtime: _old, ...rest } = base
                    return updatePersonal(d, {
                      ...rest,
                      id: 'reminders',
                      ...(bedtime ? { bedtime } : {}),
                    })
                  })
                  void whenSaved().then((ok) => {
                    if (ok) notify('Horario actualizado')
                  })
                }}
              >
                <label>
                  Hora habitual de acostarte (opcional)
                  <input type="time" name="bedtime" defaultValue={prefs.bedtime} />
                </label>
                <button className="button secondary">Guardar horario</button>
              </form>
            </Card>
          </div>
          <Card>
            <SectionTitle icon={History} title="Historial" />
            <p className="caption">
              Horas por fecha de despertar y energía de mañana y noche (1–5).
            </p>
            <button className="text-button" onClick={() => edit(addDays(today, -1))}>
              Registrar otra fecha
            </button>
            {!dates.length && <p className="muted">Todavía no hay registros.</p>}
            {dates.map((d) => (
              <button key={d} className="well-row" onClick={() => edit(d)}>
                <span>
                  <strong>
                    {formatDate(d, { dateStyle: 'medium' })} · {display(values.get(d))}
                  </strong>
                  <small>
                    {[am.get(d), pm.get(d)]
                      .map((v, i) => (i ? 'Noche: ' : 'Mañana: ') + (v ? energyLabels[v - 1] : '—'))
                      .join(' · ')}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </Card>
        </div>
      )}
      {date && (
        <Modal title="Registro de sueño" close={close}>
          <form
            className="form-stack well-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (date) void save(Number(new FormData(e.currentTarget).get('hours')))
            }}
          >
            <label>
              Fecha de despertar
              <input
                type="date"
                min="0001-01-01"
                max={today}
                required
                value={date}
                onChange={(e) => {
                  if (e.target.validity.valid) {
                    ask(false)
                    edit(e.target.value)
                  }
                }}
              />
            </label>
            <Hours key={date} initial={current?.hours} required />
            <button className="button primary">Guardar sueño</button>
            {current && (
              <button
                type="button"
                className="button danger"
                onClick={() => (remove ? void save() : ask(true))}
              >
                {remove ? 'Confirmar eliminación' : 'Eliminar sueño'}
              </button>
            )}
          </form>
        </Modal>
      )}
    </div>
  )
}
