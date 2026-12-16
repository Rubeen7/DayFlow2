import { newId } from '../../core/id'
import { useState, type SubmitEvent } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { dayKey, originalPlan, type Task, type Category, type Subtask } from '../../core/model'
import { useStore } from '../../core/store'
import { Modal, RichNotes } from '../../ui/components'
export function TaskEditor({
  task,
  close,
  date = dayKey(),
}: {
  task?: Task
  close: () => void
  date?: string
}) {
  const { upsertTask, deleteTask, data } = useStore()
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
    !selectedDate ||
    data.tasks.filter((t) => t.priority && t.date === selectedDate && t.id !== task?.id).length >= 3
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
      priority: !!selectedDate && priority && !priorityFull,
      demo: false,
      ...(task?.completedAt ? { completedAt: task.completedAt } : {}),
      ...(selectedDate ? { date: selectedDate } : {}),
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
    upsertTask(next)
    close()
  }
  return (
    <Modal title={task ? 'Editar tarea' : 'Nueva tarea'} close={close}>
      <form onSubmit={submit} className="form-stack task-editor">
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
        <div className="form-grid">
          <label>
            Planificada para
            <div className="input-with-clear">
              <input
                type="date"
                max="9999-12-31"
                aria-label="Planificada para"
                value={selectedDate}
                onChange={(e) => setDate(e.target.value)}
              />
              {selectedDate && (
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
            checked={!!selectedDate && priority && !priorityFull}
            onChange={(e) => setPriority(e.target.checked)}
          />
          <span>
            Una de mis tres prioridades
            <small>
              {!selectedDate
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
          <summary>Más detalles (fecha límite, tiempo real y notas)</summary>
          <div className="form-stack">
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
        <div className="modal-actions">
          {task && (
            <button
              type="button"
              className="button danger"
              onClick={() => {
                if (deleting) {
                  deleteTask(task.id)
                  close()
                } else setDeleting(true)
              }}
            >
              <Trash2 size={16} />
              {deleting ? 'Confirmar eliminación' : 'Eliminar'}
            </button>
          )}
          <button type="submit" className="button primary">
            {task ? 'Guardar cambios' : 'Crear tarea'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
