import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Check, Clock3, Pencil, Plus, X, Flag, CalendarDays, type LucideIcon } from 'lucide-react'
import { dayKey, formatDate, minutesLabel, type Task } from '../core/model'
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
export function TaskRow({
  task,
  edit,
  showDate = false,
}: {
  task: Task
  edit?: () => void
  showDate?: boolean
}) {
  const { toggleTask } = useStore()
  return (
    <div
      className={`task-row ${task.completedAt ? 'is-done' : ''} ${task.required ? 'required-task' : 'optional-task'}`}
    >
      <button
        className="task-check"
        role="checkbox"
        aria-checked={!!task.completedAt}
        aria-label={`Completar: ${task.title}`}
        onClick={() => toggleTask(task.id)}
      >
        <span className="check-box">{task.completedAt && <Check size={14} strokeWidth={3} />}</span>
      </button>
      <div className="task-copy">
        <span className="task-name">{task.title}</span>
        <div className="task-meta">
          {task.priority && (
            <span className="priority-label">
              <Flag size={12} />
              Prioridad
            </span>
          )}
          <span className="task-category">
            <span className={`category-dot ${task.category}`} />
            {task.category}
          </span>
          <span>
            <Clock3 size={12} />
            {minutesLabel(task.minutes)}
          </span>
          <span className={task.required ? 'required-label' : 'optional'}>
            {task.required ? 'Obligación' : 'Opcional'}
          </span>
          {showDate && (
            <span className={task.date < dayKey() && !task.completedAt ? 'past-date' : ''}>
              <CalendarDays size={12} />
              {task.date === dayKey()
                ? 'Hoy'
                : formatDate(task.date, { day: 'numeric', month: 'short' })}
            </span>
          )}
          {task.demo && <span className="example-label">Ejemplo</span>}
        </div>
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
