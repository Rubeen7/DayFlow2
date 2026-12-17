import { useState } from 'react'
import { Pin, Star, Plus, RefreshCw, Quote, PenLine, Compass } from 'lucide-react'
import { dayKey } from '../../core/model'
import { newId } from '../../core/id'
import { lookup, updatePersonal, type Personal, type Entry } from '../../core/wellness'
import { reminder, phrases, visions } from '../../core/purpose'
import { useStore } from '../../core/store'
import { Card, Modal, SectionTitle } from '../../ui/components'

export function DailyPhrase({ date, compact = false }: { date: string; compact?: boolean }) {
  const { data } = useStore()
  const [offset, next] = useState(0)
  const item = reminder(data, date, offset)
  if (!item) return null
  return (
    <section className={'daily-phrase' + (compact ? ' compact' : '')}>
      <div>
        <Quote size={17} />
        Mi porqué
        {item.hasNext && (
          <button className="icon-button" aria-label="Otra frase" onClick={() => next(offset + 1)}>
            <RefreshCw size={17} />
          </button>
        )}
      </div>
      <p aria-live="polite">{item.text}</p>
    </section>
  )
}

const names = { vision: 'La vida que quiero', avoid: 'La vida que quiero evitar' }
type Editable = Entry<'quote'> | Entry<'vision'> | Entry<'avoid'>
export function Purpose() {
  const { data, setData, whenSaved, notify } = useStore()
  const all = phrases(data).sort((a, b) => Number(b.favorite) - Number(a.favorite))
  const [editing, edit] = useState<Editable>()
  const [remove, ask] = useState(false)
  const config = lookup(data, 'rotation')
  const fixed = config?.pinned
  function close() {
    edit(undefined)
    ask(false)
  }
  async function save(...changes: (Personal | string)[]) {
    setData((d) => updatePersonal(d, ...changes))
    if (await whenSaved()) notify('Cambios guardados')
    if (editing) close()
  }
  const rotation = (daily: boolean, pinned?: string): Personal => ({
    kind: 'rotation',
    id: 'rotation',
    daily,
    ...(pinned ? { pinned } : {}),
  })
  function erase(q: Entry<'quote'>) {
    const change: Personal | string = q.id.startsWith('quote:base-')
      ? { ...q, text: '', favorite: false, hidden: true }
      : q.id
    void save(change, ...(fixed === q.id ? [rotation(false)] : []))
  }
  return (
    <div className="well-grid">
      <div className="stack">
        <DailyPhrase key={dayKey() + (fixed ?? String(config?.daily))} date={dayKey()} />
        {(['vision', 'avoid'] as const).map((kind) => {
          const row = lookup(data, kind) ?? { id: kind, kind, text: visions[kind] }
          return (
            <Card key={kind}>
              <SectionTitle
                title={names[kind]}
                icon={Compass}
                action={
                  <button
                    className="icon-button"
                    aria-label={'Editar ' + names[kind]}
                    onClick={() => edit(row)}
                  >
                    <PenLine size={17} />
                  </button>
                }
              />
              <p className="well-copy">{row.text || 'Escribe aquí cuando quieras.'}</p>
            </Card>
          )
        })}
      </div>
      <Card>
        <SectionTitle
          title="Mis frases"
          action={
            <button
              className="text-button"
              onClick={() =>
                edit({ id: 'quote:' + newId(), kind: 'quote', text: '', favorite: false })
              }
            >
              <Plus size={16} />
              Añadir frase
            </button>
          }
        />
        <label className="check-label">
          <input
            type="checkbox"
            checked={!!config?.daily}
            onChange={(e) => void save(rotation(e.target.checked))}
          />
          Rotación diaria
        </label>
        <p className="caption">
          Las favoritas aparecen primero. Al fijar una frase se pausa la rotación.
        </p>
        {all.map((q) => (
          <div className="phrase-row" key={q.id}>
            <button className="phrase-edit" onClick={() => edit(q)}>
              {q.text}
            </button>
            <button
              className="icon-button"
              aria-label={'Favorita: ' + q.text}
              aria-pressed={q.favorite}
              onClick={() => void save({ ...q, favorite: !q.favorite })}
            >
              <Star size={18} fill={q.favorite ? 'currentColor' : 'none'} />
            </button>
            <button
              className="icon-button"
              aria-label={'Fijar: ' + q.text}
              aria-pressed={fixed === q.id}
              onClick={() => void save(rotation(false, fixed === q.id ? undefined : q.id))}
            >
              <Pin size={18} fill={fixed === q.id ? 'currentColor' : 'none'} />
            </button>
          </div>
        ))}
        {!all.length && <p className="muted">No hay frases guardadas.</p>}
      </Card>
      {editing && (
        <Modal
          close={close}
          title={editing.kind === 'quote' ? 'Frase personal' : names[editing.kind]}
        >
          <form
            className="form-stack well-form"
            onSubmit={(e) => {
              e.preventDefault()
              const text = String(new FormData(e.currentTarget).get('text')).trim()
              if (text || editing.kind !== 'quote') void save({ ...editing, text })
            }}
          >
            <label>
              Texto personal
              <textarea
                name="text"
                defaultValue={editing.text}
                required={editing.kind === 'quote'}
                maxLength={editing.kind === 'quote' ? 500 : 10000}
                rows={editing.kind === 'quote' ? 4 : 9}
              />
            </label>
            <button className="button primary">Guardar cambios</button>
            {editing.kind === 'quote' && editing.text && (
              <button
                className="button danger"
                type="button"
                onClick={() => (remove ? erase(editing) : ask(true))}
              >
                {remove ? 'Confirmar eliminación' : 'Eliminar frase'}
              </button>
            )}
          </form>
        </Modal>
      )}
    </div>
  )
}
