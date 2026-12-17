import { Mind } from './features/wellness/Mind'
import { Sleep } from './features/wellness/Sleep'
import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Dumbbell,
  Grid2X2,
  Leaf,
  ListTodo,
  Moon,
  Sun,
  SunMedium,
  Timer,
} from 'lucide-react'
import { type Route, type Task, earnedXp } from './core/model'
import { StoreProvider, useStore } from './core/store'
import { AddButton, Modal } from './ui/components'
import { Today } from './features/today/Today'
import { Tasks } from './features/tasks/Tasks'
import { TaskEditor } from './features/tasks/TaskEditor'
import { Calendar } from './features/calendar/Calendar'
import { Gym } from './features/gym/Gym'
import { More } from './features/more/More'
import { Focus } from './features/focus/Focus'
import { AccountBoundary, useAccount } from './features/account/Account'
const navigation = [
  { id: 'today', label: 'Mi día', icon: SunMedium },
  { id: 'tasks', label: 'Tareas', icon: ListTodo },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'gym', label: 'Gimnasio', icon: Dumbbell },
  { id: 'more', label: 'Más', icon: Grid2X2 },
] as const
function initialRoute(): Route {
  const hash = location.hash.slice(1)
  return hash === 'sleep' || hash === 'mind' || navigation.some((n) => n.id === hash)
    ? (hash as Route)
    : 'today'
}
function DayFlow() {
  const {
    data,
    setData,
    toast,
    storageError,
    canUndo,
    completedTaskId,
    recordActualMinutes,
    undoCompletion,
  } = useStore()
  const account = useAccount()
  const [, refreshAccount] = useState(0)
  const [route, setRoute] = useState<Route>(initialRoute)
  const active = route === 'mind' || route === 'sleep' ? 'more' : route
  const heading =
    route === 'sleep'
      ? 'Sueño y recuperación'
      : route === 'mind'
        ? 'Mente'
        : navigation.find((n) => n.id === active)?.label
  const [editor, setEditor] = useState<Task | 'new' | null>(null)
  const [timePromptId, setTimePromptId] = useState<string | null>(null)
  const [actualInput, setActualInput] = useState('')
  const [focusing, setFocusing] = useState(false)
  const [focusMinutes, setFocusMinutes] = useState(25)
  const [obligationFilter, setObligationFilter] = useState<'Sin fecha' | 'Pendientes'>()
  const [taskDate, setTaskDate] = useState<string | undefined>()
  const [help, setHelp] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => account?.repo?.subscribe(() => refreshAccount((v) => v + 1)), [account?.repo])
  useEffect(() => {
    const change = () => {
      const next = initialRoute()
      if (next !== 'calendar') setTaskDate(undefined)
      setRoute(next)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.title = `${heading} · DayFlow`
    window.scrollTo(0, 0)
  }, [route, heading])
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(id)
  }, [])
  function navigate(next: Route, obligations?: 'Sin fecha' | 'Pendientes') {
    setObligationFilter(obligations)
    location.hash = next
    setRoute(next)
    requestAnimationFrame(() => mainRef.current?.focus())
  }
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          mainRef.current?.focus()
          mainRef.current?.scrollIntoView()
        }}
      >
        Saltar al contenido
      </a>
      <aside className="sidebar">
        <a href="#today" className="brand">
          <span className="brand-mark">
            <Leaf size={22} strokeWidth={2} />
          </span>
          dayflow<span className="brand-period">.</span>
        </a>
        <span className="sidebar-label">TU ESPACIO PERSONAL</span>
        <nav aria-label="Navegación principal">
          {navigation.map((n) => (
            <button
              key={n.id}
              onClick={() => navigate(n.id)}
              className={`nav-item ${active === n.id ? 'active' : ''}`}
              aria-current={active === n.id ? 'page' : undefined}
            >
              <n.icon size={20} />
              <span>{n.label}</span>
              {active === n.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-mantra">
            <span>✧</span>
            <p>
              Haz espacio para
              <br />
              <strong>lo que te hace bien.</strong>
            </p>
            <div className="mantra-line" />
          </div>
          <button className="profile" onClick={() => navigate('more')}>
            <span className="avatar">
              {data.settings.name ? data.settings.name.slice(0, 1).toUpperCase() : 'T'}
            </span>
            <span>
              <strong>{data.settings.name || 'Tu espacio'}</strong>
              <small>Nivel {Math.floor(earnedXp(data) / 200) + 1} · A tu ritmo</small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Mi espacio</span>
            <ChevronRight size={14} />
            <strong>{heading}</strong>
          </div>
          <a href="#today" className="brand mobile-brand">
            <span className="brand-mark">
              <Leaf size={19} />
            </span>
            dayflow.
          </a>
          <div className="topbar-actions">
            <button
              className={`button focus-shortcut ${data.focus ? 'session-active' : ''}`}
              aria-label="Abrir concentración"
              onClick={() => {
                setFocusMinutes(25)
                setFocusing(true)
              }}
            >
              <Timer size={18} />
              <span>{data.focus ? 'Mi sesión' : 'Concentración'}</span>
            </button>
            <span className="local-indicator">
              <span />
              {storageError
                ? 'Guardado no disponible'
                : !account?.repo
                  ? 'Datos en este dispositivo'
                  : Object.keys(account.repo.state.conflicts).length > 0
                    ? 'Conflicto pendiente'
                    : account.repo.syncing
                      ? 'Sincronizando…'
                      : !account.online
                        ? 'Sin conexión · copia local'
                        : !account.verified
                          ? 'Copia local · sin verificar'
                          : account.repo.error
                            ? 'Error de sincronización'
                            : account.repo.state.outbox.length > 0
                              ? `${account.repo.state.outbox.length} cambios pendientes`
                              : 'Cuenta sincronizada'}
            </span>
            <button
              className="icon-button theme-toggle"
              aria-label="Cambiar tema"
              onClick={() =>
                setData((d) => ({
                  ...d,
                  settings: {
                    ...d.settings,
                    theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark',
                  },
                }))
              }
            >
              <Sun className="sun-icon" size={18} />
              <Moon className="moon-icon" size={18} />
            </button>
            <button
              className="icon-button help-button"
              aria-label="Ayuda de DayFlow"
              onClick={() => setHelp(true)}
            >
              <CircleHelp size={18} />
            </button>
            <AddButton onClick={() => setEditor('new')} />
          </div>
        </header>
        {storageError && (
          <div role="alert" className="storage-error">
            {storageError}{' '}
            <button className="text-button" onClick={() => navigate('more')}>
              Abrir Ajustes
            </button>
          </div>
        )}
        <main id="main" ref={mainRef} tabIndex={-1}>
          <div className="page-transition" key={route}>
            {route === 'today' ? (
              <Today
                now={now}
                navigate={navigate}
                edit={setEditor}
                add={() => setEditor('new')}
                focus={(minutes = 25) => {
                  setFocusMinutes(minutes)
                  setFocusing(true)
                }}
              />
            ) : route === 'tasks' ? (
              <Tasks edit={setEditor} obligationFilter={obligationFilter} />
            ) : route === 'calendar' ? (
              <Calendar
                edit={setEditor}
                selected={taskDate}
                setSelected={setTaskDate}
                add={() => setEditor('new')}
              />
            ) : route === 'gym' ? (
              <Gym />
            ) : route === 'sleep' ? (
              <Sleep />
            ) : route === 'mind' ? (
              <Mind />
            ) : (
              <More />
            )}
          </div>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Navegación móvil">
        {navigation.map((n) => (
          <button
            key={n.id}
            onClick={() => navigate(n.id)}
            aria-current={active === n.id ? 'page' : undefined}
            className={active === n.id ? 'active' : ''}
          >
            <n.icon size={21} />
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          <span>{toast}</span>
          {completedTaskId && (
            <button
              onClick={() => {
                const current = data.tasks.find((t) => t.id === completedTaskId)
                setActualInput(
                  current?.actualMinutes !== undefined ? String(current.actualMinutes) : '',
                )
                setTimePromptId(completedTaskId)
              }}
            >
              Anotar tiempo
            </button>
          )}
          {canUndo && <button onClick={undoCompletion}>Deshacer</button>}
        </div>
      )}
      {timePromptId && (
        <Modal title="Tiempo real empleado" close={() => setTimePromptId(null)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const parsed = actualInput.trim() ? Number(actualInput) : undefined
              if (
                parsed !== undefined &&
                (!Number.isInteger(parsed) || parsed < 0 || parsed > 1440)
              )
                return
              recordActualMinutes(timePromptId, parsed)
              setTimePromptId(null)
            }}
          >
            <p className="muted">
              Opcional: registra cuántos minutos te llevó. Puedes omitirlo o editarlo después.
            </p>
            <label>
              Minutos empleados (opcional)
              <input
                data-autofocus
                type="number"
                min="0"
                max="1440"
                placeholder="Ej. 20"
                value={actualInput}
                onChange={(e) => setActualInput(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setTimePromptId(null)}
              >
                Omitir
              </button>
              <button type="submit" className="button primary">
                Guardar tiempo
              </button>
            </div>
          </form>
        </Modal>
      )}
      {editor && (
        <TaskEditor
          date={route === 'calendar' ? taskDate : undefined}
          task={editor === 'new' ? undefined : editor}
          close={() => setEditor(null)}
        />
      )}
      {focusing && <Focus initialMinutes={focusMinutes} close={() => setFocusing(false)} />}
      {help && (
        <Modal title="Bienvenido a tu espacio" close={() => setHelp(false)}>
          <div className="form-stack">
            <p>
              DayFlow te ayuda a cumplir con lo importante y disfrutar del resto. No necesitas
              llenar tu día para que cuente.
            </p>
            <p>
              <strong>Empieza pequeño:</strong> crea una tarea, elige hasta tres prioridades y marca
              lo que completes. Tu barra de libertad refleja solo las obligaciones de hoy.
            </p>
            <p>
              Para instalar en iPhone, abre la aplicación mediante HTTPS en Safari y elige Compartir
              → Añadir a pantalla de inicio. Configura tu cuenta en Datos y sincronización para
              compartir registros entre dispositivos. El espacio local no se importa
              automáticamente.
            </p>
            <button className="button primary" onClick={() => setHelp(false)}>
              Vamos, a mi ritmo
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
export default function App() {
  return (
    <AccountBoundary>
      <StoreProvider>
        <DayFlow />
      </StoreProvider>
    </AccountBoundary>
  )
}
