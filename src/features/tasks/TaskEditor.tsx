import { newId } from '../../core/id'
import { useState, type SubmitEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { dayKey, type Task, type Category } from '../../core/model'
import { useStore } from '../../core/store'
import { Modal } from '../../ui/components'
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
  const [selectedDate, setDate] = useState(task?.date ?? date)
  const [minutes, setMinutes] = useState(task?.minutes ?? 25)
  const [category, setCategory] = useState<Category>(task?.category ?? 'Personal')
  const [required, setRequired] = useState(task?.required ?? true)
  const [priority, setPriority] = useState(task?.priority ?? false)
  const [deleting, setDeleting] = useState(false)
  const priorityFull =
    data.tasks.filter((t) => t.priority && t.date === selectedDate && t.id !== task?.id).length >= 3
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!title.trim()) return
    upsertTask({
      ...task,
      id: task?.id ?? newId(),
      title: title.trim(),
      date: selectedDate,
      minutes,
      category,
      required,
      priority: priority && !priorityFull,
      demo: false,
    })
    close()
  }
  return (
    <Modal title={task ? 'Editar tarea' : 'Nueva tarea'} close={close}>
      <form onSubmit={submit} className="form-stack">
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
            <input
              type="date"
              required
              value={selectedDate}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Duración estimada (min)
            <input
              type="number"
              min="1"
              max="720"
              required
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
        </div>
        <label>
          Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {['Personal', 'Estudios', 'Trabajo', 'Bienestar'].map((c) => (
              <option key={c}>{c}</option>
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
              {priorityFull
                ? 'Ya hay tres prioridades para este día.'
                : 'Menos cosas, más intención.'}
            </small>
          </span>
        </label>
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
