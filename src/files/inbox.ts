import { create } from 'zustand'
import {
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

export type Download = FileInfo & { blob: Blob }
interface Inbox {
  incoming?: Progress
  received: Download[]
}

export const held = (items: FileInfo[]) => items.reduce((total, item) => total + item.size, 0)

export const createInbox = (emit: Emit, notify: Notify) => {
  const useInbox = create<Inbox>(() => ({ received: [] }))
  const get = useInbox.getState
  const set = useInbox.setState
  const completed = new Set<string>()
  let parts: BlobPart[] = []

  const advance = (info: FileInfo, offset: number) => {
    const { id, name, size } = info
    const { received, incoming } = get()
    const needed = Math.max(0, held(received) + size - capacity)
    if (needed || received.length >= slots) {
      set({ incoming: { id, name, size, offset, needed } })
      emit({ v: 1, type: 'file-full', id, needed })
      if (incoming?.needed !== needed) notify('File paused. Remove received files to make room.')
    } else if (offset === size) {
      const blob = new Blob(parts, { type: 'application/octet-stream' })
      parts = []
      completed.add(id)
      set({ incoming: undefined, received: [{ id, name, size, blob }, ...received] })
      emit({ v: 1, type: 'file-done', id })
      notify('File received. Choose Save file to keep it.')
    } else {
      set({ incoming: { id, name, size, offset } })
      emit({ v: 1, type: 'file-next', id, offset })
      if (!incoming || incoming.needed !== undefined) notify('Receiving a file.')
    }
  }

  const offer = ({ id, name, size }: FileInfo) => {
    if (completed.has(id)) {
      emit({ v: 1, type: 'file-done', id })
      return
    }
    const incoming = get().incoming
    if (
      incoming &&
      (incoming.id !== id || incoming.size !== size || incoming.name !== safeName(name))
    )
      return
    advance({ id, name: safeName(name), size }, incoming?.offset ?? 0)
  }

  const chunk = (id: string, offset: number, data: string) => {
    const current = get().incoming
    if (!current || current.id !== id || current.needed !== undefined || offset !== current.offset)
      return
    const bytes = decodeChunk(data, Math.min(chunkSize, current.size - offset))
    if (!bytes) return
    parts.push(bytes)
    advance(current, offset + bytes.byteLength)
  }

  const remove = (id: string) => {
    const { received, incoming } = get()
    set({ received: received.filter((item) => item.id !== id) })
    if (incoming?.needed !== undefined) advance(incoming, 0)
  }
  const stop = () => {
    parts = []
    set({ incoming: undefined })
  }
  const end = () => {
    stop()
    completed.clear()
  }
  const completedIds = () => [...completed]
  const restore = (received: Download[], ids: string[]) => {
    end()
    ids.forEach((id) => completed.add(id))
    set({ received })
  }
  return { useInbox, offer, chunk, remove, stop, end, completedIds, restore }
}
