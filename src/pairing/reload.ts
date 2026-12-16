import { z } from 'zod'
import { fileSnapshot } from '../files/checkpoint'

const key = 'transferio.reload.v1'
const lifetime = 120000
const record = z.object({
  time: z.number(),
  role: z.enum(['host', 'guest']),
  recovery: z.string().regex(/^[\w-]{43}$/),
  history: z.object({
    draft: z.string(),
    received: z.array(z.uuid()),
    items: z.array(
      z.object({
        id: z.uuid(),
        text: z.string().max(60000),
        state: z.enum(['received', 'pending', 'delivered']),
      })
    ),
  }),
  files: fileSnapshot,
})
type Record = z.infer<typeof record>

export const clearReload = () => {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Private browsing can disable storage.
  }
}

// Nothing to inherit from an active tab. Write once, synchronously on pagehide.
export const saveReload = (saved: Omit<Record, 'time'>) => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...saved, time: Date.now() }))
    return true
  } catch {
    clearReload()
    return false
  }
}

export const takeReload = (reload: boolean) => {
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (!reload || !raw) return
    const saved = record.parse(JSON.parse(raw))
    const age = Date.now() - saved.time
    if (age >= 0 && age < lifetime) return saved
  } catch {
    // A missing, corrupt or unavailable snapshot can never authorize a peer.
  }
}
