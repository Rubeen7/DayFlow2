import { newId } from './id'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { useAccount } from '../features/account/Account'
import { dayKey, makeInitialData, originalPlan, type Task, type DayEvent } from './model'
import { loadData, saveData } from './storage'
type Store = ReturnType<typeof useStoreState>
const Context = createContext<Store | null>(null)
function useStoreState() {
  const repo = useAccount()?.repo
  const [initial] = useState(() => (repo ? { data: repo.data, error: null } : loadData()))
  const [data, updateData] = useState(initial.data)
  const latest = useRef(data),
    pending = useRef(0),
    failed = useRef(false)
  const writes = useRef(Promise.resolve())
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current || failed.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])
  function setData(action: SetStateAction<typeof data>) {
    if (failed.current) return
    const before = latest.current
    const after = typeof action === 'function' ? action(before) : action
    latest.current = after
    updateData(after)
    if (!repo) return
    pending.current++
    writes.current = writes.current
      .then(() => repo.edit(before, after))
      .catch(() => {
        failed.current = true
        setStorageError(
          'No se pudieron guardar cambios en este dispositivo. La edición está detenida: exporta una copia antes de cerrar.',
        )
      })
      .finally(() => {
        pending.current--
        if (!pending.current && !failed.current) {
          latest.current = repo.data
          updateData(repo.data)
        }
      })
  }
  const [storageError, setStorageError] = useState(initial.error)
  const [blocked, setBlocked] = useState(!!initial.error)
  const [toast, setToast] = useState('')
  const [undoTaskId, setUndoTaskId] = useState<string | null>(null)
  useEffect(
    () =>
      repo?.subscribe(() => {
        if (!pending.current && !failed.current) {
          latest.current = repo.data
          updateData(repo.data)
        }
      }),
    [repo],
  )
  useEffect(() => {
    if (blocked || repo) return
    // Persistence is an external system; report failures rather than silently losing changes.
    try {
      saveData(data)
      // eslint-disable-next-line react/set-state-in-effect
      setStorageError(null)
    } catch {
      // eslint-disable-next-line react/set-state-in-effect
      setStorageError(
        'El navegador no permite guardar los cambios. Exporta una copia desde Ajustes antes de salir.',
      )
    }
  }, [data, blocked, repo])
  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(() => {
      setToast('')
      setUndoTaskId(null)
    }, 8000)
    return () => clearTimeout(timeout)
  }, [toast, undoTaskId])
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme =
        data.settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : data.settings.theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [data.settings.theme])
  function toggleTask(id: string) {
    const task = data.tasks.find((t) => t.id === id)
    if (!task) return
    const pending = (task.subtasks ?? []).filter((s) => !s.done).length
    setUndoTaskId(task.completedAt ? null : id)
    setToast(
      task.completedAt
        ? 'Tarea pendiente de nuevo'
        : pending > 0
          ? `Tarea completada · +20 XP · Queda${pending === 1 ? '' : 'n'} ${pending} subtarea${pending === 1 ? '' : 's'} pendiente${pending === 1 ? '' : 's'}`
          : 'Tarea completada · +20 XP',
    )
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              taskVersion: 2,
              completedAt: t.completedAt ? undefined : new Date().toISOString(),
            }
          : t,
      ),
    }))
    if (data.settings.haptics && navigator.vibrate) navigator.vibrate(12)
  }
  function toggleSubtask(taskId: string, subtaskId: string) {
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === taskId && t.subtasks
          ? {
              ...t,
              taskVersion: 2,
              subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)),
            }
          : t,
      ),
    }))
  }
  function recordActualMinutes(taskId: string, actualMinutes?: number) {
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) => {
        if (t.id !== taskId) return t
        const next: Task = { ...t, taskVersion: 2 }
        if (actualMinutes === undefined) delete next.actualMinutes
        else next.actualMinutes = actualMinutes
        return next
      }),
    }))
    setToast(actualMinutes === undefined ? 'Tiempo real retirado' : 'Tiempo real guardado')
  }
  function rescheduleTask(taskId: string, nextDate: string) {
    const task = data.tasks.find((t) => t.id === taskId)
    if (!task) return
    const priorityFull =
      data.tasks.filter((t) => t.priority && t.date === nextDate && t.id !== taskId).length >= 3
    const droppedPriority = task.priority && priorityFull
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              taskVersion: 2,
              ...originalPlan(t, nextDate),
              date: nextDate,
              priority: t.priority && !priorityFull,
            }
          : t,
      ),
    }))
    setToast(
      droppedPriority
        ? 'Reprogramada · el destino ya tenía tres prioridades'
        : 'Tarea reprogramada',
    )
  }
  function undoCompletion() {
    if (!undoTaskId) return
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) => (t.id === undoTaskId ? { ...t, completedAt: undefined } : t)),
    }))
    setUndoTaskId(null)
    setToast('Completado deshecho')
  }
  function upsertTask(task: Task) {
    task = { ...task, taskVersion: 2 }
    setData((d) => ({
      ...d,
      tasks: d.tasks.some((t) => t.id === task.id)
        ? d.tasks.map((t) => (t.id === task.id ? task : t))
        : [...d.tasks, task],
    }))
    setToast('Tarea guardada')
  }
  function deleteTask(id: string) {
    setData((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }))
    setToast('Tarea eliminada')
  }
  function addEvent(event: DayEvent) {
    setData((d) => ({ ...d, events: [...d.events, event] }))
    setToast('Evento añadido a tu agenda')
  }
  function toggleWorkout(date: string) {
    setToast(
      data.workouts.includes(date)
        ? 'Entrenamiento desmarcado'
        : 'Entrenamiento registrado · +40 XP',
    )
    setData((d) => ({
      ...d,
      workouts: d.workouts.includes(date)
        ? d.workouts.filter((w) => w !== date)
        : [...d.workouts, date],
    }))
  }
  function completeFocus() {
    setData((d) =>
      d.focus
        ? {
            ...d,
            sessions: [
              ...d.sessions,
              { id: newId(), date: dayKey(), minutes: d.focus.total / 60, taskId: d.focus.taskId },
            ],
            focus: null,
          }
        : d,
    )
    setToast('Sesión completada. Ahora, una pausa para ti.')
  }
  function reset() {
    setBlocked(false)
    setStorageError(null)
    setData((d) => ({ ...makeInitialData(false), settings: d.settings }))
    setToast('Tu espacio está listo para empezar')
  }
  function clearDemo() {
    setData((d) => ({
      ...d,
      demo: false,
      tasks: d.tasks.filter((t) => !t.demo),
      events: d.events.filter((e) => !e.demo),
    }))
    setToast('Ejemplos retirados. Tus datos se conservan.')
  }
  const canActOnCompleted = !!undoTaskId && toast.startsWith('Tarea completada · +20 XP')
  return {
    data,
    setData,
    toggleTask,
    toggleSubtask,
    recordActualMinutes,
    rescheduleTask,
    upsertTask,
    deleteTask,
    addEvent,
    toggleWorkout,
    completeFocus,
    reset,
    clearDemo,
    storageError,
    toast,
    undoCompletion,
    canUndo: canActOnCompleted,
    completedTaskId: canActOnCompleted ? undoTaskId : null,
    notify: setToast,
  }
}
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useStoreState()}>{children}</Context.Provider>
}
// Store and provider are colocated intentionally; consumers share this single state boundary.
// eslint-disable-next-line react/only-export-components
export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('StoreProvider required')
  return store
}
