import { z } from 'zod'
import { createCache, type CacheStatus } from './cache'
import { capacity, safeName, slots } from './protocol'
import type { Download } from './inbox'
import type { createFiles } from './transfer'

const position = z.int().nonnegative()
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
  skipped: z.array(z.uuid()).optional(),
  received: z.array(copy.extend({ saved: z.literal(true).optional() })).max(slots),
  manualId: z.uuid().optional(),
  autoAccept: z.boolean().optional(),
  // Older clients let users select files without sending them. Never send these on upgrade.
  staged: z.array(upload).max(slots).optional(),
  queue: z.array(upload).max(slots),
  pending: position,
  sent: z
    .array(info.extend({ delivered: z.boolean(), skipped: z.boolean().optional() }))
    .max(slots),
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
    const { queue } = outbox.useOutbox.getState()
    cache.track([
      ...inbox.useInbox.getState().received.flatMap((item) => (item.saved ? [] : [item.blob])),
      ...queue.map((item) => item.file),
    ])
  }
  const offIncoming = inbox.useInbox.subscribe((value, old) => {
    if (value.received !== old.received) track()
  })
  const offOutgoing = outbox.useOutbox.subscribe((value, old) => {
    if (value.queue.length !== old.queue.length) track()
  })

  const snapshot = (): Snapshot => {
    // A second reload can happen while IndexedDB is still reading the first snapshot.
    if (pendingRestore) return pendingRestore
    const { queue, sent } = outbox.useOutbox.getState()
    const uploads = (items: typeof queue) =>
      items.map(({ file, ...item }) => ({ ...item, ref: cache.reference(file) }))
    return {
      secret: cache.secret,
      completed: inbox.completedIds(),
      skipped: inbox.skippedIds(),
      manualId: inbox.useInbox.getState().manualId,
      autoAccept: inbox.useInbox.getState().autoAccept,
      sent: sent.map(({ id, name, size, delivered, skipped }) => ({
        id,
        name,
        size,
        delivered,
        skipped,
      })),
      received: inbox.useInbox.getState().received.map(({ id, name, size, saved, blob }) => ({
        id,
        name,
        size,
        saved,
        ref: blob && cache.reference(blob),
      })),
      queue: uploads(queue),
      pending: outbox.pendingOffset(),
    }
  }
  const restore = async (signal: AbortSignal) => {
    const saved = pendingRestore
    if (!saved) return false
    let missed = Boolean(saved.staged?.length)
    if (saved.staged?.length) {
      const retained = new Set([...saved.queue, ...saved.received].map((item) => item.ref))
      for (const { ref } of saved.staged) if (ref && !retained.has(ref)) cache.erase(ref)
    }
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
    const buffered = await load(
      saved.received.filter((item) => !item.saved),
      capacity
    )
    const received: Download[] = []
    for (const { id, name, size, saved: onDisk } of saved.received) {
      if (onDisk) received.push({ id, name, size, saved: true })
      else {
        const restored = buffered.find((item) => item.id === id)
        if (restored) received.push({ id, name, size, blob: restored.file })
      }
    }
    const queue = await load(saved.queue, 2 * capacity)
    signal.throwIfAborted()
    inbox.restore(
      received,
      saved.completed,
      saved.skipped,
      saved.autoAccept ?? false,
      saved.manualId
    )
    const pending = queue[0]?.id === saved.queue[0]?.id ? saved.pending : 0
    outbox.restore({ queue, sent: saved.sent }, pending)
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
