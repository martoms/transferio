import type { Destination } from './destination'

// Only the browser-download fallback needs staging beyond the in-memory budget.
// Keep one lock per open file so a later visit can discard abandoned copies.
export const sweepTemporary = async () => {
  try {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle('transferio-downloads')
    for await (const old of folder.keys()) {
      if (!/^[a-f0-9-]{36}$/.test(old)) continue
      await navigator.locks.request('transferio-' + old, { ifAvailable: true }, async (lock) => {
        if (lock) await folder.removeEntry(old).catch(() => {})
      })
    }
  } catch {
    // First visit, unsupported API, or storage blocked by browser settings.
  }
}

export const temporaryDestination = async (name: string): Promise<Destination> => {
  const root = await navigator.storage.getDirectory()
  const folder = await root.getDirectoryHandle('transferio-downloads', { create: true })
  const id = crypto.randomUUID()
  let release!: () => void
  const lifetime = new Promise<void>((resolve) => {
    release = resolve
  })
  await new Promise<void>((resolve, reject) => {
    void navigator.locks
      .request('transferio-' + id, () => {
        resolve()
        return lifetime
      })
      .catch(reject)
  })
  const dispose = () => {
    void folder
      .removeEntry(id)
      .catch(() => {})
      .finally(release)
  }
  try {
    const file = await folder.getFileHandle(id, { create: true })
    const stream = await file.createWritable()
    return { name, stream, read: () => file.getFile(), dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
