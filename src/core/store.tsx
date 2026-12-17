import { readGuest, saveGuest } from './sync/privateFiles'
import { recordWorkout } from './gym'
import { newId } from './id'
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useState,
  useRef,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { useAccount } from '../features/account/Account'
import { dayKey, makeInitialData, originalPlan, type Task, type DayEvent } from './model'
import {
  materializeToday,
  persistTask,
  priorityLimitReached,
  putSeries,
  tasksOn,
} from './recurrence'
import { reorderDay } from './planning'
import type { Series } from './model'
import { loadData, saveData } from './storage'
type Store = ReturnType<typeof useStoreState>
const Context = createContext<Store | null>(null)
function useStoreState() {
  const repo = useAccount()?.repo
  const [initial] = useState(() => (repo ? { data: repo.data, error: null } : loadData()))
  const [data, updateData] = useState(initial.data)
  const lastPublic = useRef('raw' in initial ? initial.raw : undefined)
  const [privateReady, ready] = useState(!!repo)
  const [storageError, setStorageError] = useState(initial.error)
  const latest = useRef(data),
    pending = useRef(0),
    failed = useRef(false)
  const writes = useRef(Promise.resolve())
  useEffect(() => {
    if (repo) return
    let active = true
    readGuest()
      .then((fields) => {
        if (!active) return
        latest.current = { ...latest.current, ...fields }
        updateData(latest.current)
        ready(true)
      })
      .catch(() => {
        if (active) {
          failed.current = true
          setStorageError('No se pudieron leer los datos privados. No se modificarán.')
          ready(true)
        }
      })
    return () => {
      active = false
    }
  }, [repo])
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
  const setData = useCallback(
    (action: SetStateAction<typeof data>) => {
      if (failed.current) return
      const before = latest.current
      const after = typeof action === 'function' ? action(before) : action
      if (before === after) return
      latest.current = after
      updateData(after)
      if (
        !repo &&
        before.wellness === after.wellness &&
        before.weights === after.weights &&
        before.photos === after.photos
      )
        return
      pending.current++
      writes.current = writes.current
        .then(async () => {
          if (repo) await repo.edit(before, after)
          else await saveGuest(before, after)
        })
        .catch(() => {
          failed.current = true
          setStorageError(
            'No se pudieron guardar cambios en este dispositivo. La edición está detenida: exporta una copia antes de cerrar.',
          )
        })
        .finally(() => {
          pending.current--
          if (repo && !pending.current && !failed.current) {
            latest.current = repo.data
            updateData(repo.data)
          }
        })
    },
    [repo],
  )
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
    if (!privateReady || blocked || repo || failed.current) return
    // Persistence is an external system; report failures rather than silently losing changes.
    try {
      lastPublic.current = saveData(data, lastPublic.current)
      // eslint-disable-next-line react/set-state-in-effect
      setStorageError(null)
    } catch {
      // eslint-disable-next-line react/set-state-in-effect
      setStorageError(
        'El navegador no permite guardar los cambios. Exporta una copia desde Ajustes antes de salir.',
      )
    }
  }, [data, blocked, repo, privateReady])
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
  // Solo materializamos el día abierto, también al recuperar la app o cambiar de fecha.
  const today = dayKey()
  useEffect(() => {
    const refresh = () => setData((d) => materializeToday(d))
    refresh()
    window.addEventListener('focus', refresh)
    const timer = setInterval(refresh, 30000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [today, data.series, setData])
  function saveSeries(series: Series, source?: Task) {
    setData((d) => putSeries(d, series, source))
    if (repo) {
      setToast('Guardando serie…')
      void writes.current.then(() =>
        setToast(failed.current ? 'No se pudo guardar la serie' : 'Serie guardada'),
      )
    } else setToast('Serie guardada')
  }
  function toggleTask(task: Task) {
    const id = task.id
    const pending = (task.subtasks ?? []).filter((s) => !s.done).length
    setUndoTaskId(task.completedAt ? null : id)
    setToast(
      task.completedAt
        ? 'Tarea pendiente de nuevo'
        : pending > 0
          ? `Tarea completada · +20 XP · Queda${pending === 1 ? '' : 'n'} ${pending} subtarea${pending === 1 ? '' : 's'} pendiente${pending === 1 ? '' : 's'}`
          : 'Tarea completada · +20 XP',
    )
    setData((d) =>
      persistTask(d, {
        ...task,
        completedAt: task.completedAt ? undefined : new Date().toISOString(),
      }),
    )
    if (data.settings.haptics && navigator.vibrate) navigator.vibrate(12)
  }
  function toggleSubtask(task: Task, subtaskId: string) {
    setData((d) =>
      persistTask(d, {
        ...task,
        subtasks: task.subtasks?.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)),
      }),
    )
  }
  function recordActualMinutes(taskId: string, actualMinutes?: number) {
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) => {
        if (t.id !== taskId) return t
        const next: Task = { ...t, taskVersion: t.seriesId ? 3 : 2 }
        delete next.generated
        if (actualMinutes === undefined) delete next.actualMinutes
        else next.actualMinutes = actualMinutes
        return next
      }),
    }))
    setToast(actualMinutes === undefined ? 'Tiempo real retirado' : 'Tiempo real guardado')
  }
  function reorderTask(date: string, id: string, target: number) {
    setData((d) => {
      const changes = reorderDay(tasksOn(d, date), id, target)
      return changes.reduce(persistTask, d)
    })
    setToast('Orden actualizado')
  }
  function togglePriority(task: Task) {
    if (!task.date) return
    const full = !task.priority && priorityLimitReached(data, task.date, task.id)
    if (full) {
      setToast('Ya hay tres prioridades para este día')
      return
    }
    setData((d) => persistTask(d, { ...task, priority: !task.priority }))
    setToast(task.priority ? 'Prioridad retirada' : 'Prioridad asignada')
  }
  function rescheduleTask(taskId: string, nextDate: string) {
    const task = data.tasks.find((t) => t.id === taskId)
    if (!task || task.seriesId || task.date === nextDate) return
    const priorityFull = priorityLimitReached(data, nextDate, taskId)
    const droppedPriority = task.priority && priorityFull
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              taskVersion: 2,
              planOrder: undefined,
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
    setData((d) => persistTask(d, task))
    setToast('Tarea guardada')
  }
  function deleteTask(task: Task) {
    setData((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== task.id),
      ...(task.seriesId ? { omitted: [...new Set([...(d.omitted ?? []), task.id])] } : {}),
    }))
    setToast(task.seriesId ? 'Aparición eliminada' : 'Tarea eliminada')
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
    setData((d) => recordWorkout(d, date))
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
    privateReady,
    whenSaved: () => writes.current.then(() => !failed.current),
    setData,
    toggleTask,
    toggleSubtask,
    recordActualMinutes,
    rescheduleTask,
    reorderTask,
    togglePriority,
    upsertTask,
    saveSeries,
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
  const store = useStoreState()
  return <Context.Provider value={store}>{store.privateReady ? children : null}</Context.Provider>
}
// Store and provider are colocated intentionally; consumers share this single state boundary.
// eslint-disable-next-line react/only-export-components
export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('StoreProvider required')
  return store
}
