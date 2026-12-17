import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  Flag,
  GripVertical,
  Ellipsis,
  ListTodo,
  Plus,
} from 'lucide-react'
import { addDays, formatDate, minutesLabel, reschedulableTasks, type Task } from '../../core/model'
import { useStore } from '../../core/store'
import { Card, Empty, Modal, SectionTitle, TaskRow } from '../../ui/components'

export function PlanTasks({
  date,
  tasks,
  edit,
  add,
  drag,
  setDrag,
}: {
  date: string
  tasks: Task[]
  edit: (task: Task) => void
  add: () => void
  drag?: Task
  setDrag: (task?: Task) => void
}) {
  const { reorderTask, rescheduleTask, togglePriority } = useStore()
  const [expanded, setExpanded] = useState<string>()
  const [moving, setMoving] = useState<string>()
  const current = tasks.find((t) => t.id === moving)
  return (
    <Card className="agenda-tasks">
      <SectionTitle
        icon={ListTodo}
        title="Sin hora fija"
        action={
          <button className="text-button" onClick={add}>
            <Plus size={16} />
            Tarea
          </button>
        }
      />
      {tasks.length ? (
        tasks.map((task, index) => {
          const open = expanded === task.id
          const target = drag && drag.id !== task.id
          return (
            <div
              key={task.id}
              className={'plan-row' + (open ? ' opened' : '') + (target ? ' drop-row' : '')}
              onDragOver={(e) => {
                if (target) e.preventDefault()
              }}
              onDrop={(e) => {
                if (!target) return
                e.preventDefault()
                reorderTask(date, drag.id, index)
                setDrag()
              }}
            >
              <div className="plan-row-main">
                <TaskRow task={task} edit={() => edit(task)} />
                <button
                  className="icon-button plan-grip"
                  draggable
                  aria-label={'Organizar: ' + task.title}
                  aria-expanded={open}
                  title="Organizar o arrastrar"
                  onClick={() => setExpanded(open ? undefined : task.id)}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('application/x-dayflow-task', task.id)
                    setDrag(task)
                  }}
                  onDragEnd={() => setDrag()}
                >
                  <GripVertical className="drag-icon" size={19} />
                  <Ellipsis className="touch-icon" size={20} />
                </button>
              </div>
              {open && (
                <div className="plan-actions" role="group" aria-label={'Organizar ' + task.title}>
                  <button
                    className="icon-button"
                    disabled={!index}
                    aria-label={'Subir: ' + task.title}
                    onClick={() => reorderTask(date, task.id, index - 1)}
                  >
                    <ArrowUp size={17} />
                  </button>
                  <button
                    className="icon-button"
                    disabled={index === tasks.length - 1}
                    aria-label={'Bajar: ' + task.title}
                    onClick={() => reorderTask(date, task.id, index + 1)}
                  >
                    <ArrowDown size={17} />
                  </button>
                  <button
                    className="text-button"
                    aria-pressed={task.priority}
                    onClick={() => togglePriority(task)}
                  >
                    <Flag size={15} fill={task.priority ? 'currentColor' : 'none'} />
                    Prioridad
                  </button>
                  {task.seriesId ? (
                    <button className="text-button" onClick={() => edit(task)}>
                      Editar aparición
                    </button>
                  ) : (
                    <button className="text-button" onClick={() => setMoving(task.id)}>
                      <CalendarClock size={15} />
                      Mover
                    </button>
                  )}
                  {task.seriesId && (
                    <small>
                      El orden y la prioridad solo afectan a esta aparición. Para cambiar el
                      calendario, edita las futuras de la serie.
                    </small>
                  )}
                </div>
              )}
            </div>
          )
        })
      ) : (
        <Empty
          title="Sin tareas planificadas"
          text="Puedes dejar este día libre."
          action={
            <button className="text-button" onClick={add}>
              Planificar una tarea
            </button>
          }
        />
      )}
      {current && (
        <Modal title="Mover tarea" close={() => setMoving(undefined)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault()
              rescheduleTask(current.id, String(new FormData(e.currentTarget).get('date')))
              setMoving(undefined)
            }}
          >
            <strong>{current.title}</strong>
            <label>
              Nueva fecha prevista
              <input
                data-autofocus
                name="date"
                type="date"
                required
                min="0001-01-01"
                max="9999-12-31"
                defaultValue={addDays(date, 1)}
              />
            </label>
            {current.dueDate && (
              <p className="caption">
                Se conserva el límite del {formatDate(current.dueDate, { dateStyle: 'long' })}.
              </p>
            )}
            <button className="button primary" type="submit">
              Mover tarea
            </button>
          </form>
        </Modal>
      )}
    </Card>
  )
}

export function PlanningShelf({
  date,
  today,
  edit,
}: {
  date: string
  today: string
  edit: (t: Task) => void
}) {
  const { data, rescheduleTask } = useStore()
  const unplanned = data.tasks.filter((t) => !t.date && !t.completedAt)
  const overdue = reschedulableTasks(data.tasks, today).filter((t) => t.date !== date)
  const label = formatDate(date, { day: 'numeric', month: 'short' })
  return (
    <div className="plan-shelf">
      {[
        { title: 'Sin fecha', items: unplanned },
        { title: 'Pendientes de reprogramar', items: overdue },
      ].map(({ title, items }) => (
        <details key={title}>
          <summary>
            <ChevronDown size={16} />
            {title}
            <span>{items.length}</span>
          </summary>
          {items.length === 0 ? (
            <p className="caption">No hay tareas en este apartado.</p>
          ) : (
            items.map((t) => (
              <div className="shelf-item" key={t.id}>
                <button
                  className="shelf-edit"
                  aria-label={'Consultar: ' + t.title}
                  onClick={() => edit(t)}
                >
                  <strong>{t.title}</strong>
                  <span>
                    {[
                      t.required ? 'Obligación' : 'Opcional',
                      t.minutes ? minutesLabel(t.minutes) : 'Sin estimación',
                      t.date &&
                        'Prevista: ' + formatDate(t.date, { day: 'numeric', month: 'short' }),
                      t.dueDate &&
                        'Límite: ' + formatDate(t.dueDate, { day: 'numeric', month: 'short' }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </button>
                <button
                  className="text-button"
                  aria-label={'Asignar ' + t.title + ' al ' + label}
                  onClick={() => rescheduleTask(t.id, date)}
                >
                  <CalendarPlus size={16} />
                  {label}
                </button>
              </div>
            ))
          )}
        </details>
      ))}
    </div>
  )
}
