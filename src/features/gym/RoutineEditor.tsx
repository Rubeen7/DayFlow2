import { useState } from 'react'
import { ArrowUp, ArrowDown, Trash2, Plus } from 'lucide-react'
import { activePlan, changePlan, days, week } from '../../core/gym'
import { addDays, dayKey, type Exercise } from '../../core/model'
import { useStore } from '../../core/store'
import { Modal } from '../../ui/components'

export function RoutineEditor({ day, close }: { day: number; close: () => void }) {
  const [selected, select] = useState(day)
  return (
    <Modal title="Mi rutina semanal" close={close}>
      <label>
        Día de la semana
        <select value={selected} onChange={(e) => select(Number(e.target.value))}>
          {week.map((i) => (
            <option key={i} value={i}>
              {days[i]}
            </option>
          ))}
        </select>
      </label>
      <DayEditor key={selected} day={selected} close={close} />
    </Modal>
  )
}
function DayEditor({ day, close }: { day: number; close: () => void }) {
  const { data, setData, notify } = useStore()
  const current = activePlan(data, day, addDays(dayKey(), 1))
  const plan = current?.rest ? undefined : current
  const [items, setItems] = useState<Exercise[]>(plan?.exercises ?? [{ name: '', sets: '' }])
  const [confirm, setConfirm] = useState(false)
  function move(index: number, delta: number) {
    const copy = items.slice()
    copy.splice(index + delta, 0, ...copy.splice(index, 1))
    setItems(copy)
  }
  function save(value: Parameters<typeof changePlan>[2]) {
    setData((d) => changePlan(d, day, value))
    notify('Rutina actualizada')
    close()
  }
  return (
    <form
      className="form-stack routine-form"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        save({
          title: String(fields.get('title')).trim(),
          subtitle: String(fields.get('subtitle')).trim(),
          minutes: Number(fields.get('minutes')),
          exercises: items.map((x) => ({ name: x.name.trim(), sets: x.sets.trim() })),
        })
      }}
    >
      <p className="caption">
        Los cambios no afectan a sesiones anteriores.{' '}
        {data.demo && !data.routines?.length
          ? 'Tu primera rutina sustituye el plan de ejemplo.'
          : ''}
      </p>
      <label>
        Nombre del entrenamiento
        <input
          name="title"
          defaultValue={plan?.title}
          placeholder="Torso completo"
          maxLength={100}
          required
          pattern=".*\S.*"
        />
      </label>
      <label>
        Grupos musculares
        <input name="subtitle" defaultValue={plan?.subtitle} maxLength={200} />
      </label>
      <label>
        Duración (min)
        <input
          type="number"
          name="minutes"
          min="1"
          max="1440"
          defaultValue={plan?.minutes ?? 45}
          required
        />
      </label>
      {items.map((item, i) => (
        <div className="exercise-editor" key={i}>
          <label>
            Ejercicio {i + 1}
            <input
              required
              pattern=".*\S.*"
              maxLength={140}
              value={item.name}
              onChange={(e) =>
                setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
              }
            />
          </label>
          <label>
            Series × repeticiones
            <input
              placeholder="3 × 8-12"
              required
              pattern=".*\S.*"
              maxLength={60}
              value={item.sets}
              onChange={(e) =>
                setItems(items.map((x, j) => (j === i ? { ...x, sets: e.target.value } : x)))
              }
            />
          </label>
          <div>
            {[-1, 1].map((delta) => (
              <button
                type="button"
                className="icon-button"
                key={delta}
                disabled={!items[i + delta]}
                aria-label={(delta < 0 ? 'Subir ' : 'Bajar ') + (i + 1)}
                onClick={() => move(i, delta)}
              >
                {delta < 0 ? <ArrowUp size={17} /> : <ArrowDown size={17} />}
              </button>
            ))}
            <button
              type="button"
              className="icon-button"
              aria-label={'Quitar ejercicio ' + (i + 1)}
              onClick={() => setItems(items.filter((_, j) => i !== j))}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      ))}
      <button
        className="text-button"
        type="button"
        disabled={items.length >= 60}
        onClick={() => setItems([...items, { name: '', sets: '' }])}
      >
        <Plus size={16} />
        Añadir ejercicio
      </button>
      <button className="button primary" disabled={!items.length}>
        Guardar rutina
      </button>
      {plan && (
        <button
          type="button"
          className="button secondary"
          onClick={() => (confirm ? save(null) : setConfirm(true))}
        >
          {confirm ? 'Confirmar día de descanso' : 'Cambiar a descanso'}
        </button>
      )}
    </form>
  )
}
