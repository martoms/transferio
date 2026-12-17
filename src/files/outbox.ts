import { create } from 'zustand'
import {
  batchEnd,
  chunkSize,
  encodeChunk,
  safeName,
  slots,
  type Emit,
  type FileInfo,
  type Notify,
  type Progress,
} from './protocol'

type Upload = Progress & { file: File; started?: boolean }
type Result = FileInfo & { delivered: boolean; skipped?: boolean }
interface Outbox {
  supported: boolean
  staged: Upload[]
  queue: Upload[]
  sent: Result[]
  warning: string
}

const empty = (): Outbox => ({ supported: false, staged: [], queue: [], sent: [], warning: '' })

export const createOutbox = (emit: Emit, notify: Notify) => {
  const useOutbox = create<Outbox>(empty)
  const get = useOutbox.getState
  const set = useOutbox.setState
  let pending = 0
  let canRestart = false
  let reading: Upload | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const active = () => get().queue[0]

  const stage = (files: File[]) => {
    if (!get().supported) return
    const staged = [...get().staged]
    let skipped = 0
    for (const file of files) {
      if (
        !Number.isSafeInteger(file.size) ||
        file.size < 0 ||
        file.name.length > 255 ||
        staged.length + get().queue.length >= slots
      ) {
        skipped++
        continue
      }
      staged.push({
        file,
        id: crypto.randomUUID(),
        size: file.size,
        name: safeName(file.name),
        offset: 0,
      })
    }
    const warning = skipped
      ? 'Skipped ' + skipped + '. Limit names to 255 characters and the queue to 100 files.'
      : ''
    set({ staged, warning })
    notify(warning || 'Files selected. Review them before sending.')
  }

  const offer = () => {
    clearTimeout(timer)
    const file = active()
    if (!file || !get().supported) return
    const { id, name, size } = file
    // Repeating an offer recovers a lost receipt without guessing a byte position.
    timer = setTimeout(offer, 15000)
    emit({ v: 1, type: 'file-offer', id, name, size })
  }

  const send = () => {
    const { staged, queue, supported } = get()
    if (!staged.length || !supported) return
    set({ staged: [], queue: [...queue, ...staged], warning: '' })
    if (!queue.length) offer()
    notify('Files queued.')
  }

  const finish = (delivered: boolean, skipped = false) => {
    const { id, name, size } = active()
    pending = 0
    canRestart = false
    reading = undefined
    set({
      queue: get().queue.slice(1),
      sent: [{ id, name, size, delivered, skipped }, ...get().sent].slice(0, slots),
    })
    if (!delivered && !skipped) emit({ v: 1, type: 'file-stop', id })
    notify(
      skipped
        ? 'File not accepted or save failed.'
        : delivered
          ? 'File delivered.'
          : 'Could not read the file. Select it again.'
    )
    offer()
  }

  const next = async (offset: number) => {
    const current = active()
    // After a receiver reload there are no partial bytes to append to.
    if (
      reading ||
      offset >= current.size ||
      offset % chunkSize !== 0 ||
      (offset !== current.offset &&
        offset !== pending &&
        !(canRestart && (offset === 0 || (offset > current.offset && offset < pending))))
    )
      return
    canRestart = false
    const item = { ...current, offset, needed: undefined, started: true }
    set({ queue: [item, ...get().queue.slice(1)] })
    reading = item
    const end = batchEnd(offset, item.size)
    try {
      const bytes = await item.file.slice(offset, end).arrayBuffer()
      if (reading !== item) return
      if (bytes.byteLength !== end - offset) return finish(false)
      clearTimeout(timer)
      timer = setTimeout(offer, 15000)
      for (let start = offset; start < end; start += chunkSize) {
        if (reading !== item) return
        pending = Math.min(end, start + chunkSize)
        const data = encodeChunk(new Uint8Array(bytes, start - offset, pending - start))
        emit({ v: 1, type: 'file-chunk', id: item.id, offset: start, data })
      }
      reading = undefined
    } catch {
      if (reading === item) finish(false)
    }
  }

  const full = (needed: number) => {
    const item = active()
    if ((item.offset && !canRestart) || item.needed === needed) return
    set({ queue: [{ ...item, offset: 0, needed }, ...get().queue.slice(1)] })
    notify('File paused until the other device makes room.')
  }
  const suspend = () => {
    clearTimeout(timer)
    reading = undefined
    canRestart = Boolean(active())
    set({ supported: false })
  }
  const end = () => {
    suspend()
    pending = 0
    set({ ...empty(), sent: get().sent })
  }
  const unstage = (id: string) =>
    set({ staged: get().staged.filter((item) => item.id !== id), warning: '' })
  const done = () => {
    if (pending === active().size) finish(true)
  }
  const pendingOffset = () => pending
  const restore = (saved: Pick<Outbox, 'staged' | 'queue' | 'sent'>, offset: number) => {
    end()
    pending = offset
    set(saved)
  }
  return {
    useOutbox,
    stage,
    unstage,
    active,
    send,
    offer,
    next,
    full,
    done,
    skip: () => finish(false, true),
    suspend,
    end,
    restore,
    pendingOffset,
  }
}
