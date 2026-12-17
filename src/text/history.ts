import { create } from 'zustand'
import { z } from 'zod'

const id = z.uuid()
const envelope = z.discriminatedUnion('type', [
  z.strictObject({
    v: z.literal(1),
    type: z.literal('text'),
    id,
    text: z.string().min(1).max(60000),
  }),
  z.strictObject({ v: z.literal(1), type: z.literal('receipt'), id }),
])
type Packet = z.infer<typeof envelope>
type Write = (data: Packet) => boolean
type Item = { id: string; text: string; state: 'received' | 'pending' | 'delivered' }
type History = { items: Item[]; draft: string }
const size = (data: Packet) => new TextEncoder().encode(JSON.stringify(data)).byteLength
const limit = 60 * 1024
const message = (id: string, text: string): Packet => ({ v: 1, type: 'text', id, text })

export const createHistory = (onReceived?: () => void) => {
  const received = new Set<string>()
  const useHistory = create<History>(() => ({ items: [], draft: '' }))
  const update = useHistory.setState
  const items = () => useHistory.getState().items
  const clear = () => update({ items: [] })
  const remove = (id: string, direction: 'received' | 'sent') =>
    update({
      items: items().filter(
        (item) => item.id !== id || (item.state === 'received') !== (direction === 'received')
      ),
    })
  const draft = (draft: string) => update({ draft })
  const forget = () => received.clear()
  const snapshot = () => ({ ...useHistory.getState(), received: [...received] })
  const restore = (saved: ReturnType<typeof snapshot>) => {
    forget()
    saved.received.forEach((id) => received.add(id))
    update({ items: saved.items, draft: saved.draft })
  }
  const reset = () => {
    forget()
    update({ items: [], draft: '' })
  }
  const send = (write: Write) => {
    const text = useHistory.getState().draft
    if (!text.length) return 'Enter a message first.'
    const id = crypto.randomUUID()
    const packet = message(id, text)
    if (text.length > 60000 || size(packet) > limit)
      return 'Message too long. Send it in smaller parts.'
    if (!write(packet)) return 'Could not send. Check the connection and retry.'
    update({ items: [...items(), { id, text, state: 'pending' }], draft: '' })
    return 'Sent. Waiting for a receipt.'
  }
  const retry = (id: string, write: Write) => {
    const item = items().find((item) => item.id === id && item.state === 'pending')
    return Boolean(item && write(message(id, item.text)))
  }
  const receive = (input: unknown, write: Write) => {
    const result = envelope.safeParse(input)
    if (!result.success || size(result.data) > limit) return
    const packet = result.data
    if (packet.type === 'receipt') {
      const item = items().find((item) => item.id === packet.id && item.state === 'pending')
      if (!item) return
      update({ items: items().map((i) => (i === item ? { ...item, state: 'delivered' } : i)) })
      return 'Message delivered.'
    }
    const duplicate = received.has(packet.id)
    if (!duplicate) {
      received.add(packet.id)
      update({ items: [...items(), { id: packet.id, text: packet.text, state: 'received' }] })
      onReceived?.()
    }
    write({ v: 1, type: 'receipt', id: packet.id })
    if (!duplicate) return 'Message received.'
  }
  return {
    useHistory,
    send,
    retry,
    receive,
    clear,
    remove,
    draft,
    forget,
    reset,
    snapshot,
    restore,
  }
}

type Section = 'files' | 'text'
export const usePanel = create<{ section?: Section }>(() => ({}))
export const showArrival = (section: Section) => {
  if (!usePanel.getState().section) usePanel.setState({ section })
}
export const history = createHistory(() => showArrival('text'))
