import { z } from 'zod'
import { createCache, type CacheStatus } from './cache'
import { capacity, maxFile, safeName, slots } from './protocol'
import type { createFiles } from './transfer'

const position = z.int().min(0).max(maxFile)
const info = z.object({
  id: z.uuid(),
  size: position,
  name: z.string().max(255).transform(safeName),
})
const copy = info.extend({ ref: z.uuid().optional() })
const upload = copy.extend({ offset: position, needed: position.optional() })
export const fileSnapshot = z.object({
  secret: z.string().regex(/^[\w-]{43}$/),
  completed: z.array(z.uuid()),
  received: z.array(copy).max(slots),
  staged: z.array(upload).max(slots),
  queue: z.array(upload).max(slots),
  pending: position,
  sent: z.array(info.extend({ delivered: z.boolean() })).max(slots),
})
type Snapshot = z.infer<typeof fileSnapshot>
type Transfers = ReturnType<typeof createFiles>

export const fileCheckpoint = (
  { inbox, outbox }: Transfers,
  notify: (state: CacheStatus) => void,
  pendingRestore?: Snapshot
) => {
  let closed = false
  const cache = createCache((status) => {
    if (!closed) notify(status)
  }, pendingRestore?.secret)
  const track = () => {
    if (pendingRestore) return
    const { staged, queue } = outbox.useOutbox.getState()
    cache.track([
      ...inbox.useInbox.getState().received.map((item) => item.blob),
      ...queue.map((item) => item.file),
      ...staged.map((item) => item.file),
    ])
  }
  const offIncoming = inbox.useInbox.subscribe((value, old) => {
    if (value.received !== old.received) track()
  })
  const offOutgoing = outbox.useOutbox.subscribe((value, old) => {
    if (value.staged !== old.staged || value.queue.length !== old.queue.length) track()
  })

  const snapshot = (): Snapshot => {
    // A second reload can happen while IndexedDB is still reading the first snapshot.
    if (pendingRestore) return pendingRestore
    const { staged, queue, sent } = outbox.useOutbox.getState()
    const uploads = (items: typeof staged) =>
      items.map(({ file, ...item }) => ({ ...item, ref: cache.reference(file) }))
    return {
      secret: cache.secret,
      completed: inbox.completedIds(),
      sent,
      received: inbox.useInbox
        .getState()
        .received.map(({ blob, ...item }) => ({ ...item, ref: cache.reference(blob) })),
      queue: uploads(queue),
      staged: uploads(staged),
      pending: outbox.pendingOffset(),
    }
  }
  const restore = async (signal: AbortSignal) => {
    const saved = pendingRestore
    if (!saved) return false
    let missed = false
    const load = async <T extends z.infer<typeof copy>>(items: T[], limit: number) => {
      const result = []
      let bytes = 0
      for (const item of items) {
        signal.throwIfAborted()
        try {
          if (!item.ref || bytes + item.size > limit) throw new Error('File unavailable')
          const file = await cache.read(item.ref, item.name, item.size)
          bytes += item.size
          result.push({ ...item, file })
        } catch {
          missed = true
        }
      }
      return result
    }
    const received = await load(saved.received, capacity)
    const queue = await load(saved.queue, 2 * capacity)
    const staged = await load(saved.staged, 2 * capacity)
    signal.throwIfAborted()
    inbox.restore(
      received.map(({ file, ...item }) => ({ ...item, blob: file })),
      saved.completed
    )
    const pending = queue[0]?.id === saved.queue[0]?.id ? saved.pending : 0
    outbox.restore({ staged, queue, sent: saved.sent }, pending)
    pendingRestore = undefined
    track()
    return missed
  }
  const close = (discard = true) => {
    closed = true
    offIncoming()
    offOutgoing()
    if (discard) cache.track([])
  }
  return { snapshot, restore, close }
}
