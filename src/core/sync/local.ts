import { blankAccount, type LocalAccount } from './types'
const DB_NAME = 'dayflow.accounts.v2'
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('accounts')
      request.result.createObjectStore('backups')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('No se pudo abrir el almacenamiento local.'))
  })
}
export async function accountTransaction(
  owner: string,
  change: (state: LocalAccount) => void = () => {},
): Promise<LocalAccount> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('accounts', 'readwrite')
    const store = tx.objectStore('accounts')
    const request = store.get(owner)
    let result: LocalAccount
    request.onsuccess = () => {
      try {
        result = request.result ?? blankAccount(owner)
        if (result.version !== 2 || result.owner !== owner || !Array.isArray(result.outbox))
          throw new Error('schema')
        change(result)
        store.put(result, owner)
      } catch {
        tx.abort()
      }
    }
    tx.oncomplete = () => {
      db.close()
      resolve(result)
    }
    tx.onabort = tx.onerror = () => {
      db.close()
      reject(new Error('No se guardaron los cambios locales. Exporta una copia antes de cerrar.'))
    }
  })
}
export async function saveOriginal(id: string, raw: string): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('backups', 'readwrite')
    const store = tx.objectStore('backups')
    const get = store.get(id)
    get.onsuccess = () => {
      if (get.result === undefined) store.put({ raw, createdAt: new Date().toISOString() }, id)
    }
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onabort = tx.onerror = () => {
      db.close()
      reject(new Error('No se pudo conservar la copia original. No se ha importado.'))
    }
  })
}
