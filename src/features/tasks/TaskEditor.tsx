import { newId } from '../../core/id'
import { useState, type SubmitEvent } from 'react'
import { RepeatFields } from './SeriesControls'
import { nextDate, templateOf, priorityLimitReached } from '../../core/recurrence'
import { addDays, type Schedule, type Series } from '../../core/model'
import { Repeat2, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { dayKey, originalPlan, type Task, type Category, type Subtask } from '../../core/model'
import { useStore } from '../../core/store'
import { Modal, RichNotes } from '../../ui/components'
type EditorProps = { task?: Task; series?: Series; close: () => void; date?: string }
export function TaskEditor(props: EditorProps) {
  const { data } = useStore()
  const [whole, setWhole] = useState(false)
  const linked = data.series?.find((s) => s.id === props.task?.seriesId && s.status !== 'cancelled')
  const series = props.series ?? (whole ? linked : undefined)
  return (
    <TaskForm
      {...props}
      key={series?.id ?? 'single'}
      series={series}
      task={
        series ? { ...series.template, id: series.id, date: series.schedule.start } : props.task
      }
      switchScope={linked ? () => setWhole(!whole) : undefined}
    />
  )
}
function TaskForm({
  task,
  series,
  close,
  date = dayKey(),
  switchScope,
}: EditorProps & { switchScope?: () => void }) {
  const { upsertTask, deleteTask, data, saveSeries } = useStore()
  const [rule, setRule] = useState<Schedule | undefined>(series?.schedule)
  const [error, setError] = useState('')
  const [title, setTitle] = useState(task?.title ?? '')
  const [selectedDate, setDate] = useState(task ? (task.date ?? '') : date)
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '')
  const [minutes, setMinutes] = useState(task?.minutes !== undefined ? String(task.minutes) : '')
  const [actualMinutes, setActualMinutes] = useState(
    task?.actualMinutes !== undefined ? String(task.actualMinutes) : '',
  )
  const [category, setCategory] = useState<Category | ''>(task?.category ?? '')
  const [required, setRequired] = useState(task?.required ?? true)
  const [priority, setPriority] = useState(task?.priority ?? false)
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? [])
  const [newSubtask, setNewSubtask] = useState('')
  const [deleting, setDeleting] = useState(false)
  const priorityFull =
    !rule && (!selectedDate || priorityLimitReached(data, selectedDate, task?.id))
  const hasAdvanced = !!task?.dueDate || !!task?.notes?.trim() || task?.actualMinutes !== undefined
  const doneCount = subtasks.filter((s) => s.done).length
  const subtaskPercent = subtasks.length ? Math.round((doneCount / subtasks.length) * 100) : 0
  function addSubtask() {
    const trimmed = newSubtask.trim()
    if (!trimmed || subtasks.length >= 50) return
    setSubtasks((list) => [...list, { id: newId(), title: trimmed, done: false }])
    setNewSubtask('')
  }
  function moveSubtask(index: number, delta: -1 | 1) {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= subtasks.length) return
    setSubtasks((list) => {
      const copy = [...list]
      const [item] = copy.splice(index, 1)
      copy.splice(nextIndex, 0, item)
      return copy
    })
  }
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim()) return
    const cleanSubtasks = subtasks
      .map((s) => ({ ...s, title: s.title.trim() }))
      .filter((s) => s.title.length > 0)
    if (newSubtask.trim() && cleanSubtasks.length < 50)
      cleanSubtasks.push({ id: newId(), title: newSubtask.trim(), done: false })
    const parsedMinutes = minutes.trim() ? Number(minutes) : undefined
    const parsedActual = actualMinutes.trim() ? Number(actualMinutes) : undefined
    const next: Task = {
      id: task?.id ?? newId(),
      title: title.trim(),
      required,
      priority: priority && !priorityFull,
      ...(task?.seriesId ? { seriesId: task.seriesId, taskVersion: 3 } : {}),
      demo: false,
      ...(task?.completedAt ? { completedAt: task.completedAt } : {}),
      ...(selectedDate ? { date: selectedDate } : {}),
      ...(task?.planOrder && task.date === selectedDate ? { planOrder: task.planOrder } : {}),
      ...originalPlan(task, selectedDate || undefined),
      ...(dueDate ? { dueDate } : {}),
      ...(parsedMinutes !== undefined && Number.isInteger(parsedMinutes)
        ? { minutes: parsedMinutes }
        : {}),
      ...(parsedActual !== undefined && Number.isInteger(parsedActual)
        ? { actualMinutes: parsedActual }
        : {}),
      ...(category ? { category } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(cleanSubtasks.length ? { subtasks: cleanSubtasks } : {}),
    }
    if (rule) {
      if (rule.frequency === 'weekly' && !rule.weekdays.length) {
        setError('Elige al menos un día de la semana.')
        return
      }
      if (!nextDate(rule, dayKey())) {
        setError('Elige un periodo que incluya alguna repetición desde hoy.')
        return
      }
      const updated: Series = {
        id: series?.id ?? newId(),
        version: 1,
        status: series?.status ?? 'active',
        schedule: rule,
        template: templateOf(next),
      }
      saveSeries(updated, !series && task && !task.completedAt ? next : undefined)
    } else upsertTask(next)
    close()
  }
  return (
    <Modal
      title={
        series
          ? 'Editar serie'
          : task?.seriesId
            ? 'Editar aparición'
            : task
              ? 'Editar tarea'
              : 'Nueva tarea'
      }
      close={close}
    >
      <form onSubmit={submit} className="form-stack task-editor">
        {switchScope && (
          <div className="tabs scope-tabs">
            <button
              type="button"
              aria-pressed={!series}
              className={!series ? 'active' : ''}
              onClick={() => series && switchScope()}
            >
              Solo esta
            </button>
            <button
              type="button"
              aria-pressed={!!series}
              className={series ? 'active' : ''}
              onClick={() => !series && switchScope()}
            >
              Futuras de la serie
            </button>
          </div>
        )}
        {series && (
          <p className="caption">Los cambios no sustituyen las apariciones ya guardadas.</p>
        )}
        <label>
          ¿Qué quieres hacer?
          <input
            data-autofocus
            required
            maxLength={140}
            placeholder="Por ejemplo, preparar la entrega"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {!series && !task?.seriesId && (
          <button
            type="button"
            className="repeat-toggle"
            aria-pressed={!!rule}
            onClick={() => {
              setError('')
              setRule(
                rule
                  ? undefined
                  : {
                      frequency: 'daily',
                      start: task?.completedAt ? addDays(dayKey(), 1) : selectedDate || dayKey(),
                    },
              )
            }}
          >
            <Repeat2 size={17} />
            {rule ? 'Quitar repetición' : 'Repetir tarea'}
          </button>
        )}
        {rule && (
          <RepeatFields
            schedule={rule}
            change={(s) => {
              setRule(s)
              setError('')
            }}
          />
        )}
        {rule && task && !series && (
          <p className="caption">
            {task.completedAt
              ? 'La tarea completada no se modificará.'
              : 'La tarea actual pasará a ser la primera aparición, con sus avances.'}
          </p>
        )}
        <div className="form-grid">
          {!rule && (
            <label>
              Planificada para
              <div className="input-with-clear">
                <input
                  type="date"
                  max="9999-12-31"
                  aria-label="Planificada para"
                  disabled={!!task?.seriesId}
                  value={selectedDate}
                  onChange={(e) => setDate(e.target.value)}
                />
                {selectedDate && !task?.seriesId && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setDate('')
                      setPriority(false)
                    }}
                  >
                    Sin fecha
                  </button>
                )}
              </div>
            </label>
          )}
          <label>
            Duración estimada (min)
            <input
              type="number"
              min="1"
              max="720"
              placeholder="Opcional"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
        </div>
        <label>
          Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')}>
            <option value="">Sin categoría</option>
            {['Personal', 'Estudios', 'Trabajo', 'Bienestar'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
          <span>
            Es una obligación<small>Cuenta para tu barra de libertad.</small>
          </span>
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            disabled={priorityFull}
            checked={priority && !priorityFull}
            onChange={(e) => setPriority(e.target.checked)}
          />
          <span>
            Una de mis tres prioridades
            <small>
              {rule
                ? 'Se marcará solo cuando queden plazas.'
                : !selectedDate
                  ? 'Elige una fecha prevista para marcarla como prioridad.'
                  : priorityFull
                    ? 'Ya hay tres prioridades para este día.'
                    : 'Menos cosas, más intención.'}
            </small>
          </span>
        </label>
        <section className="subtasks-editor" aria-label="Subtareas">
          <div className="subtasks-header">
            <strong>Subtareas</strong>
            {subtasks.length > 0 && (
              <span>
                {doneCount}/{subtasks.length}
              </span>
            )}
          </div>
          {subtasks.length > 0 && (
            <div
              className="subtask-progress"
              role="progressbar"
              aria-label="Progreso de subtareas"
              aria-valuenow={subtaskPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${subtaskPercent}%` }} />
            </div>
          )}
          <div className="subtask-add-row">
            <input
              aria-label="Nueva subtarea"
              disabled={subtasks.length >= 50}
              placeholder="Añadir paso o subtarea…"
              maxLength={140}
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addSubtask()
                }
              }}
            />
            <button
              type="button"
              className="button secondary"
              disabled={!newSubtask.trim() || subtasks.length >= 50}
              onClick={addSubtask}
            >
              <Plus size={16} />
              Añadir
            </button>
          </div>
          {subtasks.length > 0 && (
            <ul className="subtask-edit-list">
              {subtasks.map((s, index) => (
                <li key={s.id} className="subtask-edit-item">
                  <input
                    type="checkbox"
                    aria-label={`Completar subtarea: ${s.title}`}
                    disabled={!!rule && (!task || !!series || !!task.completedAt)}
                    checked={s.done}
                    onChange={(e) =>
                      setSubtasks((list) =>
                        list.map((item) =>
                          item.id === s.id ? { ...item, done: e.target.checked } : item,
                        ),
                      )
                    }
                  />
                  <input
                    aria-label={`Editar subtarea ${index + 1}`}
                    maxLength={140}
                    value={s.title}
                    onChange={(e) =>
                      setSubtasks((list) =>
                        list.map((item) =>
                          item.id === s.id ? { ...item, title: e.target.value } : item,
                        ),
                      )
                    }
                  />
                  <div className="subtask-edit-actions">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Subir subtarea: ${s.title}`}
                      disabled={index === 0}
                      onClick={() => moveSubtask(index, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Bajar subtarea: ${s.title}`}
                      disabled={index === subtasks.length - 1}
                      onClick={() => moveSubtask(index, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Eliminar subtarea: ${s.title}`}
                      onClick={() => setSubtasks((list) => list.filter((item) => item.id !== s.id))}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <details className="editor-details" open={hasAdvanced}>
          <summary>
            {rule ? 'Notas de la serie' : 'Más detalles (fecha límite, tiempo real y notas)'}
          </summary>
          <div className="form-stack">
            {!rule && (
              <div className="form-grid">
                <label>
                  Fecha límite
                  <div className="input-with-clear">
                    <input
                      type="date"
                      max="9999-12-31"
                      aria-label="Fecha límite"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                    {dueDate && (
                      <button type="button" className="text-button" onClick={() => setDueDate('')}>
                        Quitar
                      </button>
                    )}
                  </div>
                </label>
                <label>
                  Tiempo real empleado (min)
                  <input
                    type="number"
                    min="0"
                    max="1440"
                    placeholder="Opcional"
                    value={actualMinutes}
                    onChange={(e) => setActualMinutes(e.target.value)}
                  />
                </label>
              </div>
            )}
            <label>
              Notas
              <textarea
                rows={3}
                maxLength={2000}
                placeholder="Notas breves o enlaces (https://...)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            {/https?:\/\/[^\s]+/.test(notes) && (
              <div className="notes-preview">
                <small>Enlaces en notas:</small>
                <RichNotes text={notes} />
              </div>
            )}
          </div>
        </details>
        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          {task && !rule && (
            <button
              type="button"
              className="button danger"
              onClick={() => {
                if (deleting) {
                  deleteTask(task)
                  close()
                } else setDeleting(true)
              }}
            >
              <Trash2 size={16} />
              {deleting
                ? 'Confirmar eliminación'
                : task.seriesId
                  ? 'Eliminar aparición'
                  : 'Eliminar'}
            </button>
          )}
          <button type="submit" className="button primary">
            {rule
              ? series
                ? 'Guardar serie'
                : 'Crear serie'
              : task
                ? 'Guardar cambios'
                : 'Crear tarea'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
