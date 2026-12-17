import { useAccount } from '../account/Account'
import { exportBackup } from '../../core/sync/backup'
import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Download,
  Folder,
  Heart,
  Leaf,
  LockKeyhole,
  Moon,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  Monitor,
  Sun,
  ChevronRight,
  Trophy,
  TrendingUp,
} from 'lucide-react'
import { dayKey, type Theme } from '../../core/model'
import { useStore } from '../../core/store'
import { STORAGE_KEY } from '../../core/storage'
import { Badge, Modal, SectionTitle } from '../../ui/components'
import { LevelProgress } from '../../ui/LevelProgress'
import { modules } from './modules'
import { DataSettings } from '../account/DataSettings'
const icons = {
  heart: Heart,
  moon: Moon,
  target: Target,
  leaf: Leaf,
  book: BookOpen,
  folder: Folder,
}
const groups = [
  { title: 'Bienestar', ids: ['mind', 'sleep'], tone: 'rose' },
  { title: 'Desarrollo personal', ids: ['goals', 'habits'], tone: 'violet' },
  { title: 'Responsabilidades y proyectos', ids: ['studies', 'projects'], tone: 'blue' },
]
export function More() {
  const { data, setData, reset, clearDemo, storageError, notify } = useStore()
  const [moduleId, setModuleId] = useState('')
  const [resetting, setResetting] = useState(false)
  const [progress, setProgress] = useState('')
  const selected = modules.find((m) => m.id === moduleId)
  const repo = useAccount()?.repo
  async function download(raw = false) {
    try {
      const content = raw
        ? (localStorage.getItem(STORAGE_KEY) ?? '{}')
        : await exportBackup(data, repo?.owner)
      const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = raw ? 'dayflow-original.json' : `dayflow-copia-${dayKey()}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      notify('El navegador no permite acceder al archivo original.')
    }
  }
  return (
    <>
      <header className="page-intro">
        <div>
          <span className="eyebrow">TU ESPACIO PERSONAL</span>
          <h1>
            Más de ti<span>.</span>
          </h1>
          <p>Bienestar, proyectos y preferencias, en su lugar.</p>
        </div>
      </header>
      <div className="more-directory">
        <div className="directory-main">
          {groups.map((g) => (
            <section className={`directory-group ${g.tone}-area`} key={g.title}>
              <h2>{g.title}</h2>
              <div className="directory-list">
                {modules
                  .filter((m) => g.ids.includes(m.id))
                  .map((m) => {
                    const Icon = icons[m.icon]
                    return (
                      <button
                        className="directory-row"
                        key={m.id}
                        onClick={() =>
                          m.id === 'mind' || m.id === 'sleep'
                            ? (location.hash = m.id)
                            : setModuleId(m.id)
                        }
                      >
                        <span className={`tile-icon ${m.tone}`}>
                          <Icon size={20} />
                        </span>
                        <span className="directory-copy">
                          <strong>{m.title}</strong>
                          <small>{m.subtitle}</small>
                        </span>
                        {m.id !== 'mind' && m.id !== 'sleep' && (
                          <span className="pending-label">Pendiente</span>
                        )}
                        <ChevronRight size={17} />
                      </button>
                    )
                  })}
              </div>
            </section>
          ))}
        </div>
        <div className="directory-side">
          <section className="directory-group gold-area">
            <h2>Progreso</h2>
            <LevelProgress />
            <div className="directory-list">
              <button className="directory-row" onClick={() => setProgress('Tu evolución')}>
                <span className="tile-icon gold">
                  <TrendingUp size={20} />
                </span>
                <span className="directory-copy">
                  <strong>Evolución</strong>
                  <small>Tus avances registrados</small>
                </span>
                <ChevronRight size={17} />
              </button>
              <button className="directory-row" onClick={() => setProgress('Niveles y logros')}>
                <span className="tile-icon gold">
                  <Trophy size={20} />
                </span>
                <span className="directory-copy">
                  <strong>Niveles y logros</strong>
                  <small>Niveles activos · Logros pendientes</small>
                </span>
                <ChevronRight size={17} />
              </button>
            </div>
          </section>
          <section className="directory-group">
            <h2>Configuración</h2>
            <a
              className="directory-row settings-link"
              href="#settings"
              onClick={(e) => {
                e.preventDefault()
                document.getElementById('settings')?.scrollIntoView({ block: 'start' })
                document.getElementById('settings')?.focus()
              }}
            >
              <span className="tile-icon violet">
                <Settings2 size={20} />
              </span>
              <span className="directory-copy">
                <strong>Ajustes</strong>
                <small>Apariencia, nombre y datos</small>
              </span>
              <ChevronRight size={17} />
            </a>
            <p className="local-description">
              <ShieldCheck size={16} />
              Cuenta y copias en Datos y sincronización.
            </p>
          </section>
        </div>
      </div>
      <section id="settings" tabIndex={-1} className="settings-card">
        <SectionTitle icon={Settings2} title="Ajustes" />
        <DataSettings />
        <div className="settings-row">
          <div>
            <strong>Tu nombre</strong>
            <p>Así te saludaremos en Mi día.</p>
          </div>
          <input
            aria-label="Tu nombre"
            placeholder="Tu nombre"
            maxLength={24}
            value={data.settings.name}
            onChange={(e) =>
              setData((d) => ({ ...d, settings: { ...d.settings, name: e.target.value } }))
            }
          />
        </div>
        <div className="settings-row">
          <div>
            <strong>Apariencia</strong>
            <p>Clara, oscura o según tu dispositivo.</p>
          </div>
          <div className="tabs theme-tabs">
            {(
              [
                { id: 'light', name: 'Claro', Icon: Sun },
                { id: 'dark', name: 'Oscuro', Icon: Moon },
                { id: 'system', name: 'Auto', Icon: Monitor },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                aria-pressed={data.settings.theme === t.id}
                className={data.settings.theme === t.id ? 'active' : ''}
                onClick={() =>
                  setData((d) => ({ ...d, settings: { ...d.settings, theme: t.id as Theme } }))
                }
              >
                <t.Icon size={15} />
                {t.name}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <div>
            <strong>Respuesta háptica</strong>
            <p>Cuando el dispositivo lo admita. No disponible en Safari de iPhone.</p>
          </div>
          <button
            role="switch"
            aria-checked={data.settings.haptics}
            aria-label="Respuesta háptica"
            className={`switch ${data.settings.haptics ? 'on' : ''}`}
            onClick={() =>
              setData((d) => ({ ...d, settings: { ...d.settings, haptics: !d.settings.haptics } }))
            }
          >
            <span />
          </button>
        </div>
        <details className="privacy-details" open={storageError ? true : undefined}>
          <summary>
            <ShieldCheck size={18} />
            Privacidad y datos
            <ChevronRight size={17} />
          </summary>
          <p>
            El espacio local permanece separado de las cuentas. Configura la sincronización e
            importa los datos explícitamente desde Datos y sincronización. No hay analítica.
          </p>
          <div className="privacy-note">
            <LockKeyhole size={19} />
            <span>
              El almacenamiento local y las copias JSON no están cifrados. No guardes información
              sensible en las tareas.
            </span>
          </div>
          <p className="caption">
            Borrar los datos del navegador elimina la copia local y los cambios aún pendientes.
            Exporta una copia verificada y conserva también una copia independiente de la nube.
          </p>
          <div className="inline-actions">
            <button className="button secondary" onClick={() => download()}>
              <Download size={16} />
              Exportar mis datos
            </button>
            {storageError && (
              <button className="button secondary" onClick={() => download(true)}>
                Descargar archivo original
              </button>
            )}
            {data.demo && (
              <button className="button secondary" onClick={clearDemo}>
                Quitar ejemplos
              </button>
            )}
            <button className="button danger" onClick={() => setResetting(true)}>
              Restablecer
            </button>
          </div>
        </details>
      </section>
      <p className="page-note">DayFlow · Disciplina para ser libre.</p>
      {selected && (
        <Modal title={selected.title} close={() => setModuleId('')}>
          <div className="module-detail">
            <Badge>Pendiente · En la hoja de ruta</Badge>
            <h3>{selected.subtitle}</h3>
            <p>{selected.description}</p>
            <div className="privacy-note">
              <LockKeyhole size={20} />
              <span>Este módulo todavía no guarda datos. No hay integraciones activas.</span>
            </div>
            <button className="button primary" onClick={() => setModuleId('')}>
              Entendido
            </button>
          </div>
        </Modal>
      )}
      {progress && (
        <Modal title={progress} close={() => setProgress('')}>
          <LevelProgress />
          {progress === 'Tu evolución' ? (
            <>
              <div className="progress-summary">
                <div>
                  <strong>{data.tasks.filter((t) => t.completedAt).length}</strong>
                  <span>tareas completadas</span>
                </div>
                <div>
                  <strong>{data.workouts.length}</strong>
                  <span>entrenamientos</span>
                </div>
                <div>
                  <strong>{data.sessions.length}</strong>
                  <span>sesiones de foco</span>
                </div>
              </div>
              <p className="caption">
                Resumen de tus registros actuales. Los informes históricos llegarán más adelante.
              </p>
            </>
          ) : (
            <>
              <div className="xp-rules">
                <span>
                  Tarea completada<strong>+20 XP</strong>
                </span>
                <span>
                  Entrenamiento registrado<strong>+40 XP</strong>
                </span>
                <span>
                  Sesión completada<strong>+10 XP</strong>
                </span>
              </div>
              <div className="achievement-empty">
                <Trophy size={23} />
                <div>
                  <h3>Logros · Próximamente</h3>
                  <p>
                    Aún no hay un sistema de insignias. Tu nivel ya refleja los registros actuales.
                  </p>
                </div>
              </div>
            </>
          )}
          <p className="privacy-note">
            <Sparkles size={18} />
            Sin penalizaciones por inactividad. Sueño, peso, ánimo y descanso quedan fuera de los
            XP.
          </p>
          {data.demo && (
            <p className="caption">Incluye las tareas de ejemplo mientras estén presentes.</p>
          )}
          <button className="button secondary" onClick={() => setProgress('')}>
            Cerrar resumen <ArrowUpRight size={15} />
          </button>
        </Modal>
      )}
      {resetting && (
        <Modal title="¿Empezar de nuevo?" close={() => setResetting(false)}>
          <div className="form-stack">
            <p>
              Se eliminarán tareas, eventos, sesiones, rutinas, entrenamientos, mediciones, fotos y
              registros privados de bienestar{' '}
              {repo ? 'de tu cuenta y sus dispositivos al sincronizar' : 'de este navegador'}.
              Descarga las fotos por separado. Tus ajustes se conservarán. Esta acción no se puede
              deshacer.
            </p>
            <button className="button secondary" onClick={() => download()}>
              <Download size={16} />
              Descargar una copia primero
            </button>
            <div className="modal-actions">
              <button className="button secondary" onClick={() => setResetting(false)}>
                Cancelar
              </button>
              <button
                className="button danger"
                onClick={() => {
                  reset()
                  setResetting(false)
                }}
              >
                Sí, eliminar mis datos
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
