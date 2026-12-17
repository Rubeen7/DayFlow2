import { useState } from 'react'
import { BookOpen, CloudSun, Plus, ChevronRight, Check, CalendarDays } from 'lucide-react'
import { Card, Modal, SectionTitle } from '../../ui/components'
import { dayKey, formatDate, addDays } from '../../core/model'
import { newId } from '../../core/id'
import { type Entry, records, updatePersonal } from '../../core/wellness'
import { useStore } from '../../core/store'

type Note = Entry<'concern'> | Entry<'journal'> | Entry<'night'>
const content = (note: Note) => (note.kind === 'night' ? (note.reflection ?? '') : note.text)
function Editor({ initial, close }: { initial: Note; close: () => void }) {
  const { data, setData, whenSaved, notify } = useStore()
  const [remove, ask] = useState(false)
  const [convert, action] = useState(false)
  const [text, write] = useState(content(initial))
  const concern = initial.kind === 'concern' ? initial : null
  const [review, change] = useState(concern?.review ?? '')
  const [resolved, resolve] = useState(concern?.resolved ?? false)
  const exists = data.wellness?.some((r) => r.id === initial.id)
  const linked = concern?.taskId && data.tasks.some((t) => t.id === concern.taskId)
  const [saving, busy] = useState(false)
  async function save(deleting: boolean, title?: string) {
    if (saving || (!deleting && !text.trim())) return
    busy(true)
    const taskId = title ? newId() : concern?.taskId
    setData((d) => {
      const value = text.trim()
      const latest = d.wellness?.find((r) => r.id === initial.id)
      const note = initial.kind === 'night' && latest?.kind === 'night' ? latest : initial
      let next
      if (note.kind === 'night') {
        const { reflection: _old, ...rest } = note
        next = updatePersonal(d, deleting ? rest : { ...rest, reflection: value })
      } else if (deleting) next = updatePersonal(d, note.id)
      else if (note.kind === 'journal') next = updatePersonal(d, { ...note, text: value })
      else
        next = updatePersonal(d, {
          kind: 'concern',
          date: note.date,
          id: note.id,
          text: value,
          resolved,
          ...(!resolved && review ? { review } : {}),
          ...(taskId ? { taskId } : {}),
        })
      if (title && taskId)
        next = {
          ...next,
          tasks: [...d.tasks, { id: taskId, title, priority: false, required: false }],
        }
      return next
    })
    if (await whenSaved())
      notify(
        deleting ? 'Texto eliminado' : title ? 'Actividad guardada en Tareas' : 'Texto guardado',
      )
    close()
  }
  return (
    <Modal
      title={
        convert
          ? 'Convertir en tarea'
          : concern
            ? 'Mente ligera'
            : initial.kind === 'night'
              ? 'Reflexión de la noche'
              : 'Entrada del diario'
      }
      close={close}
    >
      {convert ? (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault()
            const title = String(new FormData(e.currentTarget).get('title')).trim()
            if (title) void save(false, title)
          }}
        >
          <p>
            Solo el título que escribas aquí aparecerá en Tareas. Será una actividad opcional sin
            fecha.
          </p>
          <label>
            Título de la tarea
            <input name="title" required maxLength={140} pattern=".*\S.*" />
          </label>
          <button className="button primary" disabled={saving}>
            Crear tarea
          </button>
          <button className="text-button" type="button" onClick={() => action(false)}>
            Volver
          </button>
        </form>
      ) : (
        <div className="form-stack well-form">
          <label>
            {concern ? '¿Qué tienes en mente?' : 'Tu reflexión'}
            <textarea
              placeholder="Escribe con calma…"
              rows={6}
              maxLength={10000}
              value={text}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {concern && (
            <>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={resolved}
                  onChange={(e) => resolve(e.target.checked)}
                />
                Resuelta
              </label>
              {!resolved && (
                <div>
                  <label>
                    Revisar el día (opcional)
                    <input
                      type="date"
                      min="0001-01-01"
                      max="9999-12-31"
                      value={review}
                      onChange={(e) => {
                        if (e.target.validity.valid) change(e.target.value)
                      }}
                    />
                  </label>
                  <div className="well-actions">
                    <button className="text-button" onClick={() => change(addDays(dayKey(), 1))}>
                      Mañana
                    </button>
                    {review && (
                      <button className="text-button" onClick={() => change('')}>
                        Quitar fecha
                      </button>
                    )}
                  </div>
                </div>
              )}
              {linked ? (
                <p>Actividad creada en Tareas.</p>
              ) : (
                <button
                  className="button secondary"
                  disabled={!text.trim() || saving}
                  onClick={() => action(true)}
                >
                  Convertir en tarea
                </button>
              )}
            </>
          )}
          <button
            className="button primary"
            disabled={!text.trim() || saving}
            onClick={() => void save(false)}
          >
            Guardar texto
          </button>
          {exists && (
            <button
              className="button danger"
              disabled={saving}
              onClick={() => (remove ? void save(true) : ask(true))}
            >
              {remove ? 'Confirmar eliminación' : 'Eliminar texto'}
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}

export function Notes({ light = false }: { light?: boolean }) {
  const { data } = useStore()
  const [edit, open] = useState<Note>()
  const [query, search] = useState('')
  const today = dayKey()
  const list: Note[] = light
    ? records(data, 'concern')
    : [...records(data, 'journal'), ...records(data, 'night').filter((r) => !!r.reflection)]
  const results = list
    .filter((n) =>
      content(n).toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const due = (n: Note) => n.kind === 'concern' && !n.resolved && !!n.review && n.review <= today
  const waiting = results.filter(due)
  function item(n: Note) {
    return (
      <button key={n.id} className="well-row" onClick={() => open(n)}>
        <span>
          <small>
            {formatDate(n.date, { dateStyle: 'medium' })} ·{' '}
            {n.kind === 'night'
              ? 'Check-in nocturno'
              : n.kind === 'journal'
                ? 'Diario'
                : n.resolved
                  ? 'Resuelta'
                  : n.review
                    ? 'Revisar ' + formatDate(n.review, { dateStyle: 'medium' })
                    : 'Reflexión'}
          </small>
          <span className="well-excerpt">{content(n)}</span>
        </span>
        {n.kind === 'concern' && n.resolved ? <Check size={17} /> : <ChevronRight size={17} />}
      </button>
    )
  }
  const history = results.filter((n) => !due(n))
  return (
    <div className="well-grid">
      <div className="stack">
        <Card className="well-muted">
          <SectionTitle
            icon={light ? CloudSun : BookOpen}
            title={light ? 'Mente ligera' : 'Diario privado'}
          />
          <p>
            {light
              ? 'Puedes dejar aquí una preocupación, sin tener que hacer nada con ella.'
              : 'Tus entradas y reflexiones de la noche, en un solo lugar.'}
          </p>
          <button
            className="button primary"
            onClick={() =>
              open(
                light
                  ? {
                      kind: 'concern',
                      id: 'concern:' + newId(),
                      date: today,
                      text: '',
                      resolved: false,
                    }
                  : {
                      kind: 'journal',
                      id: 'journal:' + Date.now() + '-' + newId(),
                      date: today,
                      text: '',
                    },
              )
            }
          >
            <Plus size={16} />
            {light ? 'Escribir preocupación' : 'Nueva entrada'}
          </button>
        </Card>
        {!!waiting.length && (
          <Card>
            <SectionTitle icon={CalendarDays} title="Para revisar" />
            {waiting.map(item)}
          </Card>
        )}
      </div>
      <Card>
        <SectionTitle title="Historial" />
        <input
          className="well-search"
          type="search"
          aria-label="Buscar textos"
          placeholder="Buscar textos"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {history.length ? (
          history.map(item)
        ) : (
          <p className="muted">{query ? 'Sin coincidencias.' : 'Tus textos aparecerán aquí.'}</p>
        )}
      </Card>
      {edit && <Editor initial={edit} close={() => open(undefined)} />}
    </div>
  )
}
