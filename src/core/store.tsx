import { newId } from './id'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { dayKey, makeInitialData, type Task, type DayEvent } from './model'
import { loadData, saveData } from './storage'
type Store = ReturnType<typeof useStoreState>
const Context = createContext<Store | null>(null)
function useStoreState() {
  const [initial] = useState(loadData)
  const [data, setData] = useState(initial.data)
  const [storageError, setStorageError] = useState(initial.error)
  const [blocked, setBlocked] = useState(!!initial.error)
  const [toast, setToast] = useState('')
  const [undoTaskId, setUndoTaskId] = useState<string | null>(null)
  useEffect(() => {
    if (blocked) return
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
  }, [data, blocked])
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
    setUndoTaskId(task.completedAt ? null : id)
    setToast(task.completedAt ? 'Tarea pendiente de nuevo' : 'Tarea completada · +20 XP')
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id
          ? { ...t, completedAt: t.completedAt ? undefined : new Date().toISOString() }
          : t,
      ),
    }))
    if (data.settings.haptics && navigator.vibrate) navigator.vibrate(12)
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
  return {
    data,
    setData,
    toggleTask,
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
    canUndo: !!undoTaskId && toast === 'Tarea completada · +20 XP',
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
