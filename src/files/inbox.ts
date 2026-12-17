import { mediaType } from './media'
import { create } from 'zustand'
import { temporaryDestination } from './temporary'
import type { Destination } from './destination'
import {
  batchEnd,
  bufferThreshold,
  capacity,
  chunkSize,
  decodeChunk,
  safeName,
  slots,
  type Emit,
  type FileInfo,
  type Notify,
  type Progress,
} from './protocol'

export type Download = FileInfo & { dispose?: () => void } & (
    | { saved: true; blob?: never; preview?: File; handle?: FileSystemFileHandle }
    | { saved?: never; blob: Blob }
  )
type Incoming = Progress & {
  phase: 'offered' | 'choosing' | 'receiving' | 'saving'
  error?: string
}
interface Inbox {
  autoAccept: boolean
  manualId?: string
  incoming?: Incoming
  received: Download[]
}

export const held = (items: Download[]) =>
  items.reduce((total, item) => total + (item.saved || item.dispose ? 0 : item.size), 0)

export const createInbox = (
  emit: Emit,
  notify: Notify,
  download?: (blob: Blob, name: string) => void,
  onReceived?: () => void
) => {
  const useInbox = create<Inbox>(() => ({ autoAccept: true, received: [] }))
  const get = useInbox.getState
  const set = useInbox.setState
  const completed = new Set<string>()
  const skipped = new Set<string>()
  let parts: BlobPart[] = []
  let batch: Uint8Array<ArrayBuffer>[] = []
  let disk: Destination | undefined
  let writing = false

  const stop = () => {
    const active = disk
    void active?.stream
      .abort()
      .catch(() => {})
      .finally(active.dispose)
    disk = undefined
    writing = false
    parts = []
    batch = []
    set({ incoming: undefined, manualId: undefined })
  }

  const decline = (id: string, failed = false) => {
    if (get().incoming?.id !== id) return
    stop()
    skipped.add(id)
    emit({ v: 1, type: 'file-skip', id })
    notify(
      failed ? 'Save failed. Check disk space and ask the sender to try again.' : 'File declined.'
    )
  }

  const finish = async (current: Incoming) => {
    const { id, name, size } = current
    let item: Download
    if (disk) {
      const destination = disk
      const saving: Incoming = { ...current, phase: 'saving', offset: size }
      set({ incoming: saving })
      try {
        await destination.stream.close()
        if (get().incoming !== saving) return
        if (destination.dispose && destination.read) {
          const blob = await destination.read()
          if (blob.size !== size) throw new Error('Incomplete download')
          item = { id, name, size, blob, dispose: destination.dispose }
        } else {
          const preview = mediaType(destination.name)
            ? await destination.read?.().catch(() => undefined)
            : undefined
          item = {
            id,
            name: safeName(destination.name),
            size,
            saved: true,
            preview,
            handle: destination.handle,
          }
        }
      } catch {
        if (get().incoming === saving) decline(id, true)
        return
      }
      if (get().incoming !== saving) return
      disk = undefined
    } else {
      item = { id, name, size, blob: new Blob(parts, { type: 'application/octet-stream' }) }
      parts = []
    }
    completed.add(id)
    set({ incoming: undefined, manualId: undefined, received: [item, ...get().received] })
    onReceived?.()
    emit({ v: 1, type: 'file-done', id })
    if (item.saved) return notify('File saved.')
    notify('File received. Check downloads or save it from History.')
    download?.(item.blob, name)
  }

  const advance = (current: Incoming) => {
    const { id, size, offset } = current
    const { received } = get()
    const needed = disk ? 0 : Math.max(0, held(received) + size - capacity)
    if (needed || received.length >= slots) {
      set({ incoming: { ...current, needed } })
      emit({ v: 1, type: 'file-full', id, needed })
      if (current.needed !== needed)
        notify('File paused. Remove received files from History to make room.')
    } else if (offset === size) {
      return finish(current)
    } else {
      set({ incoming: { ...current, needed: undefined } })
      emit({ v: 1, type: 'file-next', id, offset })
    }
  }

  const accept = async (id: string, choose?: (name: string) => Promise<Destination>) => {
    const current = get().incoming
    if (!current || current.id !== id || current.phase !== 'offered') return
    const temporary = !choose && current.size > bufferThreshold
    if (temporary) choose = temporaryDestination
    if (choose) {
      const choosing: Incoming = { ...current, phase: 'choosing', error: undefined }
      set({ incoming: choosing })
      try {
        const destination = await choose(current.name)
        if (get().incoming !== choosing) {
          void destination.stream
            .abort()
            .catch(() => {})
            .finally(destination.dispose)
          return
        }
        disk = destination
      } catch (error) {
        if (get().incoming !== choosing) return
        if (temporary) {
          set({
            manualId: id,
            incoming: {
              ...current,
              error:
                'Large downloads need available browser storage. Free up space or try another browser.',
            },
          })
          notify('Could not prepare browser storage.')
          return
        }
        const canceled = error instanceof DOMException && error.name === 'AbortError'
        set({
          incoming: {
            ...current,
            error: canceled
              ? undefined
              : 'Could not open that location. Choose another or use a browser download.',
          },
        })
        notify(
          canceled
            ? 'Save canceled. Choose a location or decline.'
            : 'Could not open the destination.'
        )
        return
      }
    }
    notify('Receiving a file.')
    return advance({ ...current, phase: 'receiving', error: undefined })
  }

  const offer = ({ id, name, size }: FileInfo) => {
    if (completed.has(id)) return emit({ v: 1, type: 'file-done', id })
    if (skipped.has(id)) return emit({ v: 1, type: 'file-skip', id })
    const current = get().incoming
    if (current) {
      if (
        current.id === id &&
        current.size === size &&
        current.name === safeName(name) &&
        current.phase === 'receiving' &&
        !writing
      )
        return advance(current)
      return
    }
    const manual = !get().autoAccept || get().manualId === id
    set({
      incoming: { id, name: safeName(name), size, offset: 0, phase: 'offered' },
      manualId: manual ? id : undefined,
    })
    if (!manual) return accept(id)
    notify('Incoming file. Accept or decline it.')
  }

  const chunk = async (id: string, offset: number, data: string) => {
    const current = get().incoming
    if (
      !current ||
      current.phase !== 'receiving' ||
      writing ||
      current.id !== id ||
      current.needed !== undefined ||
      offset !== current.offset
    )
      return
    const bytes = decodeChunk(data, Math.min(chunkSize, current.size - offset))
    if (!bytes) return
    const next = { ...current, offset: offset + bytes.byteLength }
    if (disk) batch.push(bytes)
    else parts.push(bytes)
    if (next.offset !== batchEnd(offset, current.size)) {
      set({ incoming: next })
      return
    }
    if (disk) {
      writing = true
      try {
        const payload = batch.length === 1 ? bytes : new Blob(batch)
        batch = []
        await disk.stream.write(payload)
      } catch {
        if (get().incoming === current) decline(id, true)
        return
      }
      if (get().incoming !== current) return
      writing = false
    }
    return advance(next)
  }

  const remove = (id: string) => {
    const { received, incoming } = get()
    received.find((item) => item.id === id)?.dispose?.()
    set({ received: received.filter((item) => item.id !== id) })
    if (incoming?.needed !== undefined) void advance(incoming)
  }
  const end = () => {
    stop()
    completed.clear()
    skipped.clear()
  }
  const clear = () => {
    for (const item of get().received) item.dispose?.()
    set({ received: [] })
  }
  const completedIds = () => [...completed]
  const restore = (
    received: Download[],
    ids: string[],
    declined: string[] = [],
    autoAccept = true,
    manualId?: string
  ) => {
    end()
    clear()
    declined.forEach((id) => skipped.add(id))
    ids.forEach((id) => completed.add(id))
    set({ received, autoAccept, manualId })
  }
  return {
    useInbox,
    offer,
    accept,
    decline,
    chunk,
    remove,
    stop,
    end,
    clear,
    completedIds,
    skippedIds: () => [...skipped],
    restore,
  }
}
