import { useState } from 'react'
import { Bell, Moon, Sun } from 'lucide-react'
import { useStore } from '../../core/store'
import { Modal } from '../../ui/components'
import {
  defaultTimes,
  lookup,
  timeInMadrid,
  updatePersonal,
  type Period,
} from '../../core/wellness'
import { CheckEditor } from './CheckIns'
import { Advice } from './Advice'

export function CheckPrompt({ date, now }: { date: string; now: number }) {
  const { data } = useStore()
  const prefs = lookup(data, 'reminders') ?? defaultTimes
  // Conservar la fecha de apertura si cambia el día mientras se escribe.
  const [opened, open] = useState<{ period: Period; date: string }>()
  const [advice, show] = useState(false)
  const time = timeInMadrid(new Date(now))
  const due =
    prefs.nightOn && time >= prefs.night
      ? 'night'
      : prefs.morningOn && time >= prefs.morning && time < prefs.night
        ? 'morning'
        : undefined
  const showPrompt = due && !lookup(data, due, date)
  return (
    <>
      {showPrompt && (
        <button
          className="check-prompt"
          aria-label={'Abrir check-in de ' + (due === 'night' ? 'noche' : 'mañana')}
          onClick={() => open({ period: due, date })}
        >
          {due === 'morning' ? <Sun size={16} /> : <Moon size={16} />}Check-in
        </button>
      )}
      {opened && (
        <CheckEditor
          period={opened.period}
          date={opened.date}
          close={() => open(undefined)}
          afterMorning={() => show(opened.date === date)}
        />
      )}
      {advice && (
        <Modal title="Descanso de hoy" close={() => show(false)}>
          <Advice />
        </Modal>
      )}
    </>
  )
}

export function Reminders() {
  const { data, setData, whenSaved, notify } = useStore()
  const prefs = lookup(data, 'reminders') ?? defaultTimes
  const [opened, open] = useState(false)
  const [error, warn] = useState(false)
  function close() {
    open(false)
    warn(false)
  }
  return (
    <>
      <button
        className="icon-button"
        aria-label="Recordatorios de check-in"
        onClick={() => open(true)}
      >
        <Bell size={20} />
      </button>
      {opened && (
        <Modal title="Recordatorios" close={close}>
          <form
            className="form-stack well-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              const morning = String(form.get('morning')),
                night = String(form.get('night'))
              if (morning >= night) {
                warn(true)
                return
              }
              setData((d) =>
                updatePersonal(d, {
                  ...(lookup(d, 'reminders') ?? defaultTimes),
                  id: 'reminders',
                  morning,
                  night,
                  morningOn: form.has('morningOn'),
                  nightOn: form.has('nightOn'),
                }),
              )
              if (await whenSaved()) notify('Recordatorios guardados')
              close()
            }}
          >
            <p>
              Aparecen en Mi día al abrir la app. Hora de Madrid. No se envían notificaciones en
              segundo plano.
            </p>
            {(['morning', 'night'] as const).map((k) => {
              const label = k === 'morning' ? 'mañana' : 'noche'
              return (
                <div key={k}>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      name={k + 'On'}
                      defaultChecked={prefs[k === 'morning' ? 'morningOn' : 'nightOn']}
                    />
                    Recordar por la {label}
                  </label>
                  <label>
                    Hora de {label}
                    <input type="time" required name={k} defaultValue={prefs[k]} />
                  </label>
                </div>
              )
            })}
            {error && <p role="alert">La hora de mañana debe ser anterior a la de noche.</p>}
            <button className="button primary">Guardar recordatorios</button>
          </form>
        </Modal>
      )}
    </>
  )
}
