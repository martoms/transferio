import { decode, fresh } from '../pairing/crypto'
import { bufferThreshold, capacity, slots } from './protocol'

// Only opaque IDs and ciphertext cross into origin-wide storage. The key lives
// in this page until a verified tab hands it to its replacement on reload.
type RecordData = { iv: Uint8Array<ArrayBuffer>; bytes: ArrayBuffer; created: number }
let opening: Promise<IDBDatabase> | undefined
const database = () =>
  (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('transferio-files', 1)
    open.onupgradeneeded = () =>
      open.result.createObjectStore('copies').createIndex('created', 'created')
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('File cache blocked'))
    open.onsuccess = () => {
      const db = open.result
      // Abrupt tab closure can leave unreadable copies. Collect them on later use.
      const store = db.transaction('copies', 'readwrite').objectStore('copies')
      const cursor = store
        .index('created')
        .openKeyCursor(IDBKeyRange.upperBound(Date.now() - 86400000))
      cursor.onsuccess = () => {
        if (!cursor.result) return
        store.delete(cursor.result.primaryKey)
        cursor.result.continue()
      }
      resolve(db)
    }
  }))

const access = async <T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
) => {
  const db = await database()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('copies', mode)
    const request = action(tx.objectStore('copies'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}

const erase = (id: string) => void access('readwrite', (store) => store.delete(id)).catch(() => {})
const algorithm = (id: string, iv: Uint8Array<ArrayBuffer>) => ({
  name: 'AES-GCM',
  iv,
  additionalData: new TextEncoder().encode(id),
})

export type CacheStatus = 'saving' | 'limited' | 'ready'
export const eligible = (blobs: Blob[]) => {
  const kept = new Set<Blob>()
  let size = 0
  for (const blob of blobs) {
    if (
      blob.size > bufferThreshold ||
      kept.has(blob) ||
      size + blob.size > 2 * capacity ||
      kept.size >= 2 * slots
    )
      continue
    size += blob.size
    kept.add(blob)
  }
  return kept
}

export const createCache = (notify: (state: CacheStatus) => void, secret = fresh()) => {
  const copies = new Map<Blob, string>()
  let key: Promise<CryptoKey> | undefined
  const getKey = () =>
    (key ??= crypto.subtle.importKey('raw', decode(secret), 'AES-GCM', false, [
      'encrypt',
      'decrypt',
    ]))
  let writes = Promise.resolve()
  const failed = new Set<Blob>()
  let limited = false
  let saving = 0
  const report = () => notify(limited || failed.size ? 'limited' : saving ? 'saving' : 'ready')
  const track = (blobs: Blob[]) => {
    const kept = eligible(blobs)
    limited = kept.size < new Set(blobs).size
    for (const [blob, id] of copies)
      if (!kept.has(blob)) {
        copies.delete(blob)
        failed.delete(blob)
        erase(id)
      }
    for (const blob of kept) {
      if (copies.has(blob)) continue
      const id = crypto.randomUUID()
      copies.set(blob, id)
      saving++
      // Read one file at a time. A late write must never resurrect a removal.
      writes = writes
        .then(async () => {
          if (copies.get(blob) !== id) return
          const iv = crypto.getRandomValues(new Uint8Array(12))
          const bytes = await crypto.subtle.encrypt(
            algorithm(id, iv),
            await getKey(),
            await blob.arrayBuffer()
          )
          if (copies.get(blob) !== id) return
          await access('readwrite', (store) => store.put({ iv, bytes, created: Date.now() }, id))
          if (copies.get(blob) !== id) erase(id)
        })
        .catch(() => {
          if (copies.get(blob) === id) failed.add(blob)
        })
        .finally(() => {
          saving--
          report()
        })
    }
    report()
  }
  const read = async (id: string, name: string, size: number) => {
    const record = await access<RecordData | undefined>('readonly', (store) => store.get(id))
    if (!record || record.bytes.byteLength !== size + 16) throw new Error('Missing file')
    const plain = await crypto.subtle.decrypt(
      algorithm(id, record.iv),
      await getKey(),
      record.bytes
    )
    const file = new File([plain], name, { type: 'application/octet-stream' })
    copies.set(file, id)
    return file
  }
  return { secret, track, read, erase, reference: (blob: Blob) => copies.get(blob) }
}
