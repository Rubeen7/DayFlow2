import { validWellness } from '../wellness'
import type { AppData } from '../model'
import { validGym } from '../gym'
type PrivateData = Pick<AppData, 'weights' | 'photos' | 'wellness'>
// Área independiente del localStorage y del caché del service worker.
function transaction<T>(action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const db = indexedDB.open('dayflow.gym.v1', 1)
    db.onupgradeneeded = () => db.result.createObjectStore('private')
    db.onerror = () => reject(db.error)
    db.onsuccess = () => {
      const tx = db.result.transaction('private', 'readwrite')
      const request = action(tx.objectStore('private'))
      tx.oncomplete = () => {
        db.result.close()
        resolve(request.result)
      }
      tx.onabort = () => {
        db.result.close()
        reject(tx.error)
      }
    }
  })
}
export async function readGuest(): Promise<PrivateData> {
  const stored = await transaction((s) => s.get('guest'))
  if (stored === undefined) return {}
  if (![1, 2].includes(stored?.version) || !validGym(stored) || !validWellness(stored.wellness))
    throw new Error('Datos privados incompatibles')
  return { wellness: stored.wellness, weights: stored.weights, photos: stored.photos }
}
export function saveGuest(before: PrivateData, after: PrivateData) {
  return transaction((s) => {
    for (const p of before.photos ?? [])
      if (!after.photos?.some((q) => q.file === p.file)) s.delete(['guest', p.file])
    return s.put(
      { version: 2, wellness: after.wellness, weights: after.weights, photos: after.photos },
      'guest',
    )
  })
}
// WebKit en sesiones privadas no permite guardar Blob en IndexedDB.
export async function cachedFile(owner: string, file: string) {
  const bytes = await transaction((s) => s.get([owner, file]))
  return bytes ? new Blob([bytes], { type: 'image/jpeg' }) : undefined
}
export async function storeFile(owner: string, file: string, blob: Blob) {
  const bytes = await blob.arrayBuffer()
  return transaction((s) => s.put(bytes, [owner, file]))
}
export const dropFile = (owner: string, file: string) => transaction((s) => s.delete([owner, file]))
