import { compress, photoBlob } from '../gym/photoFiles'
import { storeFile } from '../../core/sync/privateFiles'
import { useEffect, useState } from 'react'
import { useAccount } from './Account'
import { useStore } from '../../core/store'
import { STORAGE_KEY } from '../../core/storage'
import { prepareImport, exportBackup, withoutExamples, mergeLocal } from '../../core/sync/backup'
import { Modal, SectionTitle } from '../../ui/components'
import { Cloud, Download, Upload } from 'lucide-react'
type Prepared = Awaited<ReturnType<typeof prepareImport>>
export function DataSettings() {
  const account = useAccount()!,
    { data, setData } = useStore()
  const [, refresh] = useState(0),
    [prepared, setPrepared] = useState<Prepared | null>(null),
    [includeExamples, setIncludeExamples] = useState(false),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [signingOut, setSigningOut] = useState(false)
  const repo = account.repo
  const owner = repo?.owner ?? 'guest'
  const [images, attach] = useState<File[]>([])
  useEffect(() => repo?.subscribe(() => refresh((v) => v + 1)), [repo])
  async function prepare(raw: string) {
    try {
      attach([])
      setMessage('')
      setPrepared(await prepareImport(raw, owner))
      setIncludeExamples(false)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo leer la copia.')
    }
  }
  async function download() {
    try {
      const blob = new Blob([await exportBackup(data, owner)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'dayflow-copia-verificada.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setMessage(String(e))
    }
  }
  async function confirmImport() {
    if (!prepared) return
    setBusy(true)
    try {
      const incoming = includeExamples ? prepared.data : withoutExamples(prepared.data)
      for (const p of incoming.photos ?? []) {
        try {
          await photoBlob(repo, p.file)
        } catch {
          const source = images.find((f) => f.name === p.file)
          if (!source) throw new Error('Adjunta la copia de ' + p.file + ' antes de importar.')
          await storeFile(owner, p.file, await compress(source))
        }
      }
      if (repo) {
        await repo.importData(incoming, prepared.fingerprint + String(includeExamples))
        setMessage(
          'Importación guardada localmente. Revisa cambios pendientes y conflictos; el original se conserva hasta verificar la nube.',
        )
        if (account.online && account.verified) await repo.sync()
      } else {
        setData(mergeLocal(data, incoming))
        setMessage(
          'Registros importados sin sustituir entradas existentes. Ajustes y temporizador actuales conservados.',
        )
      }
      setPrepared(null)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo importar.')
    } finally {
      setBusy(false)
    }
  }
  const pending = (repo?.state.outbox.length ?? 0) + (repo?.state.retiredPhotos?.length ?? 0)
  async function resolve(key: string, choice: 'local' | 'remote') {
    try {
      await repo?.resolve(key, choice)
      if (account.online && account.verified) await repo?.sync()
    } catch {
      setMessage('No se pudo guardar tu elección. Se conservan los cambios pendientes.')
    }
  }
  return (
    <section className="data-settings">
      <SectionTitle icon={Cloud} title="Datos y sincronización" />
      <dl className="sync-facts">
        <div>
          <dt>Cuenta</dt>
          <dd>{repo ? account.email : 'Solo en este dispositivo'}</dd>
        </div>
        <div>
          <dt>Conexión</dt>
          <dd>{account.online ? 'Con conexión' : 'Sin conexión'}</dd>
        </div>
        <div>
          <dt>Sincronización</dt>
          <dd>
            {!repo
              ? 'No configurada para este espacio'
              : !account.verified
                ? 'Copia local · sesión remota no verificada'
                : repo.syncing
                  ? 'Sincronizando…'
                  : pending
                    ? `${pending} cambios pendientes`
                    : 'Sin cambios pendientes'}
          </dd>
        </div>
        <div>
          <dt>Última sincronización correcta</dt>
          <dd>
            {repo?.state.lastSync
              ? new Date(repo.state.lastSync).toLocaleString('es-ES')
              : 'Todavía no realizada'}
          </dd>
        </div>
      </dl>
      {repo?.error && <p role="alert">{repo.error}</p>}
      <div className="inline-actions">
        {!repo ? (
          <button className="button primary" onClick={account.login}>
            Acceder a mi cuenta
          </button>
        ) : (
          <>
            <button
              className="button primary"
              disabled={!account.online || !account.verified || repo.syncing}
              onClick={() => void repo.sync()}
            >
              Sincronizar ahora
            </button>
            <button className="button secondary" onClick={() => setSigningOut(true)}>
              Cerrar sesión
            </button>
          </>
        )}
        <button className="button secondary" onClick={() => void download()}>
          <Download size={16} />
          Exportar copia verificada
        </button>
        <label className="button secondary import-label">
          <Upload size={16} />
          Importar copia
          <input
            type="file"
            accept="application/json,.json"
            aria-label="Importar copia de seguridad"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (file) {
                if (file.size > 10_000_000) {
                  setMessage('La copia supera 10 MB.')
                  return
                }
                await prepare(await file.text())
              }
              e.target.value = ''
            }}
          />
        </label>
        {repo && (
          <button
            className="button secondary"
            onClick={() => {
              const raw = localStorage.getItem(STORAGE_KEY)
              if (raw) void prepare(raw)
              else setMessage('No hay datos locales anteriores en este navegador.')
            }}
          >
            Revisar datos locales anteriores
          </button>
        )}
      </div>
      <p className="caption">
        Las copias son archivos sin cifrar. La sincronización no sustituye una copia independiente.
        Las fotos no se incluyen en el JSON. Descárgalas desde Gimnasio → Fotos y conserva los
        nombres de los JPEG. Para trasladar también los registros privados y las fotos del espacio
        local, exporta allí la copia verificada y luego impórtala en tu cuenta.
      </p>
      <p role="status">{message}</p>
      {repo &&
        Object.entries(repo.state.conflicts).map(([key, c]) => (
          <article className="sync-conflict" key={key}>
            <h3>Conflicto · {c.operation.kind === 'wellness' ? 'Bienestar' : c.operation.kind}</h3>
            <p>
              {c.priorityFull
                ? 'Ese día ya tiene tres prioridades. Puedes guardar tu tarea sin prioridad o cambiar su fecha antes de resolver.'
                : 'Ambas versiones se conservan hasta que elijas.'}{' '}
              {c.remote?.deleted ? 'La versión remota está eliminada.' : ''}
            </p>
            <details>
              <summary>Comparar versiones</summary>
              <h4>Local</h4>
              <pre>
                {JSON.stringify(
                  repo.state.outbox.filter((o) => `${o.kind}:${o.recordId}` === key).at(-1)?.body,
                  null,
                  2,
                )}
              </pre>
              <h4>Remota</h4>
              <pre>{JSON.stringify(c.remote?.body ?? null, null, 2)}</pre>
            </details>
            <div className="inline-actions">
              <button className="button secondary" onClick={() => void resolve(key, 'remote')}>
                {c.remote ? 'Usar versión remota' : 'Descartar mi cambio local'}
              </button>
              <button className="button secondary" onClick={() => void resolve(key, 'local')}>
                {c.priorityFull
                  ? 'Guardar mi tarea'
                  : c.remote?.deleted
                    ? 'Restaurar mi versión local'
                    : 'Conservar mi versión local'}
              </button>
            </div>
          </article>
        ))}
      {prepared && (
        <Modal title="Revisar importación" close={() => setPrepared(null)}>
          <div className="form-stack">
            <p>
              {prepared.data.tasks.length} tareas, {prepared.data.events.length} eventos,{' '}
              {prepared.data.sessions.length} sesiones y {prepared.data.workouts.length}{' '}
              entrenamientos.
              {!!prepared.data.series?.length &&
                ` También incluye ${prepared.data.series.length} series y ${prepared.data.omitted?.length ?? 0} omisiones.`}
            </p>
            <p>
              {prepared.examples} registros de demostración identificados. El archivo original ya
              tiene una copia local separada.
            </p>
            <label className="check-label">
              <input
                type="checkbox"
                checked={includeExamples}
                onChange={(e) => setIncludeExamples(e.target.checked)}
              />
              Incluir datos de demostración
            </label>
            <p>
              {repo
                ? `Se importará en ${account.email}. Las diferencias con registros existentes se resolverán como conflictos.`
                : 'Se añadirán registros; los identificadores incompatibles impedirán la importación sin cambiar nada.'}
            </p>
            <p>
              {prepared.data.routines?.length ?? 0} versiones de rutina,{' '}
              {prepared.data.weights?.length ?? 0} mediciones y {prepared.data.photos?.length ?? 0}{' '}
              fotos. Registros privados de bienestar: {prepared.data.wellness?.length ?? 0}.
            </p>
            {!!prepared.data.photos?.length && (
              <label>
                Adjuntar JPEG de la copia si no están disponibles
                <input
                  type="file"
                  multiple
                  accept="image/jpeg"
                  onChange={(e) => attach(Array.from(e.target.files ?? []))}
                />
              </label>
            )}
            {message && <p role="alert">{message}</p>}
            <button className="button primary" disabled={busy} onClick={() => void confirmImport()}>
              Confirmar importación
            </button>
          </div>
        </Modal>
      )}
      {signingOut && (
        <Modal title="Cerrar sesión" close={() => setSigningOut(false)}>
          <div className="form-stack">
            <p>
              {pending
                ? `Hay ${pending} cambios pendientes. Permanecerán en este dispositivo y no están confirmados en la nube.`
                : 'La copia local se conserva para el próximo acceso a esta cuenta.'}
            </p>
            <p>
              No se borran datos ni operaciones. En un dispositivo compartido, cerrar sesión no
              equivale a cifrar o borrar la copia local.
            </p>
            <button className="button secondary" onClick={() => void download()}>
              Exportar antes de salir
            </button>
            <button className="button primary" onClick={() => void account.logout()}>
              Confirmar cierre de sesión
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
