import { useEffect, useState } from 'react'
import { Camera, Images, LockKeyhole, Download, Trash2, ArrowLeftRight } from 'lucide-react'
import { dayKey, formatDate, type ProgressPhoto, type View } from '../../core/model'
import { newId } from '../../core/id'
import { storeFile } from '../../core/sync/privateFiles'
import { useStore } from '../../core/store'
import { Card, Modal, SectionTitle } from '../../ui/components'
import { useAccount } from '../account/Account'
import { compress, photoBlob } from './photoFiles'

const views: Record<View, string> = { front: 'Frontal', side: 'Lateral', back: 'Espalda' }
const angles = Object.keys(views) as View[]
const monthName = (month: string) => formatDate(month + '-01', { month: 'long', year: 'numeric' })
function Picture({ photo }: { photo: ProgressPhoto }) {
  const account = useAccount()!
  const [src, set] = useState<string>()
  useEffect(() => {
    let active = true,
      url = ''
    photoBlob(account.repo, photo.file)
      .then((blob) => {
        if (active) {
          url = URL.createObjectURL(blob)
          set(url)
        }
      })
      .catch(() => {
        if (active) set('')
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [photo.file, account.repo, account.online, account.verified])
  return src ? (
    <img src={src} alt={views[photo.view] + ' · ' + monthName(photo.month)} />
  ) : (
    <span className="caption">
      {src === undefined ? 'Cargando…' : 'Foto no disponible. Revisa la conexión o la copia.'}
    </span>
  )
}
function Compare({ photos }: { photos: ProgressPhoto[] }) {
  const choices = angles.filter((v) => photos.filter((p) => p.view === v).length >= 2)
  const [view, change] = useState<View>(choices[0])
  const [first, from] = useState('')
  const [second, to] = useState('')
  const [slide, mode] = useState(false)
  const [value, set] = useState(50)
  if (!choices.length)
    return (
      <p className="muted">
        Podrás comparar cuando guardes la misma perspectiva en dos meses distintos.
      </p>
    )
  const angle = choices.includes(view) ? view : choices[0]
  const list = photos.filter((p) => p.view === angle).sort((a, b) => a.month.localeCompare(b.month))
  const left = list.find((p) => p.month === first) ?? list[0]
  const right =
    list.find((p) => p.month === second && p !== left) ?? list.filter((p) => p !== left).at(-1)!
  return (
    <div className="form-stack">
      <label>
        Perspectiva
        <select value={angle} onChange={(e) => change(e.target.value as View)}>
          {choices.map((v) => (
            <option key={v} value={v}>
              {views[v]}
            </option>
          ))}
        </select>
      </label>
      <div className="photo-pair">
        {[left, right].map((p, i) => (
          <label key={i}>
            {i ? 'Segundo mes' : 'Primer mes'}
            <select value={p.month} onChange={(e) => (i ? to : from)(e.target.value)}>
              {list.map((q) => (
                <option key={q.id} disabled={i === 1 && q === left} value={q.month}>
                  {formatDate(q.month + '-01', { month: 'short', year: 'numeric' })}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="tabs">
        {['Lado a lado', 'Deslizador'].map((t, i) => (
          <button
            key={t}
            aria-pressed={slide === !!i}
            className={slide === !!i ? 'active' : ''}
            onClick={() => mode(!!i)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className={'comparison ' + (slide ? 'sliding' : '')}>
        <div>
          <Picture key={right.file} photo={right} />
        </div>
        <div style={slide ? { clipPath: 'inset(0 ' + (100 - value) + '% 0 0)' } : undefined}>
          <Picture key={left.file} photo={left} />
        </div>
        {slide && (
          <>
            <i style={{ left: value + '%' }} />
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Comparar fotografías"
              value={value}
              onChange={(e) => set(Number(e.target.value))}
            />
          </>
        )}
      </div>
    </div>
  )
}
export function Photos() {
  const { data, setData, notify } = useStore()
  const { repo } = useAccount()!
  const photos = data.photos ?? []
  const now = dayKey().slice(0, 7)
  const [month, select] = useState(now)
  const [chosen, edit] = useState<View>()
  const [deleting, confirm] = useState(false)
  const [busy, processing] = useState(false)
  const [error, warn] = useState('')
  const months = [...new Set(photos.map((p) => p.month))].sort().reverse()
  const current = photos.find((p) => p.month === month && p.view === chosen)
  function close() {
    edit(undefined)
    confirm(false)
    warn('')
  }
  function replace(view: View, file?: string) {
    const id = month + ':' + view
    setData((d) => {
      const photos = (d.photos ?? []).filter((p) => p.id !== id)
      if (file) photos.push({ id, month, view, file, gymVersion: 1 })
      return { ...d, photos }
    })
    notify(file ? 'Foto guardada en este dispositivo' : 'Foto retirada')
    close()
  }
  async function upload(view: View, source: File) {
    processing(true)
    try {
      const blob = await compress(source)
      const file = newId() + '.jpg'
      await storeFile(repo?.owner ?? 'guest', file, blob)
      replace(view, file)
    } catch {
      warn(
        'No se pudo guardar. Usa un JPEG, PNG o WebP válido de hasta 20 MB y comprueba el espacio disponible.',
      )
    } finally {
      processing(false)
    }
  }
  async function download(p: ProgressPhoto) {
    try {
      const url = URL.createObjectURL(await photoBlob(repo, p.file))
      const link = document.createElement('a')
      link.href = url
      link.download = p.file
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch {
      warn('No se pudo descargar la imagen.')
    }
  }
  return (
    <div className="gym-layout photo-layout">
      <Card>
        <SectionTitle title="Fotos privadas" icon={LockKeyhole} />
        <p className="caption">
          {repo
            ? 'Solo para tu cuenta. Las subidas pendientes se guardan en este dispositivo.'
            : 'Solo en este navegador. Descarga una copia antes de borrar sus datos.'}
        </p>
        <label className="photo-month">
          Mes de seguimiento
          <input
            type="month"
            value={month}
            pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            min="0001-01"
            max={now}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid) select(e.target.value)
            }}
          />
        </label>
        <div className="photo-slots">
          {angles.map((v) => {
            const photo = photos.find((p) => p.month === month && p.view === v)
            const pending = repo?.state.outbox.some(
              (o) => o.kind === 'photos' && o.recordId === photo?.id,
            )
            return (
              <button key={v} onClick={() => edit(v)} aria-label={views[v]}>
                <span>
                  {photo ? <Picture key={photo.file} photo={photo} /> : <Camera size={24} />}
                </span>
                {views[v]}
                {pending && <small>Pendiente</small>}
              </button>
            )
          })}
        </div>
        {months.length > 0 && (
          <div className="history-group">
            <h3>Meses guardados</h3>
            {months.map((m) => (
              <button key={m} aria-pressed={month === m} onClick={() => select(m)}>
                <Images size={17} />
                <strong>{monthName(m)}</strong>
                {photos.filter((p) => p.month === m).length}/3
              </button>
            ))}
          </div>
        )}
      </Card>
      <Card>
        <SectionTitle title="Comparar meses" icon={ArrowLeftRight} />
        <Compare photos={photos} />
      </Card>
      {chosen && (
        <Modal title={views[chosen] + ' · ' + monthName(month)} close={close}>
          <div className="form-stack">
            {current && (
              <div className="photo-preview">
                <Picture key={current.file} photo={current} />
              </div>
            )}
            <p className="caption">
              JPEG, PNG o WebP · Hasta 20 MB. Se eliminan los metadatos de la cámara.
            </p>
            {[true, false].map((camera) => (
              <label className="button secondary photo-input" key={String(camera)}>
                {camera ? <Camera size={16} /> : <Images size={16} />}
                {camera
                  ? 'Tomar foto'
                  : current
                    ? 'Sustituir desde galería'
                    : 'Elegir de la galería'}
                <input
                  type="file"
                  accept="image/jpeg,image/webp,image/png"
                  capture={camera ? 'user' : undefined}
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void upload(chosen, file)
                  }}
                />
              </label>
            ))}
            {busy && <p role="status">Optimizando…</p>}
            {error && <p role="alert">{error}</p>}
            {current && (
              <>
                <button className="button secondary" onClick={() => void download(current)}>
                  <Download size={16} />
                  Descargar copia
                </button>
                <button
                  className="button danger"
                  disabled={busy}
                  onClick={() => (deleting ? replace(chosen) : confirm(true))}
                >
                  <Trash2 size={16} />
                  {deleting ? 'Confirmar eliminación' : 'Eliminar foto'}
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
