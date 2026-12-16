import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  Clock3,
  Pencil,
  Plus,
  X,
  Flag,
  CalendarDays,
  CalendarClock,
  ChevronDown,
  FileText,
  ListChecks,
  Repeat2,
  type LucideIcon,
} from 'lucide-react'
import {
  dayKey,
  formatDate,
  isDueOverdue,
  minutesLabel,
  subtaskStats,
  type Task,
} from '../core/model'
import { useStore } from '../core/store'
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}
export function SectionTitle({
  icon: Icon,
  title,
  action,
}: {
  icon?: LucideIcon
  title: string
  action?: ReactNode
}) {
  return (
    <div className="section-title">
      <h2>
        {Icon && <Icon size={18} aria-hidden="true" />}
        {title}
      </h2>
      {action}
    </div>
  )
}
export function Badge({ children, tone = 'violet' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>
}
export function Empty({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty-symbol">✧</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  )
}
export function RichNotes({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g)
  return (
    <p className="task-notes-text">
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  )
}
export function TaskRow({
  task,
  edit,
  showDate = false,
}: {
  task: Task
  edit?: () => void
  showDate?: boolean
}) {
  const { toggleTask, toggleSubtask } = useStore()
  const [expanded, setExpanded] = useState(false)
  const today = dayKey()
  const stats = subtaskStats(task)
  const overdueDue = isDueOverdue(task, today)
  const hasDetails = stats.total > 0 || !!task.notes?.trim()
  return (
    <div
      className={`task-row ${task.completedAt ? 'is-done' : ''} ${task.required ? 'required-task' : 'optional-task'}`}
    >
      <button
        className="task-check"
        role="checkbox"
        aria-checked={!!task.completedAt}
        aria-label={`Completar: ${task.title}`}
        onClick={() => toggleTask(task)}
      >
        <span className="check-box">{task.completedAt && <Check size={14} strokeWidth={3} />}</span>
      </button>
      <div className="task-copy">
        <span className="task-name">{task.title}</span>
        <div className="task-meta">
          {task.seriesId && (
            <span className="priority-label">
              <Repeat2 size={14} />
              Recurrente
            </span>
          )}
          {task.priority && (
            <span className="priority-label">
              <Flag size={12} />
              Prioridad
            </span>
          )}
          {task.category && (
            <span className="task-category">
              <span className={`category-dot ${task.category}`} />
              {task.category}
            </span>
          )}
          {task.minutes !== undefined && (
            <span>
              <Clock3 size={12} />
              {minutesLabel(task.minutes)}
            </span>
          )}
          {task.actualMinutes !== undefined && (
            <span>
              <Clock3 size={12} />
              Real: {minutesLabel(task.actualMinutes)}
            </span>
          )}
          <span className={task.required ? 'required-label' : 'optional'}>
            {task.required ? 'Obligación' : 'Opcional'}
          </span>
          {showDate && (
            <span
              className={task.date && task.date < today && !task.completedAt ? 'past-date' : ''}
            >
              <CalendarDays size={12} />
              {!task.date
                ? 'Sin fecha'
                : task.date === today
                  ? 'Hoy'
                  : formatDate(task.date, { day: 'numeric', month: 'short' })}
            </span>
          )}
          {showDate && task.originalDate && task.originalDate !== task.date && (
            <span>
              Original:{' '}
              {formatDate(task.originalDate, { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          )}
          {task.dueDate && (
            <span className={overdueDue ? 'overdue-due' : ''}>
              <CalendarClock size={12} />
              {overdueDue ? <span>Fecha límite vencida</span> : 'Límite: '}
              {task.dueDate === today
                ? 'Hoy'
                : formatDate(task.dueDate, { day: 'numeric', month: 'short' })}
            </span>
          )}
          {stats.total > 0 && (
            <span className="subtask-count">
              <ListChecks size={12} />
              {stats.done}/{stats.total} subtareas
            </span>
          )}
          {task.notes?.trim() && (
            <span>
              <FileText size={12} />
              Notas
            </span>
          )}
          {task.demo && <span className="example-label">Ejemplo</span>}
        </div>
        {stats.total > 0 && (
          <div
            className="subtask-progress"
            role="progressbar"
            aria-label={`Subtareas de ${task.title}`}
            aria-valuenow={stats.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${stats.percent}%` }} />
          </div>
        )}
        {hasDetails && (
          <button
            type="button"
            className="task-expand"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <ChevronDown size={14} className={expanded ? 'rotated' : ''} />
            {expanded
              ? 'Ocultar detalles'
              : stats.total > 0
                ? `Ver subtareas (${stats.done}/${stats.total})`
                : 'Ver notas'}
          </button>
        )}
        {expanded && (
          <div className="task-inline-details">
            {task.subtasks && task.subtasks.length > 0 && (
              <ul className="subtask-inline-list">
                {task.subtasks.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={s.done}
                      className={`subtask-inline-item ${s.done ? 'is-done' : ''}`}
                      onClick={() => toggleSubtask(task, s.id)}
                    >
                      <span className="check-box small">
                        {s.done && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span>{s.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {task.notes?.trim() && <RichNotes text={task.notes.trim()} />}
          </div>
        )}
      </div>
      {edit && (
        <button
          className="icon-button edit-task"
          aria-label={`Editar: ${task.title}`}
          onClick={edit}
        >
          <Pencil size={15} />
        </button>
      )}
    </div>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement as HTMLElement | null
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const viewport = window.visualViewport
    const fit = () => {
      if (dialog) {
        dialog.style.setProperty('--viewport-height', `${viewport?.height ?? window.innerHeight}px`)
        dialog.style.setProperty('--viewport-top', `${viewport?.offsetTop ?? 0}px`)
      }
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previousOverflow
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      previous?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return
        const controls = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            'button, input, select, textarea, a[href], [tabindex]',
          ),
        ).filter(
          (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0,
        )
        const first = controls[0]
        const last = controls.at(-1)
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }}
      onClick={(e) => {
        const bounds = e.currentTarget.getBoundingClientRect()
        if (
          e.target === e.currentTarget &&
          (e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom)
        )
          close()
      }}
    >
      <div className="modal-head">
        <h2 id={id}>{title}</h2>
        <button className="icon-button" onClick={close} aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function AddButton({
  onClick,
  children = 'Nueva tarea',
}: {
  onClick: () => void
  children?: ReactNode
}) {
  return (
    <button className="button primary" onClick={onClick}>
      <Plus size={17} />
      {children}
    </button>
  )
}
