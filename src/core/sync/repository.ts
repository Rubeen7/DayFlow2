import { dropFile } from './privateFiles'
import { newId } from '../id'
import type { AppData } from '../model'
import { validateImport } from './backup'
import { accountTransaction } from './local'
import { entries, project, same } from './codec'
import {
  keyOf,
  type LocalAccount,
  type Operation,
  type Transport,
  type Kind,
  type Body,
} from './types'
function retire(state: LocalAccount, file: unknown) {
  if (typeof file === 'string' && !state.retiredPhotos?.includes(file))
    (state.retiredPhotos ??= []).push(file)
}
export class AccountRepository {
  state!: LocalAccount
  error = ''
  syncing = false
  private listeners = new Set<() => void>()
  readonly owner: string
  readonly transport: Transport
  constructor(owner: string, transport: Transport) {
    this.owner = owner
    this.transport = transport
  }
  async open() {
    this.state = await accountTransaction(this.owner)
    project(this.state)
    return this
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  private emit() {
    for (const listener of this.listeners) listener()
  }
  get data() {
    return project(this.state)
  }
  private async commit(change: (s: LocalAccount) => void) {
    this.state = await accountTransaction(this.owner, change)
    this.emit()
  }
  async edit(before: AppData, after: AppData) {
    const previous = entries(before),
      next = entries(after)
    await this.commit((s) => {
      for (const key of new Set([...previous.keys(), ...next.keys()])) {
        const a = previous.get(key),
          b = next.get(key)
        if (same(a, b)) continue
        // Una descarga o pestaña puede haber confirmado la misma fecha entre
        // la lectura de la vista y esta transacción. Nunca convertir el alta
        // automática en una actualización de avances o de una baja.
        if (
          !a &&
          b?.kind === 'tasks' &&
          b.body.generated &&
          (s.rows[key] || s.outbox.some((o) => keyOf(o.kind, o.recordId) === key))
        )
          continue
        const item = b ?? a!
        this.enqueue(s, item.kind, item.id, item.body, !b || !!b.deleted)
      }
      s.focus = after.focus
    })
  }
  private enqueue(s: LocalAccount, kind: Kind, id: string, body: Body, deleted: boolean) {
    const key = keyOf(kind, id)
    const queued = s.outbox.filter((o) => keyOf(o.kind, o.recordId) === key)
    s.outbox.push({
      id: newId(),
      kind,
      recordId: id,
      body,
      deleted,
      base: (s.rows[key]?.version ?? 0) + queued.length,
    })
  }
  private applyImport(s: LocalAccount, data: AppData, fingerprint: string) {
    if (s.imported.includes(fingerprint)) return false
    for (const [key, item] of entries(data)) {
      const existing = entries(project(s)).get(key)
      if (existing && same(existing, item)) continue
      const occupied = s.rows[key] || s.outbox.some((o) => keyOf(o.kind, o.recordId) === key)
      if (occupied) {
        const op: Operation = {
          id: newId(),
          kind: item.kind,
          recordId: item.id,
          body: item.body,
          deleted: !!item.deleted,
          base: s.rows[key]?.version ?? 0,
        }
        s.outbox.push(op)
        s.conflicts[key] = { operation: op, remote: s.rows[key] ?? null }
      } else this.enqueue(s, item.kind, item.id, item.body, !!item.deleted)
    }
    s.imported.push(fingerprint)
    return true
  }
  async importData(data: AppData, fingerprint: string) {
    validateImport(data)
    const preview = structuredClone(this.state)
    if (!this.applyImport(preview, data, fingerprint)) return
    validateImport(project(preview))
    await this.commit((s) => {
      this.applyImport(s, data, fingerprint)
    })
  }
  async resolve(key: string, choice: 'local' | 'remote') {
    await this.commit((s) => {
      const conflict = s.conflicts[key]
      if (!conflict) return
      const latest = s.outbox.filter((o) => keyOf(o.kind, o.recordId) === key).at(-1)!
      if (latest.kind === 'photos') {
        for (const op of s.outbox)
          if (
            keyOf(op.kind, op.recordId) === key &&
            (choice === 'remote' || op.body.file !== latest.body.file) &&
            op.body.file !== conflict.remote?.body.file
          )
            retire(s, op.body.file)
      }
      s.outbox = s.outbox.filter((o) => keyOf(o.kind, o.recordId) !== key)
      if (conflict.remote) s.rows[key] = conflict.remote
      else delete s.rows[key]
      delete s.conflicts[key]
      if (choice === 'local') {
        const body =
          conflict.priorityFull && latest.body.date === conflict.operation.body.date
            ? { ...latest.body, priority: false }
            : latest.body
        this.enqueue(s, latest.kind, latest.recordId, body, latest.deleted)
      }
    })
  }
  async sync() {
    if (this.syncing) return
    this.syncing = true
    this.error = ''
    this.emit()
    try {
      // Immutable operation IDs survive a lost response. Server receipts make retries safe.
      const delayed = new Set<string>()
      for (;;) {
        const op = this.state.outbox.find(
          (o) =>
            !delayed.has(keyOf(o.kind, o.recordId)) &&
            !this.state.conflicts[keyOf(o.kind, o.recordId)],
        )
        if (!op) break
        const result = await this.transport.push(op).catch((error) => {
          if (op.kind !== 'photos') throw error
          delayed.add(keyOf(op.kind, op.recordId))
          return null
        })
        if (!result) continue
        await this.commit((s) => {
          const key = keyOf(op.kind, op.recordId)
          if (result.status === 'conflict') {
            if (result.record && result.record.owner_id !== s.owner) throw new Error('owner')
            const row = result.record
            // Dos dispositivos pueden confirmar la misma respuesta sin conexión.
            // Solo consumir la operación si la siguiente conserva su versión base.
            if (
              op.kind === 'wellness' &&
              row?.id === op.recordId &&
              row.version === op.base + 1 &&
              row.deleted === op.deleted &&
              same(row.body, op.body)
            ) {
              s.rows[key] = row
              s.outbox = s.outbox.filter((o) => o.id !== op.id)
              return
            }
            if (
              row &&
              op.kind === 'tasks' &&
              op.body.seriesId &&
              row.id === op.recordId &&
              op.base === 0
            ) {
              const latest = s.outbox.filter((o) => keyOf(o.kind, o.recordId) === key).at(-1)!
              // Dos dispositivos pueden abrir el mismo día sin red. Una generación
              // sin editar nunca gana frente a un avance o una eliminación confirmada.
              const auto = !op.deleted && op.body.generated === true
              if (
                (auto &&
                  (latest.id === op.id ||
                    (row.version === 1 &&
                      !row.deleted &&
                      same(row.body, { ...op.body, priority: row.body.priority })))) ||
                (op.deleted && row.deleted && latest.id === op.id)
              ) {
                s.rows[key] = row
                s.outbox = s.outbox.filter((o) => o.id !== op.id)
                return
              }
              if (op.deleted && row.body.generated === true && latest.id === op.id) {
                s.rows[key] = row
                s.outbox = s.outbox.filter((o) => o.id !== op.id)
                this.enqueue(s, op.kind, op.recordId, op.body, true)
                return
              }
              s.conflicts[key] = { operation: latest, remote: row }
              return
            }
            s.conflicts[key] = {
              operation: op,
              remote: result.record,
              priorityFull: result.priorityFull,
            }
            return
          }
          if (result.record.owner_id !== s.owner) throw new Error('owner')
          if (op.kind === 'photos' && (op.deleted || s.rows[key]?.body.file !== op.body.file))
            retire(s, s.rows[key]?.body.file)
          s.rows[key] = result.record
          s.outbox = s.outbox.filter((o) => o.id !== op.id)
        })
      }
      const remote = await this.transport.pull()
      await this.commit((s) => {
        for (const { kind, row } of remote) {
          if (row.owner_id !== s.owner) throw new Error('owner')
          const key = keyOf(kind, row.id)
          if (!s.rows[key] || row.version > s.rows[key].version) {
            if (kind === 'photos' && (row.deleted || row.body.file !== s.rows[key]?.body.file))
              retire(s, s.rows[key]?.body.file)
            s.rows[key] = row
          }
        }
        project(s) // Validation before committing remote data.
        if (!s.outbox.length) s.lastSync = new Date().toISOString()
      })
      // Solo después de confirmar el cambio. La lista persiste si se interrumpe el borrado.
      for (const file of this.state.retiredPhotos ?? []) {
        if (this.state.outbox.some((o) => o.kind === 'photos' && o.body.file === file)) continue
        if (!this.data.photos?.some((p) => p.file === file)) {
          await this.transport.removePhoto?.(file)
          await dropFile(this.owner, file)
        }
        await this.commit((s) => {
          s.retiredPhotos = s.retiredPhotos?.filter((f) => f !== file)
        })
      }
      if (delayed.size) throw new Error('Subidas pendientes')
    } catch {
      this.error =
        'No se pudo completar la sincronización. Los cambios pendientes se conservan; revisa la sesión y la conexión.'
    } finally {
      this.syncing = false
      this.emit()
    }
  }
}
